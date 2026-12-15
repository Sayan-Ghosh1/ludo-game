import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createContactShadowTexture } from './proceduralAssets';
import { BOARD_TOP_Y } from './webglUtils';

export const DICE_SIZE = 0.98;
export const DICE_HALF = DICE_SIZE / 2;

/**
 * Standard opposite-sum-to-7 face layout:
 * +Y = 1, -Y = 6, +X = 2, -X = 5, +Z = 3, -Z = 4.
 * Each Euler rotates that face strictly upward (+Y) when the die settles.
 */
const FACE_UP_EULERS: Record<number, THREE.Euler> = {
  1: new THREE.Euler(0, 0, 0),
  2: new THREE.Euler(0, 0, Math.PI / 2),
  3: new THREE.Euler(-Math.PI / 2, 0, 0),
  4: new THREE.Euler(Math.PI / 2, 0, 0),
  5: new THREE.Euler(0, 0, -Math.PI / 2),
  6: new THREE.Euler(Math.PI, 0, 0),
};

const _yawQuat = new THREE.Quaternion();
const _faceQuat = new THREE.Quaternion();
const _upAxis = new THREE.Vector3(0, 1, 0);

/**
 * Computes the exact quaternion placing `value` (1..6) face-up (+Y) with a natural Y-axis yaw.
 * Authoritative game logic determines `value`; this solely aligns visual 3D geometry to match it.
 */
export function getDiceTargetQuaternion(value: number, yawRadians: number, out: THREE.Quaternion): THREE.Quaternion {
  const clamped = Math.min(6, Math.max(1, Math.round(value)));
  _faceQuat.setFromEuler(FACE_UP_EULERS[clamped]);
  _yawQuat.setFromAxisAngle(_upAxis, yawRadians);
  return out.copy(_yawQuat).multiply(_faceQuat);
}

export interface LuxuryDice3DEntity {
  root: THREE.Group;
  cubeGroup: THREE.Group;
  shadowMesh: THREE.Mesh;
  hitProxy: THREE.Mesh;
  readyRing: THREE.Mesh;
  dispose: () => void;
}

const PIP_OFFSETS_2D: Record<number, Array<[number, number]>> = {
  1: [[0, 0]],
  2: [
    [-0.255, -0.255],
    [0.255, 0.255],
  ],
  3: [
    [-0.255, -0.255],
    [0, 0],
    [0.255, 0.255],
  ],
  4: [
    [-0.255, -0.255],
    [0.255, -0.255],
    [-0.255, 0.255],
    [0.255, 0.255],
  ],
  5: [
    [-0.255, -0.255],
    [0.255, -0.255],
    [0, 0],
    [-0.255, 0.255],
    [0.255, 0.255],
  ],
  6: [
    [-0.255, -0.275],
    [0.255, -0.275],
    [-0.255, 0],
    [0.255, 0],
    [-0.255, 0.275],
    [0.255, 0.275],
  ],
};

/**
 * Constructs an actual 3D rounded mirror-chrome silver die with physically recessed
 * obsidian black pips and chamfered rim highlights on all 6 faces.
 */
