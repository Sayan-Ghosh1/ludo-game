import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { GameLastEvent, PlayerColor, TokensMap } from '../../types/ludo';
import {
  PLAYER_COLORS,
  getStepPath,
  getTargetPosition,
  getTokenBoardPoint,
} from '../../lib/ludoRules';
import {
  boardCoordToWorld,
  createStudioEnvironment,
  detectWebGLCapabilities,
  disposeObject3D,
  scheduleAfterSoftwareDraw,
} from './three/webglUtils';
import { CELL_DISC_TOP_Y, DICE_PAD_TOP_Y, buildLuxuryMetallicBoard } from './three/boardBuilder';
import {
  PawnEntity,
  createPawnEntity,
  createSharedPawnResources,
} from './three/pawnBuilder';
import {
  DICE_HALF,
  createLuxuryDice3D,
  getDiceTargetQuaternion,
} from './three/diceBuilder';

export type CameraPreset = 'tabletop' | 'top' | 'low';

export interface LudoBoard3DProps {
  tokens: TokensMap;
  activeColors: PlayerColor[];
  currentTurnColor: PlayerColor;
  validTokenIndices: number[];
  canInteract: boolean;
  diceValue: number | null;
  diceRolling?: boolean;
  canRoll?: boolean;
  lastEvent: GameLastEvent | null;
  cameraPreset: CameraPreset;
  resetSignal: number;
  reducedQuality: boolean;
  onSelectToken: (tokenIndex: number) => void;
  onRollDice?: () => void;
  onWebGLUnavailable: () => void;
}

interface HopStep {
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  arcHeight: number;
  duration: number;
  spinCapture?: boolean;
}

interface PawnAnimState {
  currentX: number;
  currentZ: number;
  targetX: number;
  targetZ: number;
  targetScale: number;
  currentScale: number;
  queue: HopStep[];
  activeStep: HopStep | null;
  stepElapsed: number;
  landingBounce: number;
  lastRelPos: number;
}

interface DiceAnimState {
  phase: 'idle' | 'tumbling' | 'settling';
  elapsed: number;
  duration: number;
  restX: number;
  restZ: number;
  startX: number;
  startZ: number;
  targetQuat: THREE.Quaternion;
  spinAxis: THREE.Vector3;
  spinSpeed: number;
  lastAppliedValue: number;
  lastRollTimestamp: string;
}

const STACK_OFFSETS_3D: Record<number, Array<[number, number]>> = {
  1: [[0, 0]],
  2: [
    [-0.24, -0.1],
    [0.24, 0.1],
  ],
  3: [
    [0, -0.2],
    [-0.23, 0.15],
    [0.23, 0.15],
  ],
  4: [
    [-0.22, -0.17],
    [0.22, -0.17],
    [-0.22, 0.17],
    [0.22, 0.17],
  ],
};

// Open brushed-silver center staging pad inside each player's 6x6 corner yard for the 3D chrome die
const DICE_YARD_ANCHORS: Record<PlayerColor, { x: number; z: number }> = {
  red: boardCoordToWorld(3.0, 3.0),
  green: boardCoordToWorld(12.0, 3.0),
  yellow: boardCoordToWorld(12.0, 12.0),
  blue: boardCoordToWorld(3.0, 12.0),
};

// Exact physical bounds of the 15.84x15.84 aluminium slab plus enlarged upright sculpted pawns
const BOARD_FIT_POINTS: ReadonlyArray<THREE.Vector3> = [
  new THREE.Vector3(-7.92, 0.24, -7.92),
  new THREE.Vector3(7.92, 0.24, -7.92),
  new THREE.Vector3(-7.92, 0.24, 7.92),
  new THREE.Vector3(7.92, 0.24, 7.92),
  new THREE.Vector3(-7.92, -0.22, -7.92),
  new THREE.Vector3(7.92, -0.22, -7.92),
  new THREE.Vector3(-7.92, -0.22, 7.92),
  new THREE.Vector3(7.92, -0.22, 7.92),
  new THREE.Vector3(-6.6, 1.9, -6.6),
  new THREE.Vector3(6.6, 1.9, -6.6),
  new THREE.Vector3(-6.6, 1.9, 6.6),
  new THREE.Vector3(6.6, 1.9, 6.6),
];

function getResponsiveFov(viewportWidth: number): number {
  return viewportWidth < 640 ? 38 : 36;
}

/**
 * Computes an exact perspective camera placement that frames the full 3D aluminium slab
 * and sculpted pawns cleanly inside the viewport with zero corner clipping.
 * On mobile screens (< 640px), fills ~96.5% of the square canvas width with a slightly
 * higher elevation so cells, home paths, and tokens stay unmistakably legible.
 */
