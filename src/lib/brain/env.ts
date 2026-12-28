import * as THREE from "three";

/**
 * Builds a bright studio environment (white softboxes, cool/warm side walls,
 * emerald + champagne accent strips and dark contrast flags) and pre-filters
 * it through PMREM so metallic platinum materials get rich, soft reflections.
 */
export function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#9aa3ab");

  const plane = new THREE.PlaneGeometry(1, 1);

  const panel = (
    w: number,
    h: number,
    color: string,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number] = [0, 0, 0],
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(plane, mat);
    mesh.position.set(...pos);
    mesh.scale.set(w, h, 1);
    mesh.lookAt(...lookAt);
    envScene.add(mesh);
  };

  // Broad white ceiling softbox (key reflection).
  panel(9, 6, "#ffffff", 3.4, [0, 7.5, 1.2]);
  // Cool left wall and warm right wall.
  panel(5.5, 7, "#e9f2ff", 2.3, [-7.5, 1.2, 2.0]);
  panel(5.5, 7, "#fff1de", 1.9, [7.5, 1.6, 2.2]);
  // Front fill so the face of the brain stays luminous.
  panel(6, 4.5, "#ffffff", 0.75, [0, 1.6, 8.5]);
  // Emerald and champagne accent strips (rear left/right).
  panel(1.1, 6.5, "#2fe3a4", 4.2, [5.8, -1.2, -4.6]);
  panel(0.8, 5, "#f0cd92", 3.2, [-6.4, -0.8, -4.0]);
  // Dark flags: give the platinum metal deep, readable reflections.
  panel(0.9, 8, "#22262b", 1.0, [2.6, 0.4, 6.8]);
  panel(0.7, 8, "#2b3036", 1.0, [-3.2, 0.4, 6.4]);
  panel(2.2, 0.6, "#3a4046", 1.0, [0.2, -3.6, 5.2]);
  // Floor bounce.
  panel(10, 8, "#ffffff", 0.55, [0, -6.5, 0.5]);

  const rt = pmrem.fromScene(envScene, 0.035, 0.1, 60);
  pmrem.dispose();
  plane.dispose();
  envScene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) (mesh.material as THREE.Material).dispose();
  });
  envScene.clear();
  return rt.texture;
}
