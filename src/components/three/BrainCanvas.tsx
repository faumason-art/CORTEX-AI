"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  buildBrainData,
  type BrainData,
  type NeuralNode,
} from "@/lib/brain/geometry";
import { createStudioEnvironment } from "@/lib/brain/env";
import type { BrainControl } from "@/lib/brain/control";

const REST_X = -0.05;
const AUTO_SPEED = 0.36; // rad/s → one full revolution roughly every 17.5 s

/** Software rasterizers (headless Chromium, VMs) get a lighter 3D path. */
function detectSoftwareRenderer() {
  try {
    const probe = document.createElement("canvas");
    const gl = (probe.getContext("webgl2") ||
      probe.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
      : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(renderer);
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/*  Contour shader: emerald neural lines along the gyral fold valleys         */
/* -------------------------------------------------------------------------- */

function makeContourMaterial(lines: number, color: string, opacity: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uLines: { value: lines },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      attribute float aFold;
      varying float vFold;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vW;

      void main() {
        vFold = aFold;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vV = cameraPosition - wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uLines;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying float vFold;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vW;

      void main() {
        // Primary folds: lines at every integer contour level.
        float coord = vFold * uLines;
        float w = fwidth(coord);
        float edge = 0.5 - abs(fract(coord) - 0.5);
        float line = 1.0 - smoothstep(w * 0.4, w * 1.7 + 0.02, edge);

        // Secondary branching network.
        float coord2 = vFold * uLines * 2.41 + 0.37;
        float w2 = fwidth(coord2);
        float edge2 = 0.5 - abs(fract(coord2) - 0.5);
        float line2 = 1.0 - smoothstep(w2 * 0.3, w2 * 1.3 + 0.015, edge2);

        vec3 N = normalize(vN);
        vec3 V = normalize(vV);
        float ndv = clamp(dot(N, V), 0.0, 1.0);
        float fres = pow(1.0 - ndv, 2.4);

        // Slow breathing pulse travelling over the folds.
        float pulse = 0.55 + 0.45 * sin(vFold * 46.0 - uTime * 1.5 + vW.y * 3.0);
        float mask = smoothstep(0.03, 0.42, ndv);
        float lines = line * (0.5 + 0.5 * pulse) + line2 * 0.16 * pulse;

        float alpha = (lines * 0.8 * mask + fres * 0.32) * uOpacity;
        vec3 col = mix(uColor, vec3(0.9, 0.98, 0.95), line * 0.22);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/* -------------------------------------------------------------------------- */
/*  Studio environment (PMREM) + direct lights                                 */
/* -------------------------------------------------------------------------- */

function StudioEnvironment() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const env = createStudioEnvironment(gl);
    scene.environment = env;
    scene.environmentIntensity = 1.0;
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene]);
  return null;
}

/* -------------------------------------------------------------------------- */
/*  Shader link probe: records WebGL program health for diagnostics/checks     */
/* -------------------------------------------------------------------------- */

function ShaderProbe() {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    let cancelled = false;
    const startedAt = performance.now();
    const el = gl.domElement;
    const ctx = gl.getContext();
    type ProgramLike = { program?: WebGLProgram | null };
    const check = () => {
      if (cancelled) return;
      const programs = (gl.info.programs ?? []) as unknown as ProgramLike[];
      if (programs.length === 0) {
        el.dataset.cortexShaders = "pending";
        if (performance.now() - startedAt > 2200) {
          el.dataset.cortexShaders = "error";
        }
        return;
      }
      let allLinked = true;
      for (const p of programs) {
        if (
          !p.program ||
          ctx.getProgramParameter(p.program, ctx.LINK_STATUS) !== true
        ) {
          allLinked = false;
          break;
        }
      }
      el.dataset.cortexPrograms = String(programs.length);
      el.dataset.cortexShaders = allLinked ? "linked" : "error";
    };
    check();
    const timer = window.setInterval(check, 120);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      delete el.dataset.cortexShaders;
      delete el.dataset.cortexPrograms;
    };
  }, [gl]);
  return null;
}

/* -------------------------------------------------------------------------- */
/*  Neural brain meshes, nodes, arcs and travelling signals                    */
/* -------------------------------------------------------------------------- */

