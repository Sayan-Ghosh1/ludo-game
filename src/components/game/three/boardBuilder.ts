import * as THREE from 'three';
import { PlayerColor } from '../../../types/ludo';
import {
  HOME_COLUMN_COORDS,
  HOME_YARD_SLOTS,
  OUTER_TRACK_COORDS,
  PLAYER_COLORS,
  STAR_TRACK_INDICES,
} from '../../../lib/ludoRules';
import { BOARD_TOP_Y, boardCoordToWorld } from './webglUtils';
import {
  createArrowEmblemTexture,
  createBoardShadowTexture,
  createBrushedAluminiumMaps,
  createStarEmblemTexture,
} from './proceduralAssets';

export const CELL_DISC_TOP_Y = BOARD_TOP_Y + 0.044;
export const DICE_PAD_TOP_Y = BOARD_TOP_Y + 0.022;

export interface BuiltBoardScene {
  group: THREE.Group;
  yardTurnRings: Record<PlayerColor, THREE.Mesh>;
  previewRing: THREE.Mesh;
  captureRing: THREE.Mesh;
  crownGroup: THREE.Group;
  dispose: () => void;
}

/**
 * Helper to create a rounded rectangle THREE.Shape centered at (0, 0).
 */
function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

/**
 * Builds a hollow rounded rectangle frame shape (outer contour + inner cutout) for yard bezels.
 */
function createRoundedFrameShape(
  outerW: number,
  outerH: number,
  outerR: number,
  thickness: number
): THREE.Shape {
  const outer = createRoundedRectShape(outerW, outerH, outerR);
  const iw = outerW - thickness * 2;
  const ih = outerH - thickness * 2;
  const ir = Math.max(0.08, outerR - thickness);
  const hw = iw / 2;
  const hh = ih / 2;

  const hole = new THREE.Path();
  hole.moveTo(-hw + ir, -hh);
  hole.lineTo(-hw, -hh + ir);
  hole.lineTo(-hw, hh - ir);
  hole.quadraticCurveTo(-hw, hh, -hw + ir, hh);
  hole.lineTo(hw - ir, hh);
  hole.quadraticCurveTo(hw, hh, hw, hh - ir);
  hole.lineTo(hw, -hh + ir);
  hole.quadraticCurveTo(hw, -hh, hw - ir, -hh);
  hole.lineTo(-hw + ir, -hh);
  outer.holes.push(hole);
  return outer;
}

/**
 * Creates a physically bevelled 3D circular playing cell disc (grounded at Y = 0, top at Y = height).
 */
function createBevelledDiscGeometry(radius: number, height: number, segments: number): THREE.LatheGeometry {
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius, height * 0.62),
    new THREE.Vector2(radius * 0.91, height),
    new THREE.Vector2(0, height),
  ];
  const geo = new THREE.LatheGeometry(profile, segments);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a physical 3D extruded LudoCrown symbol for the board centerpiece.
 */
function create3DCrownGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.34, -0.2);
  shape.lineTo(-0.4, 0.22);
  shape.lineTo(-0.18, 0.04);
  shape.lineTo(0, 0.32);
  shape.lineTo(0.18, 0.04);
  shape.lineTo(0.4, 0.22);
  shape.lineTo(0.34, -0.2);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.02,
    bevelSegments: 3,
  });
  geo.center();
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/**
 * Constructs the entire 3D brushed-aluminium tabletop Ludo board, physical bevelled circular cells,
 * hairline metallic connectors, monochromatic recessed yards, 3D centerpiece crown, and studio ground.
 */
