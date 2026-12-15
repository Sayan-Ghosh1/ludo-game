import * as THREE from 'three';
import { PlayerColor } from '../../../types/ludo';
import { createContactShadowTexture, createNumeralBadgeTexture } from './proceduralAssets';

export interface PawnMaterialSet {
  primary: THREE.MeshPhysicalMaterial;
  accentRing: THREE.MeshPhysicalMaterial;
  baseRim: THREE.MeshStandardMaterial;
}

export interface SharedPawnResources {
  bodyGeometry: THREE.LatheGeometry;
  headGeometry: THREE.SphereGeometry;
  collarRingGeometry: THREE.TorusGeometry;
  baseFootGeometry: THREE.CylinderGeometry;
  shadowGeometry: THREE.PlaneGeometry;
  badgeGeometry: THREE.CircleGeometry;
  hitProxyGeometry: THREE.CylinderGeometry;
  selectRingGeometry: THREE.TorusGeometry;
  hitProxyMaterial: THREE.MeshBasicMaterial;
  shadowMaterial: THREE.MeshBasicMaterial;
  selectRingMaterial: THREE.MeshPhysicalMaterial;
  materials: Record<PlayerColor, PawnMaterialSet>;
  badgeMaterials: Record<PlayerColor, THREE.MeshBasicMaterial[]>;
  dispose: () => void;
}

export interface PawnEntity {
  id: string;
  color: PlayerColor;
  tokenIndex: number;
  group: THREE.Group;
  visualGroup: THREE.Group;
  selectRing: THREE.Mesh;
  hitProxy: THREE.Mesh;
  contactShadow: THREE.Mesh;
}

/**
 * Builds the smooth sculpted LatheGeometry profile inspired by luxury turned-metal chess pawns:
 * weighted stepped cylindrical pedestal -> domed shoulder -> slender hourglass waist -> flared collar.
 */
function createSculptedPawnLatheGeometry(radialSegments: number): THREE.LatheGeometry {
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.02),
    new THREE.Vector2(0.325, 0.02),
    new THREE.Vector2(0.34, 0.055),
    new THREE.Vector2(0.34, 0.13),
    new THREE.Vector2(0.315, 0.155), // stepped lower groove
    new THREE.Vector2(0.33, 0.18),
    new THREE.Vector2(0.305, 0.25), // domed lower shoulder
    new THREE.Vector2(0.24, 0.34),
    new THREE.Vector2(0.17, 0.45),
    new THREE.Vector2(0.132, 0.58), // graceful concave waist
    new THREE.Vector2(0.128, 0.72),
    new THREE.Vector2(0.15, 0.80),
    new THREE.Vector2(0.228, 0.835), // sculpted flared collar disc
    new THREE.Vector2(0.232, 0.865),
    new THREE.Vector2(0.165, 0.895),
    new THREE.Vector2(0.115, 0.925), // slender neck socket beneath sphere head
    new THREE.Vector2(0.0, 0.94),
  ];
  const geo = new THREE.LatheGeometry(profile, radialSegments);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Allocates shared geometries and physically based metallic materials once so all 16 pawns
 * reuse identical GPU buffers and shader programs for crisp 60 FPS performance.
 */