export function createLuxuryDice3D(
  reducedQuality: boolean,
  castShadows: boolean
): LuxuryDice3DEntity {
  const root = new THREE.Group();
  root.name = 'luxury-chrome-dice-3d';

  const cubeGroup = new THREE.Group();
  cubeGroup.position.y = DICE_HALF;
  root.add(cubeGroup);

  const cubeGeo = new RoundedBoxGeometry(
    DICE_SIZE,
    DICE_SIZE,
    DICE_SIZE,
    reducedQuality ? 3 : 5,
    0.165
  );
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0f4f7,
    metalness: 0.94,
    roughness: 0.11,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.65,
  });

  const cubeMesh = new THREE.Mesh(cubeGeo, chromeMat);
  cubeMesh.castShadow = castShadows;
  cubeMesh.receiveShadow = true;
  cubeGroup.add(cubeMesh);

  // High-contrast deep jet-obsidian pips across all 6 faces (low metalness so dots stay ink-dark under lighting)
  const pipGeo = new THREE.CylinderGeometry(0.088, 0.082, 0.028, reducedQuality ? 12 : 18);
  const pipMat = new THREE.MeshPhysicalMaterial({
    color: 0x040507,
    metalness: 0.08,
    roughness: 0.24,
    clearcoat: 0.22,
  });

  const faceConfigs: Array<{
    value: number;
    normal: [number, number, number];
    rotEuler: [number, number, number];
  }> = [
    { value: 1, normal: [0, 1, 0], rotEuler: [0, 0, 0] },
    { value: 6, normal: [0, -1, 0], rotEuler: [Math.PI, 0, 0] },
    { value: 2, normal: [1, 0, 0], rotEuler: [0, 0, -Math.PI / 2] },
    { value: 5, normal: [-1, 0, 0], rotEuler: [0, 0, Math.PI / 2] },
    { value: 3, normal: [0, 0, 1], rotEuler: [Math.PI / 2, 0, 0] },
    { value: 4, normal: [0, 0, -1], rotEuler: [-Math.PI / 2, 0, 0] },
  ];

  // Collect all 21 pips into a single InstancedMesh for 1 draw call
  const pipInstanced = new THREE.InstancedMesh(pipGeo, pipMat, 21);
  const dummy = new THREE.Object3D();
  const faceGroupMatrix = new THREE.Matrix4();
  const localPipMatrix = new THREE.Matrix4();
  let pipIdx = 0;

  for (const cfg of faceConfigs) {
    const faceObj = new THREE.Object3D();
    faceObj.position.set(
      cfg.normal[0] * (DICE_HALF - 0.002),
      cfg.normal[1] * (DICE_HALF - 0.002),
      cfg.normal[2] * (DICE_HALF - 0.002)
    );
    faceObj.rotation.set(cfg.rotEuler[0], cfg.rotEuler[1], cfg.rotEuler[2]);
    faceObj.updateMatrix();
    faceGroupMatrix.copy(faceObj.matrix);

    for (const [px, pz] of PIP_OFFSETS_2D[cfg.value]) {
      dummy.position.set(px, 0.003, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      localPipMatrix.copy(faceGroupMatrix).multiply(dummy.matrix);
      pipInstanced.setMatrixAt(pipIdx++, localPipMatrix);
    }
  }
  pipInstanced.instanceMatrix.needsUpdate = true;
  pipInstanced.computeBoundingSphere();
  cubeGroup.add(pipInstanced);

  // Strong contact shadow directly beneath the die
  const shadowTex = createContactShadowTexture(0.72);
  const shadowGeo = new THREE.PlaneGeometry(1.56, 1.56);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.94,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.01;
  root.add(shadowMesh);

  // Prominent champagne metallic ready-to-roll halo around the die staging pad
  const readyRingGeo = new THREE.TorusGeometry(0.76, 0.036, 12, 36);
  readyRingGeo.rotateX(Math.PI / 2);
  const readyRingMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2dba4,
    emissive: 0xc89d4c,
    emissiveIntensity: 0.85,
    metalness: 0.9,
    roughness: 0.16,
  });
  const readyRing = new THREE.Mesh(readyRingGeo, readyRingMat);
  readyRing.position.y = 0.03;
  readyRing.visible = false;
  root.add(readyRing);

  // Dedicated clickable raycast hit proxy on layer 1
  const hitProxyGeo = new THREE.BoxGeometry(1.36, 1.36, 1.36);
  const hitProxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
  hitProxy.position.y = DICE_HALF;
  hitProxy.layers.set(1);
  hitProxy.userData = { entityType: 'dice' };
  root.add(hitProxy);

  // Rest position on the polished silver board apron beside the center/active lane
  root.position.set(0, BOARD_TOP_Y, 0);

  return {
    root,
    cubeGroup,
    shadowMesh,
    hitProxy,
    readyRing,
    dispose: () => {
      cubeGeo.dispose();
      chromeMat.dispose();
      pipGeo.dispose();
      pipMat.dispose();
      shadowTex.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      readyRingGeo.dispose();
      readyRingMat.dispose();
      hitProxyGeo.dispose();
      hitProxyMat.dispose();
    },
  };
}