export function buildLuxuryMetallicBoard(
  maxAnisotropy: number,
  reducedQuality: boolean,
  castShadows: boolean
): BuiltBoardScene {
  const group = new THREE.Group();
  group.name = 'luxury-metallic-ludo-board';

  const disposableTextures: THREE.Texture[] = [];
  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposableGeometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMaterials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposableTextures.push(t);
    return t;
  };

  const brushedMaps = createBrushedAluminiumMaps(maxAnisotropy);
  const discSegments = reducedQuality ? 20 : 32;

  // 1. Matte Obsidian Studio Tabletop Surface + Contact Shadow Beneath Slab
  const tableGeo = trackGeo(new THREE.PlaneGeometry(58, 58));
  tableGeo.rotateX(-Math.PI / 2);
  const tableMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x090a0c,
      roughness: 0.88,
      metalness: 0.08,
    })
  );
  const tableMesh = new THREE.Mesh(tableGeo, tableMat);
  tableMesh.position.y = -0.34;
  tableMesh.receiveShadow = true;
  group.add(tableMesh);

  const boardShadowTex = trackTex(createBoardShadowTexture());
  const boardShadowGeo = trackGeo(new THREE.PlaneGeometry(18.6, 18.6));
  boardShadowGeo.rotateX(-Math.PI / 2);
  const boardShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: boardShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
    })
  );
  const boardShadowMesh = new THREE.Mesh(boardShadowGeo, boardShadowMat);
  boardShadowMesh.position.set(0.18, -0.328, 0.24);
  group.add(boardShadowMesh);

  // 2. Dark Machined Underside Plinth (gives realistic floating elevation off the tabletop)
  const plinthShape = createRoundedRectShape(15.25, 15.25, 0.72);
  const plinthGeo = trackGeo(
    new THREE.ExtrudeGeometry(plinthShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 2,
    })
  );
  plinthGeo.rotateX(-Math.PI / 2);
  const plinthMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16181b,
      metalness: 0.65,
      roughness: 0.55,
    })
  );
  const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
  plinthMesh.position.y = -0.32;
  plinthMesh.castShadow = castShadows;
  plinthMesh.receiveShadow = true;
  group.add(plinthMesh);

  // 3. Thick Rounded & Bevelled Brushed Aluminium Board Slab
  const slabShape = createRoundedRectShape(15.68, 15.68, 0.76);
  const slabGeo = trackGeo(
    new THREE.ExtrudeGeometry(slabShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: reducedQuality ? 3 : 5,
      curveSegments: reducedQuality ? 10 : 18,
    })
  );
  slabGeo.rotateX(-Math.PI / 2);
  // After rotateX(-PI/2), extrude goes from Y = -0.08 to Y = +0.36; shift so top surface sits strictly at BOARD_TOP_Y (0.24)
  slabGeo.translate(0, BOARD_TOP_Y - 0.36, 0);

  const aluminiumSlabMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xb6bcbd,
      map: brushedMaps.albedoMap,
      roughnessMap: brushedMaps.roughnessMap,
      bumpMap: brushedMaps.bumpMap,
      bumpScale: 0.008,
      metalness: 0.86,
      roughness: 0.34,
      clearcoat: 0.14,
      clearcoatRoughness: 0.3,
      envMapIntensity: 1.15,
    })
  );

  const slabMesh = new THREE.Mesh(slabGeo, aluminiumSlabMat);
  slabMesh.castShadow = castShadows;
  slabMesh.receiveShadow = true;
  group.add(slabMesh);

  // 4. Shared PBR Materials for the 4 Metallic Player Finishes + Darker Pearl-Silver Track Cells
  const pearlCellMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd4d7d7,
      metalness: 0.28,
      roughness: 0.3,
      clearcoat: 0.45,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.92,
    })
  );

  const safeStarCellMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x777d80,
      metalness: 0.58,
      roughness: 0.28,
      clearcoat: 0.42,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.18,
    })
  );

  const cellBorderRingMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x767d80,
      metalness: 0.72,
      roughness: 0.4,
      clearcoat: 0.2,
      envMapIntensity: 1.0,
    })
  );

  const finishCellMaterials: Record<PlayerColor, THREE.MeshPhysicalMaterial> = {
    red: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xf0f3f5,
        metalness: 0.94,
        roughness: 0.12,
        clearcoat: 0.85,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.45,
      })
    ),
    green: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x121418,
        metalness: 0.86,
        roughness: 0.14,
        clearcoat: 0.95,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.6,
      })
    ),
    yellow: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xd9bb83,
        metalness: 0.92,
        roughness: 0.18,
        clearcoat: 0.65,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.4,
      })
    ),
    blue: trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x5c7289,
        metalness: 0.88,
        roughness: 0.22,
        clearcoat: 0.55,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.35,
      })
    ),
  };

  // 5. Delicate Machined Hairline Metallic Path Connectors (linking adjacent circular cells)
  const connectorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeef1f2,
      metalness: 0.8,
      roughness: 0.28,
    })
  );
  const connectorGeo = trackGeo(new THREE.BoxGeometry(1, 0.012, 0.042));

  const connectorSegments: Array<{ x1: number; z1: number; x2: number; z2: number }> = [];
  for (let i = 0; i < OUTER_TRACK_COORDS.length; i++) {
    const [r1, c1] = OUTER_TRACK_COORDS[i];
    const [r2, c2] = OUTER_TRACK_COORDS[(i + 1) % OUTER_TRACK_COORDS.length];
    const p1 = boardCoordToWorld(c1 + 0.5, r1 + 0.5);
    const p2 = boardCoordToWorld(c2 + 0.5, r2 + 0.5);
    connectorSegments.push({ x1: p1.x, z1: p1.z, x2: p2.x, z2: p2.z });
  }
  const entryMap: Record<PlayerColor, [number, number]> = {
    red: [7, 0],
    green: [0, 7],
    yellow: [7, 14],
    blue: [14, 7],
  };
  for (const color of PLAYER_COLORS) {
    const coords = [entryMap[color], ...HOME_COLUMN_COORDS[color]];
    for (let i = 0; i < coords.length - 1; i++) {
      const p1 = boardCoordToWorld(coords[i][1] + 0.5, coords[i][0] + 0.5);
      const p2 = boardCoordToWorld(coords[i + 1][1] + 0.5, coords[i + 1][0] + 0.5);
      connectorSegments.push({ x1: p1.x, z1: p1.z, x2: p2.x, z2: p2.z });
    }
  }

  const connectorInstanced = new THREE.InstancedMesh(
    connectorGeo,
    connectorMat,
    connectorSegments.length
  );
  const dummy = new THREE.Object3D();
  connectorSegments.forEach((seg, idx) => {
    const mx = (seg.x1 + seg.x2) / 2;
    const mz = (seg.z1 + seg.z2) / 2;
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len = Math.hypot(dx, dz);
    dummy.position.set(mx, BOARD_TOP_Y + 0.006, mz);
    dummy.rotation.set(0, -Math.atan2(dz, dx), 0);
    dummy.scale.set(len, 1, 1);
    dummy.updateMatrix();
    connectorInstanced.setMatrixAt(idx, dummy.matrix);
  });
  connectorInstanced.instanceMatrix.needsUpdate = true;
  connectorInstanced.computeBoundingSphere();
  connectorInstanced.receiveShadow = true;
  group.add(connectorInstanced);

  // 6. Physically Modelled 3D Bevelled Circular Playing Discs (InstancedMesh per finish)
  const cellDiscGeo = trackGeo(createBevelledDiscGeometry(0.375, 0.044, discSegments));
  const cellBorderRingGeo = trackGeo(new THREE.TorusGeometry(0.386, 0.022, 10, discSegments));
  cellBorderRingGeo.rotateX(Math.PI / 2);
  const yardPadGeo = trackGeo(createBevelledDiscGeometry(0.46, 0.042, discSegments));
  const yardCollarGeo = trackGeo(new THREE.TorusGeometry(0.515, 0.024, 10, discSegments));
  yardCollarGeo.rotateX(Math.PI / 2);

  const startConfig: Record<number, { color: PlayerColor; angleY: number }> = {
    0: { color: 'red', angleY: 0 },
    13: { color: 'green', angleY: -Math.PI / 2 },
    26: { color: 'yellow', angleY: Math.PI },
    39: { color: 'blue', angleY: Math.PI / 2 },
  };

  const standardPositions: Array<{ x: number; z: number }> = [];
  const starPositions: Array<{ x: number; z: number }> = [];
  const finishCellPositions: Record<PlayerColor, Array<{ x: number; z: number }>> = {
    red: [],
    green: [],
    yellow: [],
    blue: [],
  };

  OUTER_TRACK_COORDS.forEach(([r, c], idx) => {
    const w = boardCoordToWorld(c + 0.5, r + 0.5);
    const startCfg = startConfig[idx];
    if (startCfg) {
      finishCellPositions[startCfg.color].push(w);
    } else if (STAR_TRACK_INDICES.has(idx)) {
      starPositions.push(w);
    } else {
      standardPositions.push(w);
    }
  });

  PLAYER_COLORS.forEach((color) => {
    HOME_COLUMN_COORDS[color].forEach(([r, c]) => {
      finishCellPositions[color].push(boardCoordToWorld(c + 0.5, r + 0.5));
    });
  });

  const addInstancedDiscs = (
    positions: Array<{ x: number; z: number }>,
    geo: THREE.BufferGeometry,
    mat: THREE.Material
  ) => {
    if (positions.length === 0) return;
    const im = new THREE.InstancedMesh(geo, mat, positions.length);
    positions.forEach((p, idx) => {
      dummy.position.set(p.x, BOARD_TOP_Y, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      im.setMatrixAt(idx, dummy.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    im.castShadow = castShadows;
    im.receiveShadow = true;
    group.add(im);
  };

  addInstancedDiscs(standardPositions, cellDiscGeo, pearlCellMat);
  addInstancedDiscs(starPositions, cellDiscGeo, safeStarCellMat);
  PLAYER_COLORS.forEach((color) => {
    addInstancedDiscs(finishCellPositions[color], cellDiscGeo, finishCellMaterials[color]);
  });

  // Machined subtle border/shadow collar ring around every track & home-column cell
  const allBorderPositions = [
    ...standardPositions,
    ...starPositions,
    ...PLAYER_COLORS.flatMap((c) => finishCellPositions[c]),
  ];
  const borderInstanced = new THREE.InstancedMesh(
    cellBorderRingGeo,
    cellBorderRingMat,
    allBorderPositions.length
  );
  allBorderPositions.forEach((p, idx) => {
    dummy.position.set(p.x, BOARD_TOP_Y + 0.014, p.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    borderInstanced.setMatrixAt(idx, dummy.matrix);
  });
  borderInstanced.instanceMatrix.needsUpdate = true;
  borderInstanced.computeBoundingSphere();
  borderInstanced.receiveShadow = true;
  group.add(borderInstanced);

  // 7. Engraved Star Safe Decals + Starting & Home-Entry Directional Arrows
  const decalGeo = trackGeo(new THREE.CircleGeometry(0.31, 24));
  decalGeo.rotateX(-Math.PI / 2);

  const starTex = trackTex(createStarEmblemTexture(maxAnisotropy));
  const starDecalMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: starTex,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  starPositions.forEach((p) => {
    const m = new THREE.Mesh(decalGeo, starDecalMat);
    m.position.set(p.x, CELL_DISC_TOP_Y + 0.004, p.z);
    group.add(m);
  });

  const darkArrowTex = trackTex(createArrowEmblemTexture('#20252A', maxAnisotropy));
  const lightArrowTex = trackTex(createArrowEmblemTexture('#F3F5F7', maxAnisotropy));
  const darkArrowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: darkArrowTex,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const lightArrowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: lightArrowTex,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  // Start cell arrows + subtle machined collar ring
  const startRingGeo = trackGeo(new THREE.TorusGeometry(0.41, 0.018, 10, discSegments));
  startRingGeo.rotateX(Math.PI / 2);
  const startRingMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6e9ec,
      metalness: 0.9,
      roughness: 0.18,
    })
  );
  Object.entries(startConfig).forEach(([idxStr, cfg]) => {
    const [r, c] = OUTER_TRACK_COORDS[Number(idxStr)];
    const p = boardCoordToWorld(c + 0.5, r + 0.5);
    const isDark = cfg.color === 'green' || cfg.color === 'blue';
    const arrowMesh = new THREE.Mesh(decalGeo, isDark ? lightArrowMat : darkArrowMat);
    arrowMesh.position.set(p.x, CELL_DISC_TOP_Y + 0.004, p.z);
    arrowMesh.rotation.y = cfg.angleY;
    group.add(arrowMesh);

    const ring = new THREE.Mesh(startRingGeo, startRingMat);
    ring.position.set(p.x, BOARD_TOP_Y + 0.018, p.z);
    group.add(ring);
  });

  // Home-entry turn arrows on outer edge squares (7,0), (0,7), (7,14), (14,7)
  const homeEntries: Array<{ r: number; c: number; angleY: number }> = [
    { r: 7, c: 0, angleY: 0 },
    { r: 0, c: 7, angleY: -Math.PI / 2 },
    { r: 7, c: 14, angleY: Math.PI },
    { r: 14, c: 7, angleY: Math.PI / 2 },
  ];
  homeEntries.forEach(({ r, c, angleY }) => {
    const p = boardCoordToWorld(c + 0.5, r + 0.5);
    const m = new THREE.Mesh(decalGeo, darkArrowMat);
    m.position.set(p.x, CELL_DISC_TOP_Y + 0.004, p.z);
    m.rotation.y = angleY;
    group.add(m);
  });

  // 8. Seamless Monochromatic 3D Home Yards + Active Turn Metallic Frames
  const yardFrameShape = createRoundedFrameShape(4.92, 4.92, 0.44, 0.095);
  const yardFrameGeo = trackGeo(
    new THREE.ExtrudeGeometry(yardFrameShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    })
  );
  yardFrameGeo.rotateX(-Math.PI / 2);

  const yardChannelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x777e83,
      metalness: 0.82,
      roughness: 0.36,
    })
  );

  const yardCollarMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0e4e6,
      metalness: 0.85,
      roughness: 0.24,
    })
  );

  const yardCenters: Record<PlayerColor, { x: number; z: number }> = {
    red: boardCoordToWorld(3, 3),
    green: boardCoordToWorld(12, 3),
    yellow: boardCoordToWorld(12, 12),
    blue: boardCoordToWorld(3, 12),
  };

  const yardTurnRings = {} as Record<PlayerColor, THREE.Mesh>;

  // Dedicated recessed dark brushed-gunmetal dice staging pad in each corner yard center
  const dicePadGeo = trackGeo(createBevelledDiscGeometry(0.84, 0.022, discSegments));
  const dicePadMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x25292e,
      metalness: 0.72,
      roughness: 0.42,
      clearcoat: 0.28,
      envMapIntensity: 1.05,
    })
  );
  const dicePadRimGeo = trackGeo(new THREE.TorusGeometry(0.86, 0.028, 10, discSegments));
  dicePadRimGeo.rotateX(Math.PI / 2);
  const dicePadRimMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x929899,
      metalness: 0.88,
      roughness: 0.24,
      envMapIntensity: 1.25,
    })
  );

  PLAYER_COLORS.forEach((color) => {
    const center = yardCenters[color];

    // Recessed brushed perimeter trim
    const trim = new THREE.Mesh(yardFrameGeo, yardChannelMat);
    trim.position.set(center.x, BOARD_TOP_Y + 0.002, center.z);
    trim.receiveShadow = true;
    group.add(trim);

    // Distinct dark gunmetal dice placement medallion at yard center
    const dicePad = new THREE.Mesh(dicePadGeo, dicePadMat);
    dicePad.position.set(center.x, BOARD_TOP_Y, center.z);
    dicePad.receiveShadow = true;
    group.add(dicePad);

    const dicePadRim = new THREE.Mesh(dicePadRimGeo, dicePadRimMat);
    dicePadRim.position.set(center.x, BOARD_TOP_Y + 0.018, center.z);
    group.add(dicePadRim);

    // Subtle illuminated champagne/metallic active-turn bezel (scales/fades smoothly)
    const turnMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: color === 'yellow' ? 0xf2dba4 : 0xf4f6f8,
        emissive: color === 'yellow' ? 0xb28a41 : 0x9aa3ab,
        emissiveIntensity: 0.42,
        metalness: 0.88,
        roughness: 0.16,
        transparent: true,
        opacity: 0,
      })
    );
    const turnFrame = new THREE.Mesh(yardFrameGeo, turnMat);
    turnFrame.position.set(center.x, BOARD_TOP_Y + 0.012, center.z);
    turnFrame.scale.set(1.02, 1.2, 1.02);
    group.add(turnFrame);
    yardTurnRings[color] = turnFrame;

    // 4 physical circular metallic resting pads per corner yard
    const pads = HOME_YARD_SLOTS[color].map(([r, c]) => boardCoordToWorld(c + 0.25, r + 0.25));
    addInstancedDiscs(pads, yardPadGeo, finishCellMaterials[color]);
    pads.forEach((p) => {
      const collar = new THREE.Mesh(yardCollarGeo, yardCollarMat);
      collar.position.set(p.x, BOARD_TOP_Y + 0.014, p.z);
      group.add(collar);
    });
  });

  // 9. 3D Luxury Center Finishing Platform & Sculpted Champagne-Gold LudoCrown Emblem
  const centerPlinthShape = createRoundedRectShape(2.94, 2.94, 0.3);
  const centerPlinthGeo = trackGeo(
    new THREE.ExtrudeGeometry(centerPlinthShape, {
      depth: 0.048,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.014,
      bevelSegments: 3,
    })
  );
  centerPlinthGeo.rotateX(-Math.PI / 2);
  const centerPlinthMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x16191d,
      metalness: 0.82,
      roughness: 0.24,
      clearcoat: 0.5,
    })
  );
  const centerPlinth = new THREE.Mesh(centerPlinthGeo, centerPlinthMat);
  centerPlinth.position.set(0, BOARD_TOP_Y, 0);
  centerPlinth.receiveShadow = true;
  centerPlinth.castShadow = castShadows;
  group.add(centerPlinth);

  // 4 Physical Metallic Directional Finishing Wedges
  const buildWedge = (pts: Array<[number, number]>, mat: THREE.Material) => {
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    s.lineTo(pts[1][0], pts[1][1]);
    s.lineTo(pts[2][0], pts[2][1]);
    s.closePath();
    const geo = trackGeo(
      new THREE.ExtrudeGeometry(s, {
        depth: 0.025,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 2,
      })
    );
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = BOARD_TOP_Y + 0.056;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  // In Shape XY -> rotateX(-PI/2) maps (x, y) -> (x, 0, -y)
  const w = 1.32;
  const inset = 0.04;
  buildWedge(
    [
      [-w, -w + inset],
      [-w, w - inset],
      [-inset, 0],
    ],
    finishCellMaterials.red
  );
  buildWedge(
    [
      [-w + inset, w],
      [w - inset, w],
      [0, inset],
    ],
    finishCellMaterials.green
  );
  buildWedge(
    [
      [w, w - inset],
      [w, -w + inset],
      [inset, 0],
    ],
    finishCellMaterials.yellow
  );
  buildWedge(
    [
      [-w + inset, -w],
      [w - inset, -w],
      [0, -inset],
    ],
    finishCellMaterials.blue
  );

  // Sculpted 3D Central Pedestal & Champagne-Gold Crown
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, BOARD_TOP_Y + 0.088, 0);

  const centerMedallionGeo = trackGeo(createBevelledDiscGeometry(0.62, 0.075, discSegments));
  const centerMedallion = new THREE.Mesh(centerMedallionGeo, centerPlinthMat);
  centerMedallion.castShadow = castShadows;
  centerMedallion.receiveShadow = true;
  crownGroup.add(centerMedallion);

  const centerRimGeo = trackGeo(new THREE.TorusGeometry(0.62, 0.024, 12, discSegments));
  centerRimGeo.rotateX(Math.PI / 2);
  const centerRimMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe6eaed,
      metalness: 0.95,
      roughness: 0.12,
      clearcoat: 0.8,
    })
  );
  const centerRim = new THREE.Mesh(centerRimGeo, centerRimMat);
  centerRim.position.y = 0.055;
  crownGroup.add(centerRim);

  const crown3DGeo = trackGeo(create3DCrownGeometry());
  const crown3DMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe5c88e,
      metalness: 0.96,
      roughness: 0.14,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.6,
    })
  );
  const crownMesh = new THREE.Mesh(crown3DGeo, crown3DMat);
  crownMesh.position.y = 0.115;
  crownMesh.castShadow = castShadows;
  crownGroup.add(crownMesh);
  group.add(crownGroup);

  // 10. Destination Preview Ring (visible when hovering a valid selectable 3D pawn)
  const previewGeo = trackGeo(new THREE.TorusGeometry(0.41, 0.032, 12, 36));
  previewGeo.rotateX(Math.PI / 2);
  const previewMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf2dba4,
      emissive: 0xa6823f,
      emissiveIntensity: 0.65,
      metalness: 0.85,
      roughness: 0.18,
      transparent: true,
      opacity: 0.9,
    })
  );
  const previewRing = new THREE.Mesh(previewGeo, previewMat);
  previewRing.position.y = CELL_DISC_TOP_Y + 0.032;
  previewRing.visible = false;
  group.add(previewRing);

  // 11. Capture Shockwave Ring (expands cleanly on opponent capture)
  const captureGeo = trackGeo(new THREE.TorusGeometry(0.45, 0.036, 12, 40));
  captureGeo.rotateX(Math.PI / 2);
  const captureMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xe9cf99,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  const captureRing = new THREE.Mesh(captureGeo, captureMat);
  captureRing.position.y = CELL_DISC_TOP_Y + 0.05;
  captureRing.visible = false;
  group.add(captureRing);

  return {
    group,
    yardTurnRings,
    previewRing,
    captureRing,
    crownGroup,
    dispose: () => {
      brushedMaps.dispose();
      disposableGeometries.forEach((g) => g.dispose());
      disposableMaterials.forEach((m) => m.dispose());
      disposableTextures.forEach((t) => t.dispose());
    },
  };
}