export function createSharedPawnResources(
  maxAnisotropy: number,
  reducedQuality: boolean
): SharedPawnResources {
  const radialSegs = reducedQuality ? 20 : 34;
  const sphereSegs = reducedQuality ? 18 : 28;

  const bodyGeometry = createSculptedPawnLatheGeometry(radialSegs);
  const headGeometry = new THREE.SphereGeometry(0.215, sphereSegs, Math.floor(sphereSegs * 0.75));
  const collarRingGeometry = new THREE.TorusGeometry(0.228, 0.018, 10, radialSegs);
  collarRingGeometry.rotateX(Math.PI / 2);

  const baseFootGeometry = new THREE.CylinderGeometry(0.332, 0.342, 0.024, radialSegs);
  const shadowGeometry = new THREE.PlaneGeometry(0.96, 0.96);
  shadowGeometry.rotateX(-Math.PI / 2);

  const badgeGeometry = new THREE.CircleGeometry(0.115, 24);
  const hitProxyGeometry = new THREE.CylinderGeometry(0.46, 0.46, 1.48, 12);
  const selectRingGeometry = new THREE.TorusGeometry(0.42, 0.028, 12, 36);
  selectRingGeometry.rotateX(Math.PI / 2);

  const shadowTex = createContactShadowTexture(0.54);
  const shadowMaterial = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.92,
  });

  const hitProxyMaterial = new THREE.MeshBasicMaterial({
    visible: false,
  });

  const selectRingMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xe6cb97,
    emissive: 0x9c7b3e,
    emissiveIntensity: 0.55,
    metalness: 0.9,
    roughness: 0.18,
    clearcoat: 0.6,
  });

  // Four luxury PBR metallic finishes with strong visual distinction & roughness contrast
  const materials: Record<PlayerColor, PawnMaterialSet> = {
    // Player 1: Polished Chrome Silver
    red: {
      primary: new THREE.MeshPhysicalMaterial({
        color: 0xedf1f4,
        metalness: 0.98,
        roughness: 0.08,
        clearcoat: 0.95,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.55,
      }),
      accentRing: new THREE.MeshPhysicalMaterial({
        color: 0x9ea6ae,
        metalness: 0.85,
        roughness: 0.38,
        envMapIntensity: 1.1,
      }),
      baseRim: new THREE.MeshStandardMaterial({
        color: 0x2a2f35,
        metalness: 0.25,
        roughness: 0.72,
      }),
    },
    // Player 2: Glossy Obsidian Black
    green: {
      primary: new THREE.MeshPhysicalMaterial({
        color: 0x16191e,
        metalness: 0.88,
        roughness: 0.11,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.75,
      }),
      accentRing: new THREE.MeshPhysicalMaterial({
        color: 0x5c6470,
        metalness: 0.92,
        roughness: 0.36,
        envMapIntensity: 1.35,
      }),
      baseRim: new THREE.MeshStandardMaterial({
        color: 0x54181c, // subtle deep luxury felt base trim inspired by reference pawn
        metalness: 0.1,
        roughness: 0.82,
      }),
    },
    // Player 3: Champagne Gold
    yellow: {
      primary: new THREE.MeshPhysicalMaterial({
        color: 0xe2c58e,
        metalness: 0.95,
        roughness: 0.13,
        clearcoat: 0.75,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.5,
      }),
      accentRing: new THREE.MeshPhysicalMaterial({
        color: 0x8f7039,
        metalness: 0.88,
        roughness: 0.4,
        envMapIntensity: 1.15,
      }),
      baseRim: new THREE.MeshStandardMaterial({
        color: 0x3b2c15,
        metalness: 0.2,
        roughness: 0.78,
      }),
    },
    // Player 4: Steel Platinum
    blue: {
      primary: new THREE.MeshPhysicalMaterial({
        color: 0x677e96,
        metalness: 0.92,
        roughness: 0.19,
        clearcoat: 0.6,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.45,
      }),
      accentRing: new THREE.MeshPhysicalMaterial({
        color: 0xc8d9ea,
        metalness: 0.94,
        roughness: 0.45,
        envMapIntensity: 1.25,
      }),
      baseRim: new THREE.MeshStandardMaterial({
        color: 0x1b2633,
        metalness: 0.25,
        roughness: 0.75,
      }),
    },
  };

  const badgePalette: Record<PlayerColor, { bg: string; fg: string; ring: string }> = {
    red: { bg: '#F4F6F8', fg: '#15181C', ring: '#7D858D' },
    green: { bg: '#0E1014', fg: '#F3F4F6', ring: '#6F7783' },
    yellow: { bg: '#221A0E', fg: '#F8E6BE', ring: '#CFAF72' },
    blue: { bg: '#182430', fg: '#E3EEF8', ring: '#8EA7BF' },
  };

  const badgeMaterials = {} as Record<PlayerColor, THREE.MeshBasicMaterial[]>;
  const badgeTextures: THREE.Texture[] = [];

  (['red', 'green', 'yellow', 'blue'] as PlayerColor[]).forEach((color) => {
    const p = badgePalette[color];
    badgeMaterials[color] = [1, 2, 3, 4].map((num) => {
      const tex = createNumeralBadgeTexture(num, p.bg, p.fg, p.ring, maxAnisotropy);
      badgeTextures.push(tex);
      return new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
    });
  });

  return {
    bodyGeometry,
    headGeometry,
    collarRingGeometry,
    baseFootGeometry,
    shadowGeometry,
    badgeGeometry,
    hitProxyGeometry,
    selectRingGeometry,
    hitProxyMaterial,
    shadowMaterial,
    selectRingMaterial,
    materials,
    badgeMaterials,
    dispose: () => {
      bodyGeometry.dispose();
      headGeometry.dispose();
      collarRingGeometry.dispose();
      baseFootGeometry.dispose();
      shadowGeometry.dispose();
      badgeGeometry.dispose();
      hitProxyGeometry.dispose();
      selectRingGeometry.dispose();
      hitProxyMaterial.dispose();
      shadowMaterial.dispose();
      shadowTex.dispose();
      selectRingMaterial.dispose();
      Object.values(materials).forEach((set) => {
        set.primary.dispose();
        set.accentRing.dispose();
        set.baseRim.dispose();
      });
      Object.values(badgeMaterials).forEach((arr) => arr.forEach((m) => m.dispose()));
      badgeTextures.forEach((t) => t.dispose());
    },
  };
}