function getCameraPresetVectors(
  preset: CameraPreset,
  aspect: number,
  viewportWidth: number
): { pos: THREE.Vector3; target: THREE.Vector3; fov: number } {
  const isMobile = viewportWidth < 640;
  const isTablet = viewportWidth >= 640 && viewportWidth < 1024;
  const fov = getResponsiveFov(viewportWidth);
  const maxFill = isMobile ? 0.968 : isTablet ? 0.948 : 0.93;

  let dir: THREE.Vector3;
  let target: THREE.Vector3;

  if (preset === 'top') {
    dir = new THREE.Vector3(0, 1.0, isMobile ? 0.06 : 0.09).normalize();
    target = new THREE.Vector3(0, 0, 0.05);
  } else if (preset === 'low') {
    dir = isMobile
      ? new THREE.Vector3(0.5, 0.74, 0.78).normalize()
      : new THREE.Vector3(0.54, 0.66, 0.8).normalize();
    target = new THREE.Vector3(0, 0.06, 0.25);
  } else {
    // Default 'tabletop' elevated three-quarter luxury product render perspective.
    // Mobile uses a slightly steeper polar elevation so far-row cells and pawns never foreshorten.
    dir = isMobile
      ? new THREE.Vector3(0, 1.0, 0.36).normalize()
      : new THREE.Vector3(0, 1.0, 0.52).normalize();
    target = new THREE.Vector3(0, 0, isMobile ? 0.2 : 0.32);
  }

  const probeCam = new THREE.PerspectiveCamera(fov, Math.max(aspect, 0.5), 0.5, 120);
  const projPt = new THREE.Vector3();

  let lo = 11;
  let hi = 56;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) * 0.5;
    probeCam.position.copy(target).addScaledVector(dir, mid);
    probeCam.lookAt(target);
    probeCam.updateMatrixWorld();
    probeCam.updateProjectionMatrix();

    let maxNdc = 0;
    for (let j = 0; j < BOARD_FIT_POINTS.length; j++) {
      projPt.copy(BOARD_FIT_POINTS[j]).project(probeCam);
      const ax = Math.abs(projPt.x);
      const ay = Math.abs(projPt.y);
      if (ax > maxNdc) maxNdc = ax;
      if (ay > maxNdc) maxNdc = ay;
    }

    if (maxNdc > maxFill) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const pos = target.clone().addScaledVector(dir, hi);
  return { pos, target, fov };
}

// Pre-allocated math helpers outside render loop (Zero GC)
const _rayMouse = new THREE.Vector2();
const _tmpQuat = new THREE.Quaternion();
const _deltaQuat = new THREE.Quaternion();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();

