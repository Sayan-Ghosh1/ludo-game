import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const BOARD_SIZE = 15;
export const BOARD_HALF = BOARD_SIZE / 2;
export const BOARD_THICKNESS = 0.46;
export const BOARD_TOP_Y = 0.24;

export interface WebGLCapabilities {
  supported: boolean;
  isSoftwareGl: boolean;
}

let cachedCapabilities: WebGLCapabilities | null = null;

/**
 * Probes WebGL2/WebGL support and detects software renderers (SwiftShader, llvmpipe, WARP)
 * from the unmasked GPU renderer string. Immediately releases the probe context.
 */
export function detectWebGLCapabilities(): WebGLCapabilities {
  if (cachedCapabilities) return cachedCapabilities;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { supported: false, isSoftwareGl: true };
  }

  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false }) as WebGLRenderingContext | null);

    if (!gl) {
      cachedCapabilities = { supported: false, isSoftwareGl: true };
      return cachedCapabilities;
    }

    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);

    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedCapabilities = { supported: true, isSoftwareGl };
    return cachedCapabilities;
  } catch {
    cachedCapabilities = { supported: false, isSoftwareGl: true };
    return cachedCapabilities;
  }
}

/**
 * Maps Ludo 15x15 logical coordinates (0..15) into 3D world space centered at (0, 0).
 * Preserves exact clockwise geometry: Red top-left (-X, -Z), Green top-right (+X, -Z),
 * Yellow bottom-right (+X, +Z), Blue bottom-left (-X, +Z).
 */
export function boardCoordToWorld(x: number, y: number): { x: number; z: number } {
  return {
    x: x - BOARD_HALF,
    z: y - BOARD_HALF,
  };
}

export interface StudioEnvironmentHandle {
  texture: THREE.Texture;
  dispose: () => void;
}

/**
 * Generates a studio PBR environment map using Three.js RoomEnvironment so high-metalness
 * brushed aluminium, chrome, obsidian, gold, and platinum reflect realistic softboxes.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): StudioEnvironmentHandle {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envRoom = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(envRoom, 0.04);
  envRoom.dispose();
  pmremGenerator.dispose();
  return {
    texture: envRT.texture,
    dispose: () => {
      envRT.dispose();
    },
  };
}

/**
 * Software-WebGL pacing helper: waits for the GPU fence to signal completion before
 * pausing 80ms so software WebGL never starves browser layout/input.
 */
export function scheduleAfterSoftwareDraw(
  renderer: THREE.WebGLRenderer,
  cb: () => void,
  registerTimer: (id: number) => void
): void {
  const rawGl = renderer.getContext();
  if (typeof WebGL2RenderingContext !== 'undefined' && rawGl instanceof WebGL2RenderingContext) {
    const sync = rawGl.fenceSync(rawGl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    rawGl.flush();
    const poll = () => {
      const state = sync ? rawGl.getSyncParameter(sync, rawGl.SYNC_STATUS) : rawGl.SIGNALED;
      if (state === rawGl.UNSIGNALED) {
        registerTimer(window.setTimeout(poll, 5));
      } else {
        if (sync) rawGl.deleteSync(sync);
        registerTimer(window.setTimeout(cb, 80));
      }
    };
    registerTimer(window.setTimeout(poll, 5));
    return;
  }
  registerTimer(window.setTimeout(cb, 90));
}

/**
 * Safely disposes all geometries, materials, and textures attached to a Three.js subtree.
 */
export function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        materials.add(mat);
        const stdMat = mat as THREE.MeshPhysicalMaterial;
        if (stdMat.map) textures.add(stdMat.map);
        if (stdMat.roughnessMap) textures.add(stdMat.roughnessMap);
        if (stdMat.metalnessMap) textures.add(stdMat.metalnessMap);
        if (stdMat.bumpMap) textures.add(stdMat.bumpMap);
        if (stdMat.normalMap) textures.add(stdMat.normalMap);
        if (stdMat.alphaMap) textures.add(stdMat.alphaMap);
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
  textures.forEach((t) => t.dispose());
}