/**
 * Instantiates a single interactive 3D sculpted metallic pawn group grounded at Y = 0.
 */
export function createPawnEntity(
  color: PlayerColor,
  tokenIndex: number,
  res: SharedPawnResources,
  castShadows: boolean,
  showNumberBadge = true
): PawnEntity {
  const matSet = res.materials[color];
  const group = new THREE.Group();
  group.name = `pawn-${color}-${tokenIndex}`;

  const visualGroup = new THREE.Group();
  group.add(visualGroup);

  // 1. Soft radial contact shadow grounded at Y = 0.005
  const contactShadow = new THREE.Mesh(res.shadowGeometry, res.shadowMaterial);
  contactShadow.position.y = 0.006;
  group.add(contactShadow);

  // 2. Weighted lower felt/bevel base foot
  const baseFoot = new THREE.Mesh(res.baseFootGeometry, matSet.baseRim);
  baseFoot.position.y = 0.012;
  baseFoot.castShadow = castShadows;
  baseFoot.receiveShadow = true;
  visualGroup.add(baseFoot);

  // 3. Sculpted turned-metal body (LatheGeometry)
  const bodyMesh = new THREE.Mesh(res.bodyGeometry, matSet.primary);
  bodyMesh.castShadow = castShadows;
  bodyMesh.receiveShadow = true;
  visualGroup.add(bodyMesh);

  // 4. Contrasting machined collar accent ring
  const collarRing = new THREE.Mesh(res.collarRingGeometry, matSet.accentRing);
  collarRing.position.y = 0.85;
  collarRing.castShadow = castShadows;
  visualGroup.add(collarRing);

  // 5. Mirror-polished spherical head
  const headMesh = new THREE.Mesh(res.headGeometry, matSet.primary);
  headMesh.position.y = 1.125;
  headMesh.castShadow = castShadows;
  headMesh.receiveShadow = true;
  visualGroup.add(headMesh);

  // 6. Crisp engraved numeral medallion on top-front of sphere for unambiguous #1-#4 selection
  if (showNumberBadge) {
    const badge = new THREE.Mesh(res.badgeGeometry, res.badgeMaterials[color][tokenIndex]);
    badge.position.set(0, 1.345, 0.01);
    badge.rotation.x = -Math.PI / 2.25;
    visualGroup.add(badge);
  }

  // 7. Subtle metallic champagne selection ring (visible only when selectable)
  const selectRing = new THREE.Mesh(res.selectRingGeometry, res.selectRingMaterial);
  selectRing.position.y = 0.036;
  selectRing.visible = false;
  group.add(selectRing);

  // 8. Dedicated simplified raycasting cylinder on layer 1 for effortless mobile/desktop picking
  const hitProxy = new THREE.Mesh(res.hitProxyGeometry, res.hitProxyMaterial);
  hitProxy.position.y = 0.72;
  hitProxy.layers.set(1);
  hitProxy.userData = {
    entityType: 'pawn',
    color,
    tokenIndex,
  };
  group.add(hitProxy);

  return {
    id: `${color}-${tokenIndex}`,
    color,
    tokenIndex,
    group,
    visualGroup,
    selectRing,
    hitProxy,
    contactShadow,
  };
}
