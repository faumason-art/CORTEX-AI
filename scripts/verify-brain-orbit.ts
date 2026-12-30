/**
 * Focused regression checks for the coordinated 3D question orbit, wider
 * brain proportions, reduced-motion behavior and internal TECTUM navigation.
 * Run with: npx tsx scripts/verify-brain-orbit.ts
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { buildBrainData } from "../src/lib/brain/geometry";
import {
  ORBIT_FADE_IN_RATE,
  ORBIT_FADE_OUT_RATE,
  ORBIT_MAX_ACTIVE_COMPACT,
  ORBIT_MAX_ACTIVE_DESKTOP,
  ORBIT_MIN_READABLE_SECONDS,
  ORBIT_SYNC_FACTOR,
  buildOrbitPaths,
  placeOrbitProjection,
  projectOrbitPoint,
  projectionToScreen,
  sampleOrbitPoint,
} from "../src/lib/brain/orbit";
import { EXAMPLE_QUESTIONS, SYSTEMS, SYSTEM_CHIP_ANGLES } from "../src/lib/systems";

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS ${name}`);
}

function angleDelta(a: number, b: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function close(actual: number, expected: number, epsilon = 1e-5) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `expected ${actual} to be within ${epsilon} of ${expected}`,
  );
}

const anchors = EXAMPLE_QUESTIONS.map((q) => q.anchor);
const paths = buildOrbitPaths(anchors);

check("orbit paths cover the full sphere with depth and multiple bands", () => {
  assert.equal(paths.length, EXAMPLE_QUESTIONS.length);
  const azimuths = paths.map((p) => p.azimuth).sort((a, b) => a - b);
  assert.ok(azimuths[azimuths.length - 1] - azimuths[0] > Math.PI);
  const latitudes = paths.map((p) => p.latitude);
  assert.ok(Math.min(...latitudes) < -0.2);
  assert.ok(Math.max(...latitudes) > 0.2);
  const radii = new Set(paths.map((p) => p.radius.toFixed(3)));
  assert.ok(radii.size >= 4, "expected questions on several orbital radii");
  const points = paths.map((p) => sampleOrbitPoint(p, 0, 0));
  const ySpread = Math.max(...points.map((p) => p.y)) - Math.min(...points.map((p) => p.y));
  const zSpread = Math.max(...points.map((p) => p.z)) - Math.min(...points.map((p) => p.z));
  assert.ok(ySpread > 1.2, "orbital shell should not be a flat plane");
  assert.ok(zSpread > 2.8, "orbital shell should span front and rear depths");
});

check("questions synchronize with signed brain yaw", () => {
  const p = paths[0];
  const base = sampleOrbitPoint(p, 0, 2);
  const yaw = 0.9;
  const moved = sampleOrbitPoint(p, yaw, 2);
  close(angleDelta(base.azimuth, moved.azimuth), yaw * ORBIT_SYNC_FACTOR);
  assert.ok(Math.hypot(moved.x - base.x, moved.z - base.z) > 0.05);

  const reverse = sampleOrbitPoint(p, -yaw, 2);
  close(angleDelta(base.azimuth, reverse.azimuth), -yaw * ORBIT_SYNC_FACTOR);
  assert.ok(
    Math.sign(angleDelta(base.azimuth, moved.azimuth)) ===
      -Math.sign(angleDelta(base.azimuth, reverse.azimuth)),
  );

  const p2 = paths[2];
  const otherBase = sampleOrbitPoint(p2, 0, 2);
  const otherMoved = sampleOrbitPoint(p2, yaw, 2);
  close(
    angleDelta(base.azimuth, otherBase.azimuth),
    angleDelta(moved.azimuth, otherMoved.azimuth),
    1e-5,
  );
});

check("independent drift is subtle and deterministic", () => {
  const p = paths[1];
  const a = sampleOrbitPoint(p, 0, 0);
  const b = sampleOrbitPoint(p, 0, 1);
  const azimuthShift = Math.abs(angleDelta(a.azimuth, b.azimuth));
  assert.ok(azimuthShift > 0.01 && azimuthShift < 0.08);
  assert.ok(Math.abs(b.radius - a.radius) < 0.08);
  assert.ok(Math.abs(b.latitude - a.latitude) < 0.08);
});

check("reduced motion freezes autonomous drift but keeps user rotation", () => {
  const p = paths[3];
  const still = sampleOrbitPoint(p, 0, 0, true);
  const later = sampleOrbitPoint(p, 0, 45, true);
  assert.deepEqual(later, still);
  const dragged = sampleOrbitPoint(p, 1.1, 45, true);
  close(
    angleDelta(still.azimuth, dragged.azimuth),
    1.1 * ORBIT_SYNC_FACTOR,
  );
});

check("projection preserves front/back facing and screen traversal", () => {
  const matrix = [
    0.5, 0, 0, 0,
    0, 0.5, 0, 0,
    0, 0, -1, -1,
    0, 0, 0, 6,
  ];
  const camera = [0, 0, 1] as const;
  const front = projectOrbitPoint({ x: 0, y: 0, z: 1.7 }, matrix, camera);
  const rear = projectOrbitPoint({ x: 0, y: 0, z: -1.7 }, matrix, camera);
  assert.ok(front && rear);
  assert.ok(front.facing > 0.9);
  assert.ok(rear.facing < -0.9);
  assert.ok(front.clipW < rear.clipW, "rear bubbles should sit deeper in the scene");
  const shifted = projectOrbitPoint({ x: 1.2, y: 0, z: 1.7 }, matrix, camera);
  assert.ok(shifted);
  const screen = projectionToScreen(shifted, 1000, 600);
  assert.ok(screen.x > 500 && screen.x < 1000);
  close(screen.y, 300, 0.01);
  const behind = projectOrbitPoint({ x: 0, y: 0, z: 7 }, matrix, camera);
  assert.equal(behind, null);
});

check("screen orbital placement keeps readable bubbles inside the stage", () => {
  const frame = {
    width: 840,
    height: 735,
    centerX: 420,
    centerY: 349.5,
    minX: 142,
    maxX: 698,
    minY: 118,
    maxY: 533,
    innerRx: 184.8,
    innerRy: 183.75,
    outerRx: 268,
    outerRy: 176,
  };
  const side = placeOrbitProjection(
    { x: 832, y: 195, ndcX: 0.98, ndcY: 0.47, facing: 0.72, clipW: 4.2 },
    frame,
  );
  assert.ok(side.visible);
  assert.ok(side.x >= frame.minX && side.x <= frame.maxX);
  assert.ok(side.y >= frame.minY && side.y <= frame.maxY);

  const occlusion = placeOrbitProjection(
    { x: 420, y: 349.5, ndcX: 0, ndcY: 0, facing: 0.98, clipW: 3.2 },
    frame,
  );
  assert.equal(occlusion.visible, false, "front-centre points hide behind the brain");

  const rear = placeOrbitProjection(
    { x: 600, y: 240, ndcX: 0.43, ndcY: 0.35, facing: -0.7, clipW: 8.5 },
    frame,
  );
  assert.equal(rear.visible, false, "rear-facing anchors should fade out");

  for (let deg = 0; deg < 360; deg += 15) {
    const a = (deg * Math.PI) / 180;
    const point = placeOrbitProjection(
      {
        x: frame.centerX + Math.cos(a) * 430,
        y: frame.centerY + Math.sin(a) * 300,
        ndcX: 0.8,
        ndcY: 0.4,
        facing: 0.5,
        clipW: 4.8,
      },
      frame,
    );
    assert.ok(point.visible);
    assert.ok(point.x >= frame.minX && point.x <= frame.maxX);
    assert.ok(point.y >= frame.minY && point.y <= frame.maxY);
  }
});

check("bubble visibility, separation and capacity are bounded", () => {
  assert.ok(ORBIT_FADE_OUT_RATE < ORBIT_FADE_IN_RATE, "fade-out must be longer than fade-in");
  assert.ok(ORBIT_MAX_ACTIVE_DESKTOP >= 3 && ORBIT_MAX_ACTIVE_DESKTOP <= 4);
  assert.equal(ORBIT_MAX_ACTIVE_COMPACT, 1);
  assert.equal(SYSTEMS.length, 7);
  assert.equal(SYSTEM_CHIP_ANGLES.length, 7);
});

check("orbital timing keeps questions readable for longer", () => {
  assert.ok(ORBIT_FADE_IN_RATE < 2.35, "fade-in should be gentler than before");
  assert.ok(ORBIT_FADE_OUT_RATE < 0.86, "fade-out should be noticeably longer");
  assert.ok(ORBIT_MIN_READABLE_SECONDS >= 4, "bubbles need a readable dwell");
  assert.ok(ORBIT_SYNC_FACTOR < 0.12 && ORBIT_SYNC_FACTOR >= 0.09);
  assert.ok(paths.every((p) => p.driftRate < 0.03), "orbital drift should stay calm");

  const brainCanvas = fs.readFileSync(
    path.resolve("src/components/three/BrainCanvas.tsx"),
    "utf8",
  );
  const orbitEnv = fs.readFileSync(
    path.resolve("src/components/OrbitEnvironment.tsx"),
    "utf8",
  );
  assert.ok(brainCanvas.includes("const AUTO_SPEED = 0.36"));
  assert.ok(orbitEnv.includes("ORBIT_MIN_READABLE_SECONDS"));
  assert.ok(orbitEnv.includes("activeFor"));
  assert.ok(orbitEnv.includes("pinVisibleOnScreen"));
  assert.ok(orbitEnv.includes("conflictWithPin"));
  assert.ok(orbitEnv.includes("protectedIndices"));
});

check("welcome screen has brain atmosphere and a larger responsive heading", () => {
  const concierge = fs.readFileSync(
    path.resolve("src/components/concierge/ConciergeExperience.tsx"),
    "utf8",
  );
  const backdrop = fs.readFileSync(
    path.resolve("src/components/welcome/WelcomeBrainBackdrop.tsx"),
    "utf8",
  );
  const css = fs.readFileSync(path.resolve("src/app/globals.css"), "utf8");

  assert.ok(concierge.includes("WelcomeBrainBackdrop"));
  assert.ok(concierge.includes("{!hasStarted ? <WelcomeBrainBackdrop /> : null}"));
  assert.ok(concierge.includes('data-testid="concierge-welcome-heading"'));
  assert.ok(concierge.includes("max-w-5xl"));
  assert.ok(
    concierge.includes("lg:text-[clamp(5.5rem,9vw,8.75rem)]"),
    "welcome heading should be substantially larger on desktop",
  );
  assert.ok(
    concierge.includes("sm:text-[clamp(4.25rem,9vw,7rem)]"),
    "welcome heading should scale responsively",
  );

  assert.ok(backdrop.includes('data-testid="welcome-brain-backdrop"'));
  assert.ok(backdrop.includes('aria-hidden="true"'));
  assert.ok(backdrop.includes("pointer-events-none absolute inset-0"));
  assert.ok(backdrop.includes("welcome-brain-float"));
  assert.ok(backdrop.includes("welcome-neural-trace"));
  assert.ok(backdrop.includes("clipPath"));
  assert.ok(backdrop.includes("cerebellum") || backdrop.includes("CEREBELLUM"));
  assert.ok(backdrop.includes("#bfdbfe") && backdrop.includes("#ffffff"));
  assert.ok(css.includes("@keyframes welcomeBrainFloat"));
  assert.ok(css.includes("@keyframes welcomeTraceDrift"));
  const reducedBlock = css.slice(
    css.lastIndexOf("@media (prefers-reduced-motion: reduce)"),
  );
  assert.ok(reducedBlock.includes(".welcome-brain-float"));
  assert.ok(reducedBlock.includes(".welcome-neural-trace"));
  assert.ok(reducedBlock.includes("animation: none"));
});

check("brain geometry has fuller human proportions", () => {
  const data = buildBrainData(false);
  assert.equal(data.hemispheres.length, 2);
  const boxes = data.hemispheres.map((geometry) => {
    geometry.computeBoundingBox();
    assert.ok(geometry.boundingBox);
    return geometry.boundingBox;
  });
  const minX = Math.min(...boxes.map((b) => b.min.x));
  const maxX = Math.max(...boxes.map((b) => b.max.x));
  const minZ = Math.min(...boxes.map((b) => b.min.z));
  const maxZ = Math.max(...boxes.map((b) => b.max.z));
  const width = maxX - minX;
  const length = maxZ - minZ;
  assert.ok(width > 1.45, `expected wider hemispheres, got ${width.toFixed(3)}`);
  assert.ok(length > 1.8, "brain length should remain substantial");
  const ratio = width / length;
  assert.ok(
    ratio > 0.72 && ratio < 0.85,
    `expected a full brain-like width/length ratio, got ${ratio.toFixed(3)}`,
  );
  const centers = boxes.map((b) => (b.min.x + b.max.x) / 2);
  assert.ok(Math.min(...centers) < -0.25 && Math.max(...centers) > 0.25);
  const cleft = Math.min(...boxes.map((b) => (b.max.x - b.min.x) / 2));
  assert.ok(cleft > 0.25);
});

check("orbit and rig implementation keep synchronization and lifecycle safeguards", () => {
  const orbitEnv = fs.readFileSync(
    path.resolve("src/components/OrbitEnvironment.tsx"),
    "utf8",
  );
  const canvas = fs.readFileSync(
    path.resolve("src/components/three/BrainCanvas.tsx"),
    "utf8",
  );
  const control = fs.readFileSync(path.resolve("src/lib/brain/control.ts"), "utf8");
  assert.ok(orbitEnv.includes("sampleOrbitPoint"));
  assert.ok(orbitEnv.includes("placeOrbitProjection"));
  assert.ok(orbitEnv.includes("projectOrbitPoint"));
  assert.ok(orbitEnv.includes("visibilitychange"));
  assert.ok(orbitEnv.includes("reducedMotion"));
  assert.ok(orbitEnv.includes("ORBIT_FADE_OUT_RATE"));
  assert.ok(!orbitEnv.includes("const follow = 1 - Math.exp(-dt * (isCompact ? 7 : 13))"));
  assert.ok(orbitEnv.includes("isDragging ? 22 : 15"));
  assert.ok(!orbitEnv.includes("function projectAnchor("));
  assert.ok(canvas.includes("c.orbitAngle += r.y - previousYaw"));
  assert.ok(canvas.includes("if (!document.hidden && !reducedMotion) c.orbitElapsed += dt"));
  assert.ok(canvas.includes("prefers-reduced-motion"));
  assert.ok(canvas.includes("No autonomous spin or coasting"));
  assert.ok(control.includes("orbitAngle: number"));
  assert.ok(control.includes("orbitElapsed: number"));
  assert.ok(control.includes("reducedMotion: boolean"));
});

check("TECTUM remains an internal subsystem with no user navigation clutter", () => {
  const header = fs.readFileSync(
    path.resolve("src/navigation/OperatingHeader.tsx"),
    "utf8",
  );
  const enterprise = fs.readFileSync(
    path.resolve("src/components/enterprise/EnterpriseWorkspace.tsx"),
    "utf8",
  );
  assert.ok(!header.includes('href: "/tectum"'), "TECTUM must not be a header destination");
  assert.ok(!header.includes('label: "TECTUM"'), "TECTUM must not appear as user navigation");
  assert.ok(!enterprise.includes('href="/tectum"'), "enterprise should not link to standalone TECTUM");
  assert.ok(fs.existsSync(path.resolve("src/app/tectum/page.tsx")), "technical TECTUM route stays intact");
  assert.ok(fs.existsSync(path.resolve("src/app/api/tectum")), "TECTUM API infrastructure stays intact");
  const runtime = fs.readFileSync(
    path.resolve("src/lib/cortex/server/runtime.ts"),
    "utf8",
  );
  const investigateRoute = fs.readFileSync(
    path.resolve("src/app/api/cortex/investigate/route.ts"),
    "utf8",
  );
  assert.ok(
    /runTectumResearch|tectumResearch/i.test(runtime),
    "central CORTEX runtime should still invoke TECTUM research automatically",
  );
  assert.ok(
    investigateRoute.includes("cortex.tectumResearch") &&
      investigateRoute.includes("tectum: "),
    "central investigations should attach TECTUM research evidence",
  );
});

console.log(`\n${passed} orbit/proportion/TECTUM checks passed.`);
