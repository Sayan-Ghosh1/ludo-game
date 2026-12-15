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
  // ~22% taller and proportionally fuller body while keeping base radius at 0.395 so adjacent cells never clip
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.024),
    new THREE.Vector2(0.378, 0.024),
    new THREE.Vector2(0.395, 0.068),
    new THREE.Vector2(0.395, 0.16),
    new THREE.Vector2(0.366, 0.19), // stepped lower groove
    new THREE.Vector2(0.382, 0.22),
    new THREE.Vector2(0.354, 0.305), // domed lower shoulder
    new THREE.Vector2(0.282, 0.415),
    new THREE.Vector2(0.204, 0.55),
    new THREE.Vector2(0.16, 0.71), // graceful concave waist
    new THREE.Vector2(0.156, 0.88),
    new THREE.Vector2(0.184, 0.98),
    new THREE.Vector2(0.278, 1.022), // sculpted flared collar disc
    new THREE.Vector2(0.282, 1.06),
    new THREE.Vector2(0.202, 1.095),
    new THREE.Vector2(0.142, 1.132), // slender neck socket beneath sphere head
    new THREE.Vector2(0.0, 1.15),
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
  const headGeometry = new THREE.SphereGeometry(0.27, sphereSegs, Math.floor(sphereSegs * 0.75));
  const collarRingGeometry = new THREE.TorusGeometry(0.28, 0.022, 10, radialSegs);
  collarRingGeometry.rotateX(Math.PI / 2);

  const baseFootGeometry = new THREE.CylinderGeometry(0.386, 0.398, 0.028, radialSegs);
  const shadowGeometry = new THREE.PlaneGeometry(1.14, 1.14);
  shadowGeometry.rotateX(-Math.PI / 2);

  const badgeGeometry = new THREE.CircleGeometry(0.145, 24);
  const hitProxyGeometry = new THREE.CylinderGeometry(0.5, 0.5, 1.82, 12);
  const selectRingGeometry = new THREE.TorusGeometry(0.455, 0.032, 12, 36);
  selectRingGeometry.rotateX(Math.PI / 2);

  const shadowTex = createContactShadowTexture(0.62);
  const shadowMaterial = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.94,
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
        color: 0xf4f7fa,
        metalness: 0.98,
        roughness: 0.07,
        clearcoat: 0.95,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.6,
      }),
      accentRing: new THREE.MeshPhysicalMaterial({
        color: 0x6c747d,
        metalness: 0.88,
        roughness: 0.34,
        envMapIntensity: 1.15,
      }),
      baseRim: new THREE.MeshStandardMaterial({
        color: 0x22262b,
        metalness: 0.3,
        roughness: 0.68,
      }),
    },
    // Player 2: Glossy Obsidian Black
    green: {
      primary: new THREE.MeshPhysicalMaterial({
        color: 0x111317,
        metalness: 0.88,
        roughness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 1.75,
      }),
      accentRing: new THREE.MeshPhysicalMaterial({
        color: 0x7b8491,
        metalness: 0.92,
        roughness: 0.32,
        envMapIntensity: 1.38,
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
        color: 0xe6c47f,
        metalness: 0.95,
        roughness: 0.13,
        clearcoat: 0.78,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.55,
      }),
      accentRing: new THREE.MeshPhysicalMaterial({
        color: 0x8a672a,
        metalness: 0.88,
        roughness: 0.38,
        envMapIntensity: 1.18,
      }),
      baseRim: new THREE.MeshStandardMaterial({
        color: 0x332510,
        metalness: 0.22,
        roughness: 0.76,
      }),
    },
    // Player 4: Steel Platinum
    blue: {
      primary: new THREE.MeshPhysicalMaterial({
        color: 0x55708c,
        metalness: 0.92,
        roughness: 0.18,
        clearcoat: 0.64,
        clearcoatRoughness: 0.11,
        envMapIntensity: 1.48,
      }),
      accentRing: new THREE.MeshPhysicalMaterial({
        color: 0xd0e1f2,
        metalness: 0.94,
        roughness: 0.4,
        envMapIntensity: 1.28,
      }),
      baseRim: new THREE.MeshStandardMaterial({
        color: 0x162230,
        metalness: 0.28,
        roughness: 0.74,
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
  baseFoot.position.y = 0.014;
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
  collarRing.position.y = 1.042;
  collarRing.castShadow = castShadows;
  visualGroup.add(collarRing);

  // 5. Mirror-polished spherical head (proportionally enlarged for instant readability)
  const headMesh = new THREE.Mesh(res.headGeometry, matSet.primary);
  headMesh.position.y = 1.385;
  headMesh.castShadow = castShadows;
  headMesh.receiveShadow = true;
  visualGroup.add(headMesh);

  // 6. Crisp engraved numeral medallion on top-front of sphere for unambiguous #1-#4 selection
  if (showNumberBadge) {
    const badge = new THREE.Mesh(res.badgeGeometry, res.badgeMaterials[color][tokenIndex]);
    badge.position.set(0, 1.662, 0.016);
    badge.rotation.x = -Math.PI / 2.25;
    visualGroup.add(badge);
  }

  // 7. Subtle metallic champagne selection ring (visible only when selectable)
  const selectRing = new THREE.Mesh(res.selectRingGeometry, res.selectRingMaterial);
  selectRing.position.y = 0.04;
  selectRing.visible = false;
  group.add(selectRing);

  // 8. Dedicated simplified raycasting cylinder on layer 1 for effortless mobile/desktop picking
  const hitProxy = new THREE.Mesh(res.hitProxyGeometry, res.hitProxyMaterial);
  hitProxy.position.y = 0.9;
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