function NeuralBrain({ data, lowPower }: { data: BrainData; lowPower: boolean }) {
  const nodesRef = useRef<THREE.InstancedMesh>(null);
  const signalsRef = useRef<THREE.InstancedMesh>(null);

  const mats = useMemo(() => {
    // Vertex tones darken fold valleys; base colour and metal response remain
    // exactly in the existing platinum palette.
    const platinum = lowPower
      ? new THREE.MeshStandardMaterial({
          color: new THREE.Color("#eef1f5"),
          metalness: 0.32,
          roughness: 0.3,
          vertexColors: true,
        })
      : new THREE.MeshPhysicalMaterial({
          color: new THREE.Color("#eef1f5"),
          metalness: 0.95,
          roughness: 0.27,
          clearcoat: 0.55,
          clearcoatRoughness: 0.3,
          envMapIntensity: 1.2,
          vertexColors: true,
        });
    const stem = lowPower
      ? new THREE.MeshStandardMaterial({
          color: new THREE.Color("#d4dbe2"),
          metalness: 0.28,
          roughness: 0.34,
        })
      : new THREE.MeshPhysicalMaterial({
          color: new THREE.Color("#d4dbe2"),
          metalness: 0.9,
          roughness: 0.34,
          clearcoat: 0.3,
          envMapIntensity: 1.05,
        });
    const contourHemi = makeContourMaterial(5.2, "#0b8a62", 0.62);
    const contourCereb = makeContourMaterial(3.6, "#0b8a62", 0.5);
    const nodeGeo = new THREE.SphereGeometry(1, 14, 10);
    const nodeMat = new THREE.MeshBasicMaterial({ toneMapped: false });
    const signalGeo = new THREE.SphereGeometry(1, 12, 8);
    const signalMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color("#12d38c"),
      toneMapped: false,
      transparent: true,
      opacity: 0.95,
    });
    const arcMat = new THREE.LineBasicMaterial({
      color: new THREE.Color("#0e9f74"),
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      toneMapped: false,
    });
    return {
      platinum,
      stem,
      contourHemi,
      contourCereb,
      nodeGeo,
      nodeMat,
      signalGeo,
      signalMat,
      arcMat,
    };
  }, [lowPower]);

  // Curves + hairlines for the neural arcs.
  const { curves, arcGeo } = useMemo(() => {
    const cs = data.arcs.map(
      (a) =>
        new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(...a.a),
          new THREE.Vector3(...a.c),
          new THREE.Vector3(...a.b),
        ),
    );
    const SEG = 28;
    const pts: number[] = [];
    for (const curve of cs) {
      let prev = curve.getPoint(0);
      for (let k = 1; k <= SEG; k++) {
        const cur = curve.getPoint(k / SEG);
        pts.push(prev.x, prev.y, prev.z, cur.x, cur.y, cur.z);
        prev = cur;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return { curves: cs, arcGeo: geo };
  }, [data.arcs]);

  // Instance node matrices + colours.
  useLayoutEffect(() => {
    const mesh = nodesRef.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const col = new THREE.Color();
    data.nodes.forEach((n: NeuralNode, i: number) => {
      const sz = n.gold ? 0.008 : 0.011;
      pos.set(n.p[0], n.p[1], n.p[2]);
      scale.set(sz, sz, sz);
      m.compose(pos, q, scale);
      mesh.setMatrixAt(i, m);
      col.set(n.gold ? "#d8b676" : "#12b981");
      mesh.setColorAt(i, col);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [data.nodes]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((s) => {
    const t = s.clock.elapsedTime;
    mats.contourHemi.uniforms.uTime.value = t;
    mats.contourCereb.uniforms.uTime.value = t;

    const inst = signalsRef.current;
    if (inst) {
      for (let i = 0; i < curves.length; i++) {
        const a = data.arcs[i];
        const u = (a.phase + t * a.speed) % 1;
        const p = curves[i].getPoint(u);
        const env = Math.sin(Math.PI * u);
        const r = a.radius * (0.45 + 0.75 * env);
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.setScalar(Math.max(r, 0.0001));
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  });

  // Dispose GPU resources on unmount.
  useEffect(() => {
    return () => {
      data.hemispheres.forEach((g) => g.dispose());
      data.cerebellum.forEach((g) => g.dispose());
      data.stem.dispose();
      arcGeo.dispose();
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [data, arcGeo, mats]);

  return (
    <group>
      {data.hemispheres.map((geo, i) => (
        <group key={`h${i}`}>
          <mesh geometry={geo}>
            <primitive object={mats.platinum} attach="material" />
          </mesh>
          <mesh geometry={geo} scale={1.008}>
            <primitive object={mats.contourHemi} attach="material" />
          </mesh>
        </group>
      ))}
      {data.cerebellum.map((geo, i) => (
        <group key={`c${i}`}>
          <mesh geometry={geo}>
            <primitive object={mats.platinum} attach="material" />
          </mesh>
          <mesh geometry={geo} scale={1.008}>
            <primitive object={mats.contourCereb} attach="material" />
          </mesh>
        </group>
      ))}
      <mesh geometry={data.stem}>
        <primitive object={mats.stem} attach="material" />
      </mesh>

      <instancedMesh
        ref={nodesRef}
        args={[mats.nodeGeo, mats.nodeMat, data.nodes.length]}
        frustumCulled={false}
      />
      <lineSegments geometry={arcGeo} frustumCulled={false}>
        <primitive object={mats.arcMat} attach="material" />
      </lineSegments>
      <instancedMesh
        ref={signalsRef}
        args={[mats.signalGeo, mats.signalMat, Math.max(1, data.arcs.length)]}
        frustumCulled={false}
      />
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Orbit instrument rings around the central intelligence                     */
/* -------------------------------------------------------------------------- */

function OrbitRings() {
  const spinA = useRef<THREE.Group>(null);
  const spinB = useRef<THREE.Group>(null);

  const mats = useMemo(
    () => ({
      main: new THREE.MeshBasicMaterial({
        color: new THREE.Color("#aeb9c3"),
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      }),
      soft: new THREE.MeshBasicMaterial({
        color: new THREE.Color("#c3ccd4"),
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
      emerald: new THREE.MeshBasicMaterial({
        color: new THREE.Color("#10b981"),
        toneMapped: false,
      }),
      champagne: new THREE.MeshBasicMaterial({
        color: new THREE.Color("#d4b57f"),
      }),
      silver: new THREE.MeshBasicMaterial({
        color: new THREE.Color("#8a96a3"),
      }),
    }),
    [],
  );

  const geos = useMemo(
    () => ({
      ringA: new THREE.TorusGeometry(1.48, 0.0045, 6, 120),
      ringB: new THREE.TorusGeometry(1.76, 0.003, 6, 120),
      dot: new THREE.SphereGeometry(0.034, 12, 8),
      dotSm: new THREE.SphereGeometry(0.022, 10, 8),
    }),
    [],
  );

  useEffect(
    () => () => {
      Object.values(geos).forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    },
    [geos, mats],
  );

  useFrame((s) => {
    const t = s.clock.elapsedTime;
    if (spinA.current) spinA.current.rotation.z = t * 0.085;
    if (spinB.current) spinB.current.rotation.z = -t * 0.058;
  });

  return (
    <group position={[0, 0.05, 0]}>
      <group rotation={[1.2, 0.12, 0.22]}>
        <group ref={spinA}>
          <mesh geometry={geos.ringA}>
            <primitive object={mats.main} attach="material" />
          </mesh>
          <mesh geometry={geos.dot} position={[1.48, 0, 0]}>
            <primitive object={mats.emerald} attach="material" />
          </mesh>
          <mesh geometry={geos.dotSm} position={[-0.76, 1.28, 0]}>
            <primitive object={mats.champagne} attach="material" />
          </mesh>
          <mesh geometry={geos.dotSm} position={[-1.12, -0.97, 0]}>
            <primitive object={mats.silver} attach="material" />
          </mesh>
        </group>
      </group>
      <group rotation={[-0.98, -0.34, 0.18]}>
        <group ref={spinB}>
          <mesh geometry={geos.ringB}>
            <primitive object={mats.soft} attach="material" />
          </mesh>
          <mesh geometry={geos.dotSm} position={[0, -1.76, 0]}>
            <primitive object={mats.emerald} attach="material" />
          </mesh>
          <mesh geometry={geos.dotSm} position={[1.5, 0.92, 0]}>
            <primitive object={mats.champagne} attach="material" />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Rig: auto rotation, drag inertia, recenter, parallax and float             */
/* -------------------------------------------------------------------------- */

function BrainRig({
  control,
  lowPower,
}: {
  control: React.RefObject<BrainControl | null>;
  lowPower: boolean;
}) {
  const { camera, size } = useThree();
  const outer = useRef<THREE.Group>(null);
  const brain = useRef<THREE.Group>(null);
  const lastDragAt = useRef(0);
  const data = useMemo(() => buildBrainData(lowPower), [lowPower]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      const c = control.current;
      if (c) c.reducedMotion = query.matches;
    };
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, [control]);
  const viewProjection = useMemo(() => new THREE.Matrix4(), []);
  const cameraLocal = useMemo(() => new THREE.Vector3(), []);

  const rig = useRef({
    y: 0.72,
    x: REST_X,
    vy: 1.1,
    vx: 0,
    camX: 0,
    camY: 0.1,
    posX: 0,
    posY: 0,
    launch: 0,
  });

  useFrame((s, delta) => {
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    const r = rig.current;
    const c = control.current;
    const previousYaw = r.y;
    const reducedMotion = Boolean(c?.reducedMotion);

    if (c) {
      if (c.launching) c.recenterRequested = false;
      if (c.recenterRequested && !c.launching) {
        c.recenterRequested = false;
        r.y = Math.round(r.y / (Math.PI * 2)) * Math.PI * 2 + 0.72;
        r.x = REST_X;
        r.vx = 0;
        r.vy = 0.7;
      }
      if (!c.launching) {
        const dx = c.dx;
        const dy = c.dy;
        if (dx !== 0 || dy !== 0) {
          r.y += dx * 0.0062;
          r.x = THREE.MathUtils.clamp(r.x + dy * 0.004, -0.78, 0.78);
          // Momentum from true pointer speed keeps release predictable and
          // gives vertical drags the same natural coasting as horizontal ones.
          if (!reducedMotion) {
            r.vy = THREE.MathUtils.clamp((dx / dt) * 0.0062 * 0.68, -5.5, 5.5);
            r.vx = THREE.MathUtils.clamp((dy / dt) * 0.004 * 0.55, -2.4, 2.4);
          } else {
            r.vy = 0;
            r.vx = 0;
          }
          lastDragAt.current = performance.now();
        }
      }
      c.dx = 0;
      c.dy = 0;
      const k = 1 - Math.exp(-dt * 3.2);
      r.camX += (c.px * 0.26 - r.camX) * k;
      r.camY += (0.1 - c.py * 0.18 - r.camY) * k;
      r.posX += (c.px * 0.05 - r.posX) * k;
      r.posY += (-c.py * 0.03 - r.posY) * k;

      // Ease the launch state in so rotation slows, the camera retreats and
      // the brain recedes during the welcome transition.
      const target = c.launching ? 1 : 0;
      r.launch += (target - r.launch) * (1 - Math.exp(-dt * 4.8));
    }

    const departure = r.launch * r.launch * (3 - 2 * r.launch);
    const presence = 1 - departure;

    // If the pointer rests before release, fade stale momentum so the brain
    // does not keep coasting from a drag that ended long ago.
    if (performance.now() - lastDragAt.current > 140) {
      r.vy *= Math.exp(-dt * 14);
      r.vx *= Math.exp(-dt * 14);
    }

    if (!c?.dragging && !reducedMotion) {
      const speedFactor = c?.launching ? presence : 1;
      r.y += (AUTO_SPEED + r.vy) * dt * speedFactor;
      r.vy *= Math.exp(-dt * 1.8);
      r.x += r.vx * dt;
      r.x += (REST_X - r.x) * (1 - Math.exp(-dt * 1.4));
    } else if (reducedMotion) {
      // No autonomous spin or coasting. Direct dragging still rotates the brain.
      r.vy = 0;
      r.vx = 0;
      r.x += (REST_X - r.x) * (1 - Math.exp(-dt * 2.4));
    }

    // Give narrow stages a little more breathing room without changing the
    // wide-screen composition. The brain keeps a stable size at all times.
    const aspect = Math.max(0.55, size.width / Math.max(1, size.height));
    const framedZ = 6.1 * Math.min(1.38, Math.max(1, 1.08 / aspect));
    camera.position.set(
      r.camX * presence,
      r.camY * presence + 0.09 * departure,
      framedZ + departure * 1.05,
    );
    camera.lookAt(0, -0.02, 0);
    camera.updateMatrixWorld();

    if (outer.current) {
      outer.current.position.x = r.posX * presence;
      outer.current.position.y = r.posY * presence + 0.09 * departure;
      // Only the deliberate welcome transition changes scale.
      outer.current.scale.setScalar(1 - 0.05 * departure);
    }
    if (brain.current) {
      // Pure, stable 360° orientation: no beating, bobbing or scale oscillation.
      brain.current.rotation.set(r.x, r.y, 0);
      brain.current.position.y = 0.16;
    }

    if (c) {
      // Track the signed yaw change from auto rotation and direct dragging.
      // Orbiting questions share this value so their movement always follows
      // the brain's direction and speed without any separate spin timer.
      c.orbitAngle += r.y - previousYaw;
      if (!document.hidden && !reducedMotion) c.orbitElapsed += dt;
    }

    if (c && brain.current) {
      brain.current.updateMatrixWorld();
      viewProjection
        .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
        .multiply(brain.current.matrixWorld);
      if (!c.viewProjection) c.viewProjection = new Array<number>(16).fill(0);
      viewProjection.toArray(c.viewProjection);
      cameraLocal.copy(camera.position);
      brain.current.worldToLocal(cameraLocal);
      const length = cameraLocal.length() || 1;
      if (!c.cameraLocal) c.cameraLocal = [0, 0, 1];
      c.cameraLocal[0] = cameraLocal.x / length;
      c.cameraLocal[1] = cameraLocal.y / length;
      c.cameraLocal[2] = cameraLocal.z / length;
      c.ready = true;
    }
  });

  return (
    <group ref={outer}>
      <group ref={brain} position={[0, 0.16, 0]} scale={1.06}>
        <NeuralBrain data={data} lowPower={lowPower} />
      </group>
      <OrbitRings />
    </group>
  );
}

/* -------------------------------------------------------------------------- */
/*  Canvas wrapper (mounts on the client only)                                 */
/* -------------------------------------------------------------------------- */

export default function BrainCanvas({
  control,
}: {
  control: React.RefObject<BrainControl | null>;
}) {
  const [mounted, setMounted] = useState(false);
  const [lowPower, setLowPower] = useState(false);
  useEffect(() => {
    setLowPower(detectSoftwareRenderer());
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        className="absolute inset-0"
        data-brain-canvas="pending"
        aria-hidden="true"
      />
    );
  }

  return (
    <div className="absolute inset-0" data-brain-canvas="live" aria-hidden="true">
      <Canvas
        dpr={lowPower ? 0.72 : [1, 1.75]}
        gl={{
          antialias: !lowPower,
          alpha: true,
          powerPreference: "high-performance",
        }}
        camera={{ fov: 30, position: [0, 0.1, 6.1], near: 0.1, far: 60 }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.08;
        }}
      >
        {!lowPower && <StudioEnvironment />}
        {lowPower && (
          <>
            <hemisphereLight args={["#ffffff", "#b6c1cc", 1.9]} />
            <ambientLight args={["#ffffff", 0.55]} />
          </>
        )}
        <directionalLight position={[-4.5, 6, 5.5]} intensity={2.2} />
        <directionalLight
          position={[5, 2, -4]}
          intensity={0.8}
          color="#d9fff0"
        />
        <directionalLight
          position={[3, -5, 3]}
          intensity={0.45}
          color="#ffe9c9"
        />
        <ShaderProbe />
        <BrainRig control={control} lowPower={lowPower} />
      </Canvas>
    </div>
  );
}