export function LudoBoard3D({
  tokens,
  activeColors,
  currentTurnColor,
  validTokenIndices,
  canInteract,
  diceValue,
  diceRolling = false,
  canRoll = false,
  lastEvent,
  cameraPreset,
  resetSignal,
  reducedQuality,
  onSelectToken,
  onRollDice,
  onWebGLUnavailable,
}: LudoBoard3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Mirror React props into a stable mutable ref so Three.js never remounts on game turns
  const livePropsRef = useRef({
    tokens,
    activeColors,
    currentTurnColor,
    validTokenIndices,
    canInteract,
    diceValue,
    diceRolling,
    canRoll,
    lastEvent,
    cameraPreset,
    resetSignal,
    onSelectToken,
    onRollDice,
  });
  livePropsRef.current = {
    tokens,
    activeColors,
    currentTurnColor,
    validTokenIndices,
    canInteract,
    diceValue,
    diceRolling,
    canRoll,
    lastEvent,
    cameraPreset,
    resetSignal,
    onSelectToken,
    onRollDice,
  };

  useEffect(() => {
    const mountEl = containerRef.current;
    if (!mountEl) return;

    const caps = detectWebGLCapabilities();
    if (!caps.supported) {
      onWebGLUnavailable();
      return;
    }

    const isSoftwareGl = caps.isSoftwareGl;
    const lowCost = isSoftwareGl || reducedQuality;
    const enableShadows = !isSoftwareGl;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !lowCost,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      onWebGLUnavailable();
      return;
    }

    const width = Math.max(1, mountEl.clientWidth);
    const height = Math.max(1, mountEl.clientHeight);
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, reducedQuality ? 1.5 : 2)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = enableShadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    mountEl.appendChild(renderer.domElement);

    // Scene & Studio Atmosphere
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07080a);
    scene.fog = new THREE.FogExp2(0x07080a, 0.0065);

    let envHandle: ReturnType<typeof createStudioEnvironment>;
    try {
      envHandle = createStudioEnvironment(renderer);
      scene.environment = envHandle.texture;
    } catch {
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
      onWebGLUnavailable();
      return;
    }

    // Camera + OrbitControls
    const aspect = width / height;
    const viewportW = typeof window !== 'undefined' ? window.innerWidth : width;
    const initialCam = getCameraPresetVectors(
      livePropsRef.current.cameraPreset,
      aspect,
      viewportW
    );
    const camera = new THREE.PerspectiveCamera(initialCam.fov, aspect, 0.5, 120);
    camera.position.copy(initialCam.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(initialCam.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.075;
    controls.enablePan = false;
    controls.minPolarAngle = 0.06;
    controls.maxPolarAngle = Math.PI / 2.35;
    controls.minDistance = 12;
    controls.maxDistance = 44;
    controls.rotateSpeed = 0.72;
    controls.zoomSpeed = 0.85;
    controls.update();

    let camTransitionActive = false;
    let hasUserOrbited = false;
    let lastCameraPreset = livePropsRef.current.cameraPreset;
    let lastResetSignal = livePropsRef.current.resetSignal;
    _camGoalPos.copy(initialCam.pos);
    _camGoalTarget.copy(initialCam.target);

    const onControlStart = () => {
      camTransitionActive = false;
      hasUserOrbited = true;
    };
    controls.addEventListener('start', onControlStart);

    // 3-Point Studio Lighting + Overhead Softbox Reflection
    const hemiLight = new THREE.HemisphereLight(0xdce8f8, 0x1c1e22, 0.8);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e6, 2.35);
    keyLight.position.set(10.5, 21, 9.5);
    keyLight.castShadow = enableShadows;
    if (enableShadows) {
      const shadowRes = reducedQuality ? 1024 : 2048;
      keyLight.shadow.mapSize.set(shadowRes, shadowRes);
      keyLight.shadow.camera.near = 6;
      keyLight.shadow.camera.far = 42;
      keyLight.shadow.camera.left = -10.5;
      keyLight.shadow.camera.right = 10.5;
      keyLight.shadow.camera.top = 10.5;
      keyLight.shadow.camera.bottom = -10.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
      keyLight.shadow.radius = 3;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xc7dcf5, 0.92);
    fillLight.position.set(-13, 13, -7);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffe9ca, 1.05);
    rimLight.position.set(-3, 9.5, -14.5);
    scene.add(rimLight);

    if (!lowCost) {
      RectAreaLightUniformsLib.init();
      const softboxTop = new THREE.RectAreaLight(0xffffff, 2.2, 12, 8);
      softboxTop.position.set(-4, 13.5, 4);
      softboxTop.lookAt(0, 0, 0);
      scene.add(softboxTop);

      const softboxWarm = new THREE.RectAreaLight(0xfff1d6, 1.4, 10, 4);
      softboxWarm.position.set(8, 9, -6);
      softboxWarm.lookAt(0, 0, 0);
      scene.add(softboxWarm);
    }

    // Build Physical 3D Luxury Metallic Board
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const boardScene = buildLuxuryMetallicBoard(maxAniso, reducedQuality, enableShadows);
    scene.add(boardScene.group);

    // Build All 16 Sculpted 3D Metallic Pawns (reusing shared LatheGeometry & PBR materials)
    const pawnRes = createSharedPawnResources(maxAniso, reducedQuality);
    const pawns = new Map<string, PawnEntity>();
    const pawnAnims = new Map<string, PawnAnimState>();
    const clickableProxies: THREE.Object3D[] = [];

    for (const color of PLAYER_COLORS) {
      for (let i = 0; i < 4; i++) {
        const entity = createPawnEntity(color, i, pawnRes, enableShadows, true);
        const relPos = livePropsRef.current.tokens[color]?.[i] ?? -1;
        const pt = getTokenBoardPoint(color, i, relPos);
        const world = boardCoordToWorld(pt.x, pt.y);
        entity.group.position.set(world.x, CELL_DISC_TOP_Y, world.z);
        entity.group.visible = livePropsRef.current.activeColors.includes(color);
        scene.add(entity.group);
        pawns.set(entity.id, entity);
        clickableProxies.push(entity.hitProxy);

        pawnAnims.set(entity.id, {
          currentX: world.x,
          currentZ: world.z,
          targetX: world.x,
          targetZ: world.z,
          targetScale: 1,
          currentScale: 1,
          queue: [],
          activeStep: null,
          stepElapsed: 0,
          landingBounce: 0,
          lastRelPos: relPos,
        });
      }
    }

    // Build Actual 3D Mirror-Chrome Silver Die seated flush on the recessed yard dice pad
    const dice3D = createLuxuryDice3D(reducedQuality, enableShadows);
    const initialAnchor = DICE_YARD_ANCHORS[livePropsRef.current.currentTurnColor];
    dice3D.root.position.set(initialAnchor.x, DICE_PAD_TOP_Y, initialAnchor.z);
    const initialDieVal = livePropsRef.current.diceValue ?? 6;
    const diceTargetQuat = new THREE.Quaternion();
    getDiceTargetQuaternion(initialDieVal, 0.28, diceTargetQuat);
    dice3D.cubeGroup.quaternion.copy(diceTargetQuat);
    scene.add(dice3D.root);
    clickableProxies.push(dice3D.hitProxy);

    const diceAnim: DiceAnimState = {
      phase: 'idle',
      elapsed: 0,
      duration: 0.78,
      restX: initialAnchor.x,
      restZ: initialAnchor.z,
      startX: initialAnchor.x,
      startZ: initialAnchor.z,
      targetQuat: diceTargetQuat.clone(),
      spinAxis: new THREE.Vector3(1, 0.7, 0.45).normalize(),
      spinSpeed: 17,
      lastAppliedValue: initialDieVal,
      lastRollTimestamp: livePropsRef.current.lastEvent?.timestamp ?? '',
    };

    // Capture & Win Animation Trackers
    let captureAnimTime = -1;
    let lastCaptureTimestamp = '';
    let winActive = false;

    // Pre-warm shaders once on real GPUs
    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // Defer compilation cleanly to first draw or fallback on render failure
      }
    }

    // Raycasting & Pointer Handling (dedicated layer 1 hit proxies)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    let hoveredPawnKey: string | null = null;
    let pointerDownPos: { x: number; y: number } | null = null;
    let lastMoveRaycastTs = 0;

    const updateRayFromClient = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
    };

    const getInteractiveHit = (clientX: number, clientY: number) => {
      updateRayFromClient(clientX, clientY);
      const hits = raycaster.intersectObjects(clickableProxies, false);
      const props = livePropsRef.current;

      for (const hit of hits) {
        const data = hit.object.userData;
        if (data.entityType === 'pawn') {
          const isSelectable =
            props.canInteract &&
            data.color === props.currentTurnColor &&
            props.validTokenIndices.includes(data.tokenIndex);
          if (isSelectable) {
            return { type: 'pawn' as const, color: data.color as PlayerColor, tokenIndex: data.tokenIndex as number };
          }
        } else if (data.entityType === 'dice' && props.canRoll && props.onRollDice) {
          return { type: 'dice' as const };
        }
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      const tapTolerance = e.pointerType === 'touch' ? 14 : 9;
      if (dist > tapTolerance) return; // Ignore camera orbit drags

      const hit = getInteractiveHit(e.clientX, e.clientY);
      if (!hit) return;

      if (hit.type === 'pawn') {
        hoveredPawnKey = null;
        boardScene.previewRing.visible = false;
        livePropsRef.current.onSelectToken(hit.tokenIndex);
      } else if (hit.type === 'dice' && livePropsRef.current.onRollDice) {
        livePropsRef.current.onRollDice();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastMoveRaycastTs < 45) return;
      lastMoveRaycastTs = now;

      const hit = getInteractiveHit(e.clientX, e.clientY);
      if (hit?.type === 'pawn') {
        renderer.domElement.style.cursor = 'pointer';
        hoveredPawnKey = `${hit.color}-${hit.tokenIndex}`;

        const props = livePropsRef.current;
        const colorTokens = props.tokens?.[props.currentTurnColor];
        if (props.diceValue !== null && colorTokens) {
          const fromPos = colorTokens[hit.tokenIndex];
          const targetPos = getTargetPosition(fromPos, props.diceValue);
          if (targetPos !== null) {
            const pt = getTokenBoardPoint(props.currentTurnColor, hit.tokenIndex, targetPos);
            const world = boardCoordToWorld(pt.x, pt.y);
            boardScene.previewRing.position.set(world.x, CELL_DISC_TOP_Y + 0.036, world.z);
            boardScene.previewRing.visible = true;
          }
        }
      } else if (hit?.type === 'dice') {
        renderer.domElement.style.cursor = 'pointer';
        hoveredPawnKey = null;
        boardScene.previewRing.visible = false;
      } else {
        renderer.domElement.style.cursor = 'grab';
        hoveredPawnKey = null;
        boardScene.previewRing.visible = false;
      }
    };

    const onPointerLeave = () => {
      hoveredPawnKey = null;
      boardScene.previewRing.visible = false;
      renderer.domElement.style.cursor = 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    // WebGL Context Loss Protection
    const onContextLost = (e: Event) => {
      e.preventDefault();
      onWebGLUnavailable();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Responsive ResizeObserver: updates aspect, FOV, and re-fits camera across breakpoints
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      const nextAspect = w / h;
      const currentViewportW = typeof window !== 'undefined' ? window.innerWidth : w;

      camera.aspect = nextAspect;
      const nextFov = getResponsiveFov(currentViewportW);
      if (camera.fov !== nextFov) {
        camera.fov = nextFov;
      }
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);

      if (!hasUserOrbited) {
        const refit = getCameraPresetVectors(
          livePropsRef.current.cameraPreset,
          nextAspect,
          currentViewportW
        );
        camera.position.copy(refit.pos);
        controls.target.copy(refit.target);
        _camGoalPos.copy(refit.pos);
        _camGoalTarget.copy(refit.target);
        controls.update();
      }
    });
    resizeObserver.observe(mountEl);

    /**
     * Synchronizes React game state props into 3D pawn hop queues, capture ripples,
     * dice tumble targets, and camera transitions each frame without re-mounting WebGL.
     */
    const syncStateFromProps = () => {
      const props = livePropsRef.current;

      // 1. Camera preset or reset button changes
      if (props.cameraPreset !== lastCameraPreset || props.resetSignal !== lastResetSignal) {
        lastCameraPreset = props.cameraPreset;
        lastResetSignal = props.resetSignal;
        hasUserOrbited = false;
        const currentViewportW =
          typeof window !== 'undefined' ? window.innerWidth : mountEl.clientWidth;
        const goal = getCameraPresetVectors(props.cameraPreset, camera.aspect, currentViewportW);
        if (camera.fov !== goal.fov) {
          camera.fov = goal.fov;
          camera.updateProjectionMatrix();
        }
        _camGoalPos.copy(goal.pos);
        _camGoalTarget.copy(goal.target);
        camTransitionActive = true;
      }

      // 2. Group active tokens by logical cell for clean 3D stacking offsets
      const cellGroups = new Map<string, string[]>();
      const tokenPoints = new Map<string, { x: number; z: number; cellKey: string; relPos: number }>();

      for (const color of PLAYER_COLORS) {
        const isActive = props.activeColors.includes(color);
        const arr = props.tokens[color] ?? [-1, -1, -1, -1];
        for (let i = 0; i < 4; i++) {
          const id = `${color}-${i}`;
          const pawn = pawns.get(id);
          if (pawn) pawn.group.visible = isActive;
          if (!isActive) continue;

          const relPos = arr[i];
          const pt = getTokenBoardPoint(color, i, relPos);
          const world = boardCoordToWorld(pt.x, pt.y);
          tokenPoints.set(id, { x: world.x, z: world.z, cellKey: pt.cellKey, relPos });

          const list = cellGroups.get(pt.cellKey) ?? [];
          list.push(id);
          cellGroups.set(pt.cellKey, list);
        }
      }

      // 3. Detect logical moves & build physical hop sequences
      for (const [id, info] of tokenPoints.entries()) {
        const anim = pawnAnims.get(id)!;
        const pawn = pawns.get(id)!;
        const group = cellGroups.get(info.cellKey) ?? [id];
        const idxInGroup = group.indexOf(id);
        const count = Math.min(group.length, 4);
        const offsets = STACK_OFFSETS_3D[count] ?? STACK_OFFSETS_3D[4];
        const [ox, oz] = offsets[idxInGroup % offsets.length];

        const finalX = info.x + ox;
        const finalZ = info.z + oz;
        anim.targetScale = group.length === 1 ? 1 : group.length === 2 ? 0.78 : 0.68;

        if (info.relPos !== anim.lastRelPos) {
          const prevPos = anim.lastRelPos;
          const nextPos = info.relPos;
          anim.lastRelPos = nextPos;
          anim.queue.length = 0;
          anim.activeStep = null;

          let cursorX = anim.currentX;
          let cursorZ = anim.currentZ;

          if (nextPos === -1 && prevPos >= 0) {
            // Captured! Dramatic high return arc back to resting yard pad
            anim.queue.push({
              fromX: cursorX,
              fromZ: cursorZ,
              toX: finalX,
              toZ: finalZ,
              arcHeight: 2.55,
              duration: 0.62,
              spinCapture: true,
            });
          } else if (prevPos === -1 && nextPos === 0) {
            // Entering the board from yard onto starting medallion
            anim.queue.push({
              fromX: cursorX,
              fromZ: cursorZ,
              toX: finalX,
              toZ: finalZ,
              arcHeight: 1.05,
              duration: 0.34,
            });
          } else if (nextPos > prevPos && prevPos >= 0) {
            // Step-by-step physical hopping along every traversed circular cell
            const stepPositions = getStepPath(prevPos, nextPos);
            stepPositions.forEach((stepRelPos, sIdx) => {
              const isLast = sIdx === stepPositions.length - 1;
              const sPt = getTokenBoardPoint(pawn.color, pawn.tokenIndex, stepRelPos);
              const sWorld = boardCoordToWorld(sPt.x, sPt.y);
              const toX = isLast ? finalX : sWorld.x;
              const toZ = isLast ? finalZ : sWorld.z;
              anim.queue.push({
                fromX: cursorX,
                fromZ: cursorZ,
                toX,
                toZ,
                arcHeight: isLast ? 0.64 : 0.54,
                duration: 0.145,
              });
              cursorX = toX;
              cursorZ = toZ;
            });
          } else {
            // Match reset or instant state reconciliation
            anim.currentX = finalX;
            anim.currentZ = finalZ;
          }
        }

        anim.targetX = finalX;
        anim.targetZ = finalZ;

        // Show subtle champagne metallic ring beneath valid selectable pawns
        const isSelectable =
          props.canInteract &&
          pawn.color === props.currentTurnColor &&
          props.validTokenIndices.includes(pawn.tokenIndex);
        pawn.selectRing.visible = isSelectable;
      }

      // 4. Sync 3D Chrome Die anchor & authoritative tumble animation
      const anchor = DICE_YARD_ANCHORS[props.currentTurnColor];
      diceAnim.restX = anchor.x;
      diceAnim.restZ = anchor.z;
      dice3D.readyRing.visible = Boolean(props.canRoll && !props.diceRolling);

      const ev = props.lastEvent;
      const isRollEvent =
        ev &&
        (ev.type === 'roll' || ev.type === 'skip' || ev.type === 'forfeit_sixes') &&
        ev.timestamp !== diceAnim.lastRollTimestamp;

      if (props.diceRolling && diceAnim.phase !== 'tumbling') {
        diceAnim.phase = 'tumbling';
        diceAnim.elapsed = 0;
        diceAnim.startX = dice3D.root.position.x;
        diceAnim.startZ = dice3D.root.position.z;
        diceAnim.spinAxis.set(
          0.7 + Math.random() * 0.6,
          0.6 + Math.random() * 0.6,
          0.5 + Math.random() * 0.7
        ).normalize();
      } else if (!props.diceRolling && (isRollEvent || diceAnim.phase === 'tumbling')) {
        if (ev) diceAnim.lastRollTimestamp = ev.timestamp;
        const authoritativeVal = props.diceValue ?? ev?.dice ?? diceAnim.lastAppliedValue;
        diceAnim.lastAppliedValue = authoritativeVal;
        const randomYaw = (Math.random() - 0.5) * 1.1;
        getDiceTargetQuaternion(authoritativeVal, randomYaw, diceAnim.targetQuat);
        diceAnim.phase = 'settling';
        diceAnim.elapsed = 0;
        diceAnim.duration = 0.68;
        diceAnim.startX = dice3D.root.position.x;
        diceAnim.startZ = dice3D.root.position.z;
      } else if (
        !props.diceRolling &&
        diceAnim.phase === 'idle' &&
        props.diceValue !== null &&
        props.diceValue !== diceAnim.lastAppliedValue
      ) {
        diceAnim.lastAppliedValue = props.diceValue;
        getDiceTargetQuaternion(props.diceValue, 0.25, diceAnim.targetQuat);
        dice3D.cubeGroup.quaternion.copy(diceAnim.targetQuat);
      }

      // 5. Capture shockwave & victory celebration triggers
      if (
        ev &&
        ev.type === 'capture' &&
        ev.to_pos !== undefined &&
        ev.timestamp !== lastCaptureTimestamp
      ) {
        lastCaptureTimestamp = ev.timestamp;
        const pt = getTokenBoardPoint(ev.actor_color, ev.token_index ?? 0, ev.to_pos);
        const world = boardCoordToWorld(pt.x, pt.y);
        boardScene.captureRing.position.set(world.x, CELL_DISC_TOP_Y + 0.05, world.z);
        boardScene.captureRing.scale.setScalar(0.5);
        boardScene.captureRing.visible = true;
        captureAnimTime = 0;
      }

      winActive = Boolean(ev && ev.type === 'win');
    };

    // Animation Loop (60 FPS rAF on GPU, GPU-fence-paced afterDraw on software WebGL)
    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    const timer = new THREE.Timer();

    const tick = () => {
      if (disposed) return;

      timer.update();
      const dt = Math.min(timer.getDelta(), 0.05);
      const elapsed = timer.getElapsed();
      syncStateFromProps();

      // Smooth damped camera preset transitions
      if (camTransitionActive) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoalPos.x, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoalPos.y, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoalPos.z, 6, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camGoalTarget.x, 6, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camGoalTarget.y, 6, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camGoalTarget.z, 6, dt);
        if (
          camera.position.distanceTo(_camGoalPos) < 0.03 &&
          controls.target.distanceTo(_camGoalTarget) < 0.02
        ) {
          camTransitionActive = false;
        }
      }
      controls.update();

      // Active-turn corner yard subtle luminous fade
      const activeTurn = livePropsRef.current.currentTurnColor;
      for (const color of PLAYER_COLORS) {
        const frame = boardScene.yardTurnRings[color];
        const mat = frame.material as THREE.MeshPhysicalMaterial;
        const targetOpacity = color === activeTurn ? 0.78 + Math.sin(elapsed * 2.8) * 0.14 : 0;
        mat.opacity = THREE.MathUtils.damp(mat.opacity, targetOpacity, 7, dt);
        frame.visible = mat.opacity > 0.01;
      }

      // Animate all 16 sculpted 3D pawns
      const props = livePropsRef.current;
      for (const [id, pawn] of pawns.entries()) {
        if (!pawn.group.visible) continue;
        const anim = pawnAnims.get(id)!;

        // Pop next hop step if idle
        if (!anim.activeStep && anim.queue.length > 0) {
          anim.activeStep = anim.queue.shift()!;
          anim.stepElapsed = 0;
        }

        let liftY = 0;
        let tiltX = 0;
        let tiltZ = 0;
        let spinY = 0;

        if (anim.activeStep) {
          const step = anim.activeStep;
          anim.stepElapsed += dt;
          const rawT = Math.min(1, anim.stepElapsed / step.duration);
          // Smooth cubic ease-in-out acceleration & deceleration
          const easeT = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

          anim.currentX = THREE.MathUtils.lerp(step.fromX, step.toX, easeT);
          anim.currentZ = THREE.MathUtils.lerp(step.fromZ, step.toZ, easeT);
          liftY = Math.sin(rawT * Math.PI) * step.arcHeight;

          // Subtle physical forward lean during travel
          const dx = step.toX - step.fromX;
          const dz = step.toZ - step.fromZ;
          const tiltMag = Math.sin(rawT * Math.PI) * 0.22;
          const len = Math.hypot(dx, dz) || 1;
          tiltZ = -(dx / len) * tiltMag;
          tiltX = (dz / len) * tiltMag;

          if (step.spinCapture) {
            spinY = rawT * Math.PI * 3;
          }

          if (rawT >= 1) {
            anim.currentX = step.toX;
            anim.currentZ = step.toZ;
            anim.activeStep = null;
            anim.landingBounce = 1;
          }
        } else {
          // Smooth settling toward target stacking offset
          anim.currentX = THREE.MathUtils.damp(anim.currentX, anim.targetX, 11, dt);
          anim.currentZ = THREE.MathUtils.damp(anim.currentZ, anim.targetZ, 11, dt);
        }

        // Gentle cushioned landing squash/bounce
        if (anim.landingBounce > 0.001) {
          anim.landingBounce = Math.max(0, anim.landingBounce - dt * 5.5);
        }
        const bounceScaleY = 1 - Math.sin(anim.landingBounce * Math.PI) * 0.08;
        const bounceScaleXZ = 1 + Math.sin(anim.landingBounce * Math.PI) * 0.05;

        // Subtle lift & breathing when selectable or hovered
        const isHovered = hoveredPawnKey === id;
        const isSelectable = pawn.selectRing.visible;
        if (isSelectable && !anim.activeStep) {
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.4);
          liftY += isHovered ? 0.16 : pulse * 0.055;
          pawn.selectRing.scale.setScalar(1 + pulse * 0.09);
        }

        // Celebratory gentle metallic hover for winning player's pawns
        if (winActive && pawn.color === props.lastEvent?.actor_color && anim.lastRelPos === 56) {
          liftY += 0.18 + Math.sin(elapsed * 4 + pawn.tokenIndex * 1.4) * 0.12;
          spinY += elapsed * 1.4;
        }

        anim.currentScale = THREE.MathUtils.damp(
          anim.currentScale,
          isHovered ? anim.targetScale * 1.07 : anim.targetScale,
          12,
          dt
        );

        pawn.group.position.set(anim.currentX, CELL_DISC_TOP_Y, anim.currentZ);
        pawn.visualGroup.position.y = liftY;
        pawn.visualGroup.rotation.set(tiltX, spinY, tiltZ);
        pawn.visualGroup.scale.set(
          anim.currentScale * bounceScaleXZ,
          anim.currentScale * bounceScaleY,
          anim.currentScale * bounceScaleXZ
        );

        // Contact shadow softens & scales naturally as pawn lifts off the board
        const shadowFade = THREE.MathUtils.clamp(1 - liftY * 0.28, 0.28, 1);
        pawn.contactShadow.scale.setScalar(anim.currentScale * (1 + liftY * 0.2));
        (pawn.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.88 * shadowFade;
      }

      // Animate 3D Chrome Silver Die (tumble -> bounce -> settle on authoritative diceValue)
      if (diceAnim.phase === 'tumbling') {
        diceAnim.elapsed += dt;
        const lift = 1.45 + Math.sin(diceAnim.elapsed * 12) * 0.32;
        dice3D.root.position.x = THREE.MathUtils.damp(dice3D.root.position.x, diceAnim.restX, 6, dt);
        dice3D.root.position.z = THREE.MathUtils.damp(dice3D.root.position.z, diceAnim.restZ, 6, dt);
        dice3D.cubeGroup.position.y = DICE_HALF + lift;
        _deltaQuat.setFromAxisAngle(diceAnim.spinAxis, diceAnim.spinSpeed * dt);
        dice3D.cubeGroup.quaternion.premultiply(_deltaQuat);
        dice3D.shadowMesh.scale.setScalar(1 + lift * 0.22);
      } else if (diceAnim.phase === 'settling') {
        diceAnim.elapsed += dt;
        const t = Math.min(1, diceAnim.elapsed / diceAnim.duration);
        // Decaying physical bounce curve (2 crisp metallic bounces)
        const bounce = Math.abs(Math.sin(t * Math.PI * 2.5)) * Math.pow(1 - t, 1.8) * 1.55;
        dice3D.root.position.x = THREE.MathUtils.damp(dice3D.root.position.x, diceAnim.restX, 9, dt);
        dice3D.root.position.z = THREE.MathUtils.damp(dice3D.root.position.z, diceAnim.restZ, 9, dt);
        dice3D.cubeGroup.position.y = DICE_HALF + bounce;

        // Slerp smoothly into exact authoritative upper face quaternion
        const slerpFactor = Math.min(1, dt * (6 + t * 18));
        _tmpQuat.copy(dice3D.cubeGroup.quaternion).slerp(diceAnim.targetQuat, slerpFactor);
        dice3D.cubeGroup.quaternion.copy(_tmpQuat);
        dice3D.shadowMesh.scale.setScalar(1 + bounce * 0.22);

        if (t >= 1) {
          dice3D.cubeGroup.position.y = DICE_HALF;
          dice3D.cubeGroup.quaternion.copy(diceAnim.targetQuat);
          dice3D.shadowMesh.scale.setScalar(1);
          diceAnim.phase = 'idle';
        }
      } else {
        // Glide smoothly to the active player's corner resting pad
        dice3D.root.position.x = THREE.MathUtils.damp(dice3D.root.position.x, diceAnim.restX, 7, dt);
        dice3D.root.position.z = THREE.MathUtils.damp(dice3D.root.position.z, diceAnim.restZ, 7, dt);
        dice3D.cubeGroup.position.y = DICE_HALF;
        if (dice3D.readyRing.visible) {
          const p = 0.5 + 0.5 * Math.sin(elapsed * 3.8);
          dice3D.readyRing.scale.setScalar(1 + p * 0.08);
        }
      }

      // Animate preview ring & capture shockwave ring
      if (boardScene.previewRing.visible) {
        boardScene.previewRing.rotation.y = elapsed * 1.4;
        boardScene.previewRing.scale.setScalar(1 + Math.sin(elapsed * 5) * 0.06);
      }
      if (captureAnimTime >= 0) {
        captureAnimTime += dt;
        const ct = Math.min(1, captureAnimTime / 0.65);
        const capMat = boardScene.captureRing.material as THREE.MeshBasicMaterial;
        boardScene.captureRing.scale.setScalar(0.55 + ct * 2.1);
        capMat.opacity = (1 - ct) * 0.9;
        if (ct >= 1) {
          boardScene.captureRing.visible = false;
          captureAnimTime = -1;
        }
      }

      // Subtle champagne glint rotation on central 3D crown during victory
      if (winActive) {
        boardScene.crownGroup.rotation.y += dt * 0.85;
      }

      try {
        renderer.render(scene, camera);
      } catch {
        disposed = true;
        onWebGLUnavailable();
        return;
      }

      if (isSoftwareGl) {
        scheduleAfterSoftwareDraw(renderer, tick, (id) => {
          timerId = id;
        });
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      timer.dispose();
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      boardScene.dispose();
      pawnRes.dispose();
      dice3D.dispose();
      disposeObject3D(scene);
      envHandle.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
    };
  }, [reducedQuality, onWebGLUnavailable]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full rounded-[13px] sm:rounded-[18px] overflow-hidden bg-[#07080A]"
      role="application"
      aria-label="Interactive 3D metallic luxury Ludo tabletop board"
    />
  );
}
