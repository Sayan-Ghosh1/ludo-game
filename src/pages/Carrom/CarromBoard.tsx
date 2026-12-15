import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CarromCoin,
  CarromShotParams,
  CarromSide,
  STRIKER_THEMES,
  StrikerColor,
} from '../../types/carrom';
import {
  BASELINE_BLACK_Y,
  BASELINE_HALF_HEIGHT,
  BASELINE_MAX_X,
  BASELINE_MIN_X,
  BASELINE_WHITE_Y,
  BOARD_CENTER,
  BOARD_SIZE,
  COIN_RADIUS,
  FRAME_WIDTH,
  getBaselineY,
  MAX_DRAG_DISTANCE,
  MAX_SHOT_SPEED,
  MIN_DRAG_DISTANCE,
  MIN_SHOT_SPEED,
  PLAY_MAX,
  PLAY_MIN,
  POCKET_RADIUS,
  POCKETS,
  Point2D,
  STRIKER_RADIUS,
} from '../../lib/carrom/constants';
import {
  findValidStrikerX,
  isStrikerPositionValid,
  predictFirstImpact,
} from '../../lib/carrom/collision';
import { CarromPhysicsWorld } from '../../lib/carrom/physicsEngine';
import { useSound } from '../../contexts/SoundContext';

interface PocketDropAnim {
  id: string;
  type: CarromCoin['type'] | 'striker';
  startX: number;
  startY: number;
  pocketX: number;
  pocketY: number;
  progress: number;
}

export interface ExternalShotCommand {
  id: string;
  side: CarromSide;
  shot: CarromShotParams;
  source: 'ai' | 'remote';
}

interface CarromBoardProps {
  coins: CarromCoin[];
  turnSide: CarromSide;
  canInteract: boolean;
  rotateViewForBlack?: boolean;
  strikerColor: StrikerColor;
  remoteStrikerX?: number | null;
  externalShot?: ExternalShotCommand | null;
  onStrikerMove?: (strikerX: number) => void;
  onLocalShotLaunch?: (shot: CarromShotParams) => void;
  onShotSettled: (result: {
    finalCoins: CarromCoin[];
    strikerPocketed: boolean;
    shot: CarromShotParams;
    side: CarromSide;
    source: 'local' | 'ai' | 'remote';
  }) => void;
}

/**
 * Pre-renders the high-detail wooden tournament Carrom board markings onto an offscreen canvas.
 */
function buildStaticBoardCanvas(): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = BOARD_SIZE;
  off.height = BOARD_SIZE;
  const ctx = off.getContext('2d')!;

  // 1. Outer Rosewood / Mahogany Frame
  const frameGrad = ctx.createLinearGradient(0, 0, BOARD_SIZE, BOARD_SIZE);
  frameGrad.addColorStop(0, '#3C2217');
  frameGrad.addColorStop(0.35, '#26140D');
  frameGrad.addColorStop(0.7, '#341D13');
  frameGrad.addColorStop(1, '#1C0E09');

  ctx.fillStyle = frameGrad;
  ctx.beginPath();
  ctx.roundRect(0, 0, BOARD_SIZE, BOARD_SIZE, 28);
  ctx.fill();

  // Subtle woodgrain bevel highlight on outer frame
  ctx.strokeStyle = 'rgba(226, 201, 154, 0.24)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(2, 2, BOARD_SIZE - 4, BOARD_SIZE - 4, 26);
  ctx.stroke();

  // Inner mahogany lip bevel
  ctx.strokeStyle = '#120804';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(PLAY_MIN - 2, PLAY_MIN - 2, PLAY_MAX - PLAY_MIN + 4, PLAY_MAX - PLAY_MIN + 4, 14);
  ctx.stroke();

  // 2. Warm Birchwood / Maple Tournament Playing Surface
  const woodGrad = ctx.createRadialGradient(
    BOARD_CENTER,
    BOARD_CENTER,
    40,
    BOARD_CENTER,
    BOARD_CENTER,
    520
  );
  woodGrad.addColorStop(0, '#F5E5C6');
  woodGrad.addColorStop(0.62, '#EAD4AC');
  woodGrad.addColorStop(1, '#D8BA88');

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(PLAY_MIN, PLAY_MIN, PLAY_MAX - PLAY_MIN, PLAY_MAX - PLAY_MIN, 12);
  ctx.clip();

  ctx.fillStyle = woodGrad;
  ctx.fillRect(PLAY_MIN, PLAY_MIN, PLAY_MAX - PLAY_MIN, PLAY_MAX - PLAY_MIN);

  // Subtle organic woodgrain fibers
  ctx.strokeStyle = 'rgba(130, 88, 42, 0.045)';
  ctx.lineWidth = 1.1;
  for (let y = PLAY_MIN; y < PLAY_MAX; y += 5) {
    ctx.beginPath();
    ctx.moveTo(PLAY_MIN, y);
    for (let x = PLAY_MIN; x <= PLAY_MAX; x += 60) {
      const wave = Math.sin(x * 0.012 + y * 0.05) * 1.8;
      ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }

  // Inner cushion contact shadow
  const innerShadow = ctx.createLinearGradient(PLAY_MIN, PLAY_MIN, PLAY_MIN, PLAY_MIN + 22);
  innerShadow.addColorStop(0, 'rgba(32, 16, 8, 0.22)');
  innerShadow.addColorStop(1, 'rgba(32, 16, 8, 0)');
  ctx.fillStyle = innerShadow;
  ctx.fillRect(PLAY_MIN, PLAY_MIN, PLAY_MAX - PLAY_MIN, 22);

  // 3. Traditional Carrom Markings
  const ink = '#231710';
  const crimson = '#B8252A';

  // Center concentric rack circles
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(BOARD_CENTER, BOARD_CENTER, 82, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(BOARD_CENTER, BOARD_CENTER, 76, 0, Math.PI * 2);
  ctx.stroke();

  // Traditional 8-point Carrom Mandala Star
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const outerR = i % 2 === 0 ? 74 : 56;
    const midR = 23;
    const spread = 0.21;

    ctx.beginPath();
    ctx.moveTo(BOARD_CENTER + Math.cos(a) * outerR, BOARD_CENTER + Math.sin(a) * outerR);
    ctx.lineTo(BOARD_CENTER + Math.cos(a + spread) * midR, BOARD_CENTER + Math.sin(a + spread) * midR);
    ctx.lineTo(BOARD_CENTER, BOARD_CENTER);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? 'rgba(35, 23, 16, 0.85)' : 'rgba(184, 37, 42, 0.72)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(BOARD_CENTER + Math.cos(a) * outerR, BOARD_CENTER + Math.sin(a) * outerR);
    ctx.lineTo(BOARD_CENTER + Math.cos(a - spread) * midR, BOARD_CENTER + Math.sin(a - spread) * midR);
    ctx.lineTo(BOARD_CENTER, BOARD_CENTER);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? 'rgba(184, 37, 42, 0.22)' : 'rgba(35, 23, 16, 0.18)';
    ctx.fill();
  }

  // Queen center circle
  ctx.fillStyle = crimson;
  ctx.beginPath();
  ctx.arc(BOARD_CENTER, BOARD_CENTER, 19.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(246, 226, 184, 0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(BOARD_CENTER, BOARD_CENTER, 14.5, 0, Math.PI * 2);
  ctx.stroke();

  // 4. Four Baselines (Top, Bottom, Left, Right)
  const drawBaseline = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    horizontal: boolean
  ) => {
    const h = BASELINE_HALF_HEIGHT;
    ctx.strokeStyle = ink;

    if (horizontal) {
      // Thick outer line + thin inner line
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - h);
      ctx.lineTo(x2, y2 - h);
      ctx.stroke();

      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x1, y1 + h);
      ctx.lineTo(x2, y2 + h);
      ctx.stroke();
    } else {
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x1 - h, y1);
      ctx.lineTo(x2 - h, y2);
      ctx.stroke();

      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(x1 + h, y1);
      ctx.lineTo(x2 + h, y2);
      ctx.stroke();
    }

    // End circles (crimson with dark rim)
    for (const [cx, cy] of [
      [x1, y1],
      [x2, y2],
    ]) {
      ctx.fillStyle = crimson;
      ctx.beginPath();
      ctx.arc(cx, cy, h, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(245, 229, 198, 0.75)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, h - 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  };

  drawBaseline(BASELINE_MIN_X, BASELINE_WHITE_Y, BASELINE_MAX_X, BASELINE_WHITE_Y, true);
  drawBaseline(BASELINE_MIN_X, BASELINE_BLACK_Y, BASELINE_MAX_X, BASELINE_BLACK_Y, true);
  drawBaseline(BASELINE_BLACK_Y, BASELINE_MIN_X, BASELINE_BLACK_Y, BASELINE_MAX_X, false);
  drawBaseline(BASELINE_WHITE_Y, BASELINE_MIN_X, BASELINE_WHITE_Y, BASELINE_MAX_X, false);

  // 5. Four Diagonal Corner Arrows + Decorative Arcs
  for (const pocket of POCKETS) {
    const dirX = pocket.x < BOARD_CENTER ? -1 : 1;
    const dirY = pocket.y < BOARD_CENTER ? -1 : 1;
    const startX = BOARD_CENTER + dirX * 114;
    const startY = BOARD_CENTER + dirY * 114;
    const endX = pocket.x - dirX * 42;
    const endY = pocket.y - dirY * 42;

    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Arrowhead pointing toward pocket
    const angle = Math.atan2(endY - startY, endX - startX);
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    ctx.lineTo(endX - Math.cos(angle - 0.45) * 12, endY - Math.sin(angle - 0.45) * 12);
    ctx.moveTo(endX, endY);
    ctx.lineTo(endX - Math.cos(angle + 0.45) * 12, endY - Math.sin(angle + 0.45) * 12);
    ctx.stroke();

    // Decorative crescent arc near inner end of diagonal
    const arcX = startX + dirX * 26;
    const arcY = startY + dirY * 26;
    ctx.beginPath();
    ctx.arc(arcX, arcY, 22, angle + 0.8, angle + Math.PI * 2 - 0.8);
    ctx.stroke();
  }

  // 6. Corner Pockets (recessed dark wells with subtle net crosshatch)
  for (const p of POCKETS) {
    // Pocket bezel shadow
    const wellGrad = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, POCKET_RADIUS + 4);
    wellGrad.addColorStop(0, '#070504');
    wellGrad.addColorStop(0.75, '#120D0A');
    wellGrad.addColorStop(1, '#2D1B12');

    ctx.fillStyle = wellGrad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_RADIUS, 0, Math.PI * 2);
    ctx.fill();

    // Subtle woven pocket net pattern
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_RADIUS - 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(226, 201, 154, 0.11)';
    ctx.lineWidth = 0.8;
    for (let k = -POCKET_RADIUS; k <= POCKET_RADIUS; k += 7) {
      ctx.beginPath();
      ctx.moveTo(p.x + k, p.y - POCKET_RADIUS);
      ctx.lineTo(p.x + k + 12, p.y + POCKET_RADIUS);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x - POCKET_RADIUS, p.y + k);
      ctx.lineTo(p.x + POCKET_RADIUS, p.y + k - 12);
      ctx.stroke();
    }
    ctx.restore();

    // Rim bevel highlight
    ctx.strokeStyle = 'rgba(226, 201, 154, 0.32)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();

  // Subtle brass corner accent pins on outer frame
  const pinOffset = FRAME_WIDTH * 0.45;
  for (const [px, py] of [
    [pinOffset, pinOffset],
    [BOARD_SIZE - pinOffset, pinOffset],
    [pinOffset, BOARD_SIZE - pinOffset],
    [BOARD_SIZE - pinOffset, BOARD_SIZE - pinOffset],
  ]) {
    ctx.fillStyle = 'rgba(226, 201, 154, 0.35)';
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  return off;
}

function drawCoin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  type: CarromCoin['type'],
  scale = 1,
  alpha = 1
): void {
  const r = COIN_RADIUS * scale;
  if (r <= 1) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Drop shadow
  ctx.fillStyle = 'rgba(18, 10, 5, 0.34)';
  ctx.beginPath();
  ctx.arc(x + 2.2 * scale, y + 3.2 * scale, r, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.12, x, y, r);

  if (type === 'white') {
    grad.addColorStop(0, '#FFFDF7');
    grad.addColorStop(0.7, '#EAE0C8');
    grad.addColorStop(1, '#C5B38D');
  } else if (type === 'black') {
    grad.addColorStop(0, '#44444C');
    grad.addColorStop(0.65, '#1B1B20');
    grad.addColorStop(1, '#09090B');
  } else {
    grad.addColorStop(0, '#F43F5E');
    grad.addColorStop(0.65, '#BE123C');
    grad.addColorStop(1, '#780A25');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Outer rim stroke
  ctx.strokeStyle =
    type === 'white'
      ? 'rgba(120, 96, 62, 0.6)'
      : type === 'black'
        ? 'rgba(255, 255, 255, 0.16)'
        : 'rgba(255, 224, 180, 0.45)';
  ctx.lineWidth = 1.2 * scale;
  ctx.stroke();

  // Turned-wood concentric lathe grooves
  ctx.strokeStyle =
    type === 'white'
      ? 'rgba(145, 118, 82, 0.38)'
      : type === 'black'
        ? 'rgba(255, 255, 255, 0.18)'
        : 'rgba(246, 226, 184, 0.65)';
  ctx.lineWidth = 1.05 * scale;

  ctx.beginPath();
  ctx.arc(x, y, r * 0.68, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, r * 0.36, 0, Math.PI * 2);
  ctx.stroke();

  // Queen royal gold center emblem
  if (type === 'queen') {
    ctx.fillStyle = '#F6E2B8';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawStriker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  themeKey: StrikerColor,
  isValidPosition: boolean,
  isInteractiveHighlight: boolean,
  scale = 1,
  alpha = 1
): void {
  const r = STRIKER_RADIUS * scale;
  if (r <= 1) return;
  const theme = STRIKER_THEMES[themeKey] ?? STRIKER_THEMES.ivory;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Interactive ready halo
  if (isInteractiveHighlight) {
    ctx.strokeStyle = isValidPosition
      ? 'rgba(226, 201, 154, 0.55)'
      : 'rgba(239, 68, 68, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r + 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Drop shadow
  ctx.fillStyle = 'rgba(15, 8, 4, 0.38)';
  ctx.beginPath();
  ctx.arc(x + 2.5 * scale, y + 4 * scale, r, 0, Math.PI * 2);
  ctx.fill();

  // Striker body
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  grad.addColorStop(0, theme.bodyStart);
  grad.addColorStop(1, theme.bodyEnd);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = isValidPosition ? theme.rim : '#EF4444';
  ctx.lineWidth = 2 * scale;
  ctx.stroke();

  // Ornate striker rings
  ctx.strokeStyle = theme.ring;
  ctx.lineWidth = 1.4 * scale;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
  ctx.stroke();

  // Center jewel dot
  ctx.fillStyle = theme.center;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function CarromBoard({
  coins,
  turnSide,
  canInteract,
  rotateViewForBlack = false,
  strikerColor,
  remoteStrikerX,
  externalShot,
  onStrikerMove,
  onLocalShotLaunch,
  onShotSettled,
}: CarromBoardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const staticBoardRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<CarromPhysicsWorld>(new CarromPhysicsWorld(coins, turnSide));
  const dropAnimsRef = useRef<PocketDropAnim[]>([]);
  const activeShotMetaRef = useRef<{
    shot: CarromShotParams;
    side: CarromSide;
    source: 'local' | 'ai' | 'remote';
  } | null>(null);
  const lastExternalShotIdRef = useRef<string | null>(null);

  const [strikerX, setStrikerX] = useState<number>(() =>
    findValidStrikerX(BOARD_CENTER, turnSide, coins)
  );
  const [aimState, setAimState] = useState<{
    active: boolean;
    pullX: number;
    pullY: number;
    powerPct: number;
  }>({ active: false, pullX: 0, pullY: 0, powerPct: 0 });

  const [aiTelegraph, setAiTelegraph] = useState<{
    dirX: number;
    dirY: number;
    powerPct: number;
  } | null>(null);

  const [isSimulatingUI, setIsSimulatingUI] = useState(false);

  const strikerXRef = useRef(strikerX);
  strikerXRef.current = strikerX;
  const aimRef = useRef(aimState);
  aimRef.current = aimState;
  const aiTelegraphRef = useRef(aiTelegraph);
  aiTelegraphRef.current = aiTelegraph;
  const canInteractRef = useRef(canInteract);
  canInteractRef.current = canInteract;
  const turnSideRef = useRef(turnSide);
  turnSideRef.current = turnSide;
  const rotateRef = useRef(rotateViewForBlack);
  rotateRef.current = rotateViewForBlack;
  const strikerColorRef = useRef(strikerColor);
  strikerColorRef.current = strikerColor;
  const onShotSettledRef = useRef(onShotSettled);
  onShotSettledRef.current = onShotSettled;
  const { playSound } = useSound();
  const playSoundRef = useRef(playSound);
  playSoundRef.current = playSound;

  // Sync authoritative coins into physics world whenever not actively simulating
  useEffect(() => {
    const world = worldRef.current;
    if (world.isSimulating) return;
    world.loadCoins(coins);
    const validX = findValidStrikerX(BOARD_CENTER, turnSide, coins);
    world.positionStriker(validX, turnSide);
    setStrikerX(validX);
    setAimState({ active: false, pullX: 0, pullY: 0, powerPct: 0 });
  }, [coins, turnSide]);

  // Apply remote opponent's live striker slide (smoothly, without DB spam)
  useEffect(() => {
    if (remoteStrikerX == null || worldRef.current.isSimulating || canInteract) return;
    const clamped = Math.max(BASELINE_MIN_X, Math.min(BASELINE_MAX_X, remoteStrikerX));
    worldRef.current.positionStriker(clamped, turnSide);
    setStrikerX(clamped);
  }, [remoteStrikerX, turnSide, canInteract]);

  // Launch external AI or Remote Multiplayer shot through the exact same physics engine
  useEffect(() => {
    if (!externalShot || externalShot.id === lastExternalShotIdRef.current) return;
    lastExternalShotIdRef.current = externalShot.id;

    const world = worldRef.current;
    const { side, shot, source } = externalShot;

    // Reset to latest coins before launching to guarantee deterministic trajectory
    world.loadCoins(coins);
    world.positionStriker(shot.strikerX, side);
    setStrikerX(shot.strikerX);

    const speed = Math.hypot(shot.vx, shot.vy) || 1;
    const dirX = shot.vx / speed;
    const dirY = shot.vy / speed;
    const powerPct = Math.round(
      Math.max(0, Math.min(100, ((speed - MIN_SHOT_SPEED) / (MAX_SHOT_SPEED - MIN_SHOT_SPEED)) * 100))
    );

    const executeLaunch = () => {
      setAiTelegraph(null);
      activeShotMetaRef.current = { shot, side, source };
      world.launchShot(side, shot);
      setIsSimulatingUI(true);
      playSoundRef.current('carromStrike', Math.max(0.3, speed / MAX_SHOT_SPEED));
    };

    if (source === 'ai') {
      // Brief natural aiming telegraph so player sees where the Computer AI is aiming
      setAiTelegraph({ dirX, dirY, powerPct });
      const timer = window.setTimeout(executeLaunch, 520);
      return () => window.clearTimeout(timer);
    } else {
      executeLaunch();
    }
  }, [externalShot, coins]);

  // Helper: convert client pointer event to logical 800x800 board coordinates
  const pointerToBoard = useCallback((clientX: number, clientY: number): Point2D | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    let bx = ((clientX - rect.left) / rect.width) * BOARD_SIZE;
    let by = ((clientY - rect.top) / rect.height) * BOARD_SIZE;
    if (rotateRef.current) {
      bx = BOARD_SIZE - bx;
      by = BOARD_SIZE - by;
    }
    return { x: bx, y: by };
  }, []);

  const handleStrikerSlide = useCallback(
    (nextX: number) => {
      if (!canInteractRef.current || worldRef.current.isSimulating) return;
      const clamped = Math.max(BASELINE_MIN_X, Math.min(BASELINE_MAX_X, nextX));
      worldRef.current.positionStriker(clamped, turnSideRef.current);
      setStrikerX(clamped);
      onStrikerMove?.(clamped);
    },
    [onStrikerMove]
  );

  // Pointer drag state: either aiming (slingshot pull) or sliding striker horizontally
  const dragModeRef = useRef<'none' | 'aim' | 'slide'>('none');

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canInteract || worldRef.current.isSimulating) return;
    const pt = pointerToBoard(e.clientX, e.clientY);
    if (!pt) return;

    const sy = getBaselineY(turnSide);
    const sx = strikerXRef.current;
    const distToStriker = Math.hypot(pt.x - sx, pt.y - sy);

    e.currentTarget.setPointerCapture(e.pointerId);

    if (distToStriker <= STRIKER_RADIUS * 2.2) {
      dragModeRef.current = 'aim';
      setAimState({ active: true, pullX: pt.x, pullY: pt.y, powerPct: 0 });
    } else if (
      Math.abs(pt.y - sy) <= 44 &&
      pt.x >= BASELINE_MIN_X - 24 &&
      pt.x <= BASELINE_MAX_X + 24
    ) {
      // Tapping along the baseline glides the striker there
      dragModeRef.current = 'slide';
      handleStrikerSlide(pt.x);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragModeRef.current === 'none') return;
    const pt = pointerToBoard(e.clientX, e.clientY);
    if (!pt) return;

    if (dragModeRef.current === 'slide') {
      handleStrikerSlide(pt.x);
      return;
    }

    if (dragModeRef.current === 'aim') {
      const sx = strikerXRef.current;
      const sy = getBaselineY(turnSideRef.current);
      const dx = sx - pt.x;
      const dy = sy - pt.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(MAX_DRAG_DISTANCE, dist);
      const powerPct =
        clamped < MIN_DRAG_DISTANCE
          ? 0
          : Math.round(((clamped - MIN_DRAG_DISTANCE) / (MAX_DRAG_DISTANCE - MIN_DRAG_DISTANCE)) * 100);
      setAimState({ active: true, pullX: pt.x, pullY: pt.y, powerPct });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragModeRef.current === 'none') return;
    const mode = dragModeRef.current;
    dragModeRef.current = 'none';

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (mode !== 'aim') return;

    const currentAim = aimRef.current;
    setAimState({ active: false, pullX: 0, pullY: 0, powerPct: 0 });

    const sx = strikerXRef.current;
    const sy = getBaselineY(turnSideRef.current);
    const world = worldRef.current;

    // Ensure striker is not overlapping any coin on the baseline
    if (!isStrikerPositionValid(sx, turnSideRef.current, world.getCoinsSnapshot())) {
      playSoundRef.current('carromFoul');
      return;
    }

    const dx = sx - currentAim.pullX;
    const dy = sy - currentAim.pullY;
    const dist = Math.hypot(dx, dy);
    if (dist < MIN_DRAG_DISTANCE) return; // Cancelled shot

    const clampedDist = Math.min(MAX_DRAG_DISTANCE, dist);
    const powerRatio = (clampedDist - MIN_DRAG_DISTANCE) / (MAX_DRAG_DISTANCE - MIN_DRAG_DISTANCE);
    const speed = MIN_SHOT_SPEED + Math.pow(powerRatio, 1.12) * (MAX_SHOT_SPEED - MIN_SHOT_SPEED);
    const nx = dx / dist;
    const ny = dy / dist;

    const shot: CarromShotParams = {
      strikerX: Number(sx.toFixed(2)),
      vx: Number((nx * speed).toFixed(2)),
      vy: Number((ny * speed).toFixed(2)),
    };

    activeShotMetaRef.current = { shot, side: turnSideRef.current, source: 'local' };
    onLocalShotLaunch?.(shot);
    world.launchShot(turnSideRef.current, shot);
    setIsSimulatingUI(true);
    playSoundRef.current('carromStrike', Math.max(0.28, powerRatio));
  };

  // Main 60fps Canvas Render & Fixed-Timestep Physics Loop
  useEffect(() => {
    if (!staticBoardRef.current) {
      staticBoardRef.current = buildStaticBoardCanvas();
    }

    let rafId = 0;
    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      rafId = requestAnimationFrame(renderFrame);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const world = worldRef.current;

      // 1. Advance deterministic physics if shot is in motion
      if (world.isSimulating) {
        const settled = world.step(dt, {
          onCoinCollision: (impact) => {
            playSoundRef.current('carromClack', Math.min(1, impact / 900));
          },
          onWallCollision: (impact) => {
            playSoundRef.current('carromWall', Math.min(1, impact / 850));
          },
          onCoinPocketed: (coin, pocket) => {
            dropAnimsRef.current.push({
              id: `${coin.id}-${now}`,
              type: coin.type,
              startX: coin.x,
              startY: coin.y,
              pocketX: pocket.x,
              pocketY: pocket.y,
              progress: 0,
            });
            playSoundRef.current(coin.type === 'queen' ? 'carromQueen' : 'carromPocket');
          },
          onStrikerPocketed: (pocket) => {
            dropAnimsRef.current.push({
              id: `striker-${now}`,
              type: 'striker',
              startX: world.striker.x,
              startY: world.striker.y,
              pocketX: pocket.x,
              pocketY: pocket.y,
              progress: 0,
            });
            playSoundRef.current('carromFoul');
          },
        });

        if (settled) {
          setIsSimulatingUI(false);
          const meta = activeShotMetaRef.current;
          activeShotMetaRef.current = null;
          if (meta) {
            onShotSettledRef.current({
              finalCoins: world.getCoinsSnapshot(),
              strikerPocketed: world.strikerPocketedThisShot,
              shot: meta.shot,
              side: meta.side,
              source: meta.source,
            });
          }
        }
      }

      // 2. Advance pocket drop animations
      if (dropAnimsRef.current.length > 0) {
        dropAnimsRef.current = dropAnimsRef.current
          .map((a) => ({ ...a, progress: a.progress + dt * 4.4 }))
          .filter((a) => a.progress < 1);
      }

      // 3. Draw onto high-DPI canvas
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetPx = Math.round(BOARD_SIZE * dpr);
      if (canvas.width !== targetPx || canvas.height !== targetPx) {
        canvas.width = targetPx;
        canvas.height = targetPx;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, BOARD_SIZE, BOARD_SIZE);

      if (rotateRef.current) {
        ctx.translate(BOARD_CENTER, BOARD_CENTER);
        ctx.rotate(Math.PI);
        ctx.translate(-BOARD_CENTER, -BOARD_CENTER);
      }

      // Static wooden board
      if (staticBoardRef.current) {
        ctx.drawImage(staticBoardRef.current, 0, 0);
      }

      // Subtle highlight on active baseline when aiming
      if (!world.isSimulating && canInteractRef.current) {
        const by = getBaselineY(turnSideRef.current);
        ctx.save();
        ctx.strokeStyle = 'rgba(226, 201, 154, 0.42)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(
          BASELINE_MIN_X - 18,
          by - BASELINE_HALF_HEIGHT - 4,
          BASELINE_MAX_X - BASELINE_MIN_X + 36,
          BASELINE_HALF_HEIGHT * 2 + 8,
          20
        );
        ctx.stroke();
        ctx.restore();
      }

      // Pocket drop animations
      for (const anim of dropAnimsRef.current) {
        const t = anim.progress;
        const ease = 1 - Math.pow(1 - t, 3);
        const cx = anim.startX + (anim.pocketX - anim.startX) * ease;
        const cy = anim.startY + (anim.pocketY - anim.startY) * ease;
        const scale = Math.max(0.2, 1 - ease * 0.72);
        const alpha = Math.max(0, 1 - ease * 0.95);
        if (anim.type === 'striker') {
          drawStriker(ctx, cx, cy, strikerColorRef.current, true, false, scale, alpha);
        } else {
          drawCoin(ctx, cx, cy, anim.type, scale, alpha);
        }
      }

      // Active coins
      const currentCoins = world.coins;
      for (let i = 0; i < currentCoins.length; i++) {
        const c = currentCoins[i];
        if (c.pocketed) continue;
        drawCoin(ctx, c.x, c.y, c.type);
      }

      // Aiming guideline (Human drag OR AI telegraph)
      const aim = aimRef.current;
      const aiTel = aiTelegraphRef.current;
      const striker = world.striker;
      const coinsSnap = world.getCoinsSnapshot();
      const validPos =
        world.isSimulating || isStrikerPositionValid(striker.x, turnSideRef.current, coinsSnap);

      if (!world.isSimulating && aim.active && validPos) {
        const dx = striker.x - aim.pullX;
        const dy = striker.y - aim.pullY;
        const dist = Math.hypot(dx, dy);

        if (dist >= MIN_DRAG_DISTANCE) {
          const clamped = Math.min(MAX_DRAG_DISTANCE, dist);
          const ratio = (clamped - MIN_DRAG_DISTANCE) / (MAX_DRAG_DISTANCE - MIN_DRAG_DISTANCE);
          const nx = dx / dist;
          const ny = dy / dist;

          // Power color transitions subtly from champagne -> amber -> crimson
          const powerColor =
            ratio < 0.55 ? '#E2C99A' : ratio < 0.82 ? '#F59E0B' : '#EF4444';

          // Power ring around striker
          ctx.save();
          ctx.strokeStyle = 'rgba(20, 12, 8, 0.22)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(striker.x, striker.y, STRIKER_RADIUS + 14 + ratio * 18, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = powerColor;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(
            striker.x,
            striker.y,
            STRIKER_RADIUS + 14 + ratio * 18,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * ratio
          );
          ctx.stroke();

          // Slingshot pull-back handle line
          const pullEndX = striker.x - nx * clamped;
          const pullEndY = striker.y - ny * clamped;
          ctx.strokeStyle = 'rgba(35, 23, 16, 0.45)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(striker.x, striker.y);
          ctx.lineTo(pullEndX, pullEndY);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = powerColor;
          ctx.beginPath();
          ctx.arc(pullEndX, pullEndY, 6, 0, Math.PI * 2);
          ctx.fill();

          // Forward raycast aiming trajectory + ghost ball preview
          const ray = predictFirstImpact(
            { x: striker.x, y: striker.y },
            nx,
            ny,
            coinsSnap,
            420 + ratio * 240
          );

          ctx.strokeStyle = 'rgba(35, 23, 16, 0.72)';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([7, 7]);
          ctx.beginPath();
          ctx.moveTo(striker.x, striker.y);
          ctx.lineTo(ray.strikerHitPos.x, ray.strikerHitPos.y);
          ctx.stroke();
          ctx.setLineDash([]);

          // Ghost ball impact outline
          ctx.strokeStyle = powerColor;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(ray.strikerHitPos.x, ray.strikerHitPos.y, STRIKER_RADIUS * 0.92, 0, Math.PI * 2);
          ctx.stroke();

          // Target coin deflection hint line
          if (ray.hitType === 'coin' && ray.hitCoin && ray.coinDeflectDir) {
            const defLen = 95;
            ctx.strokeStyle = 'rgba(184, 37, 42, 0.8)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(ray.hitCoin.x, ray.hitCoin.y);
            ctx.lineTo(
              ray.hitCoin.x + ray.coinDeflectDir.x * defLen,
              ray.hitCoin.y + ray.coinDeflectDir.y * defLen
            );
            ctx.stroke();
          }

          ctx.restore();
        }
      } else if (!world.isSimulating && aiTel) {
        // Subtle AI aim telegraph
        const ray = predictFirstImpact(
          { x: striker.x, y: striker.y },
          aiTel.dirX,
          aiTel.dirY,
          coinsSnap,
          360
        );
        ctx.save();
        ctx.strokeStyle = 'rgba(184, 37, 42, 0.52)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(striker.x, striker.y);
        ctx.lineTo(ray.strikerHitPos.x, ray.strikerHitPos.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Draw Striker
      if (!striker.pocketed) {
        drawStriker(
          ctx,
          striker.x,
          striker.y,
          strikerColorRef.current,
          validPos,
          !world.isSimulating && canInteractRef.current
        );
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Slider value maps naturally left-to-right even when board is flipped for Black player
  const sliderValue = rotateViewForBlack
    ? BASELINE_MIN_X + BASELINE_MAX_X - strikerX
    : strikerX;

  const isCurrentPosValid =
    isSimulatingUI || isStrikerPositionValid(strikerX, turnSide, coins);

  return (
    <div className="w-full max-w-[600px] mx-auto select-none space-y-3.5">
      {/* Main Interactive Carrom Canvas */}
      <div className="relative w-full aspect-square rounded-[24px] overflow-hidden shadow-[0_28px_70px_-24px_rgba(0,0,0,0.9)] ring-1 ring-white/[0.12]">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-full h-full block touch-none ${
            canInteract && !isSimulatingUI ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
          }`}
        />

        {/* Subtle Power Indicator Overlay when dragging */}
        {aimState.active && aimState.powerPct > 0 && (
          <div className="pointer-events-none absolute top-3.5 right-3.5 px-3 py-1.5 rounded-xl bg-black/75 backdrop-blur-md border border-white/[0.14] flex items-center gap-2">
            <span className="font-ui text-[11px] font-medium text-[#A1A1AA]">Power</span>
            <span className="font-mono text-xs font-semibold tabular-nums text-[#E2C99A]">
              {aimState.powerPct}%
            </span>
          </div>
        )}

        {/* Overlap warning if striker rests over a coin */}
        {!isCurrentPosValid && canInteract && !isSimulatingUI && (
          <div className="pointer-events-none absolute bottom-3.5 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-xl bg-red-950/90 border border-red-400/40 text-red-200 font-ui text-xs font-medium whitespace-nowrap">
            Slide striker clear of coins on the baseline
          </div>
        )}
      </div>

      {/* Precision Baseline Striker Slider */}
      <div className="rounded-2xl bg-[#111111] border border-white/[0.08] px-4 py-3.5 space-y-2">
        <div className="flex items-center justify-between text-xs font-ui">
          <span className="font-medium text-[#A1A1AA]">
            {canInteract && !isSimulatingUI
              ? 'Slide striker, then pull back from striker to shoot'
              : isSimulatingUI
                ? 'Coins in motion...'
                : 'Waiting for opponent shot...'}
          </span>
          <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
            {aimState.active && aimState.powerPct > 0 ? `${aimState.powerPct}% Power` : 'Baseline'}
          </span>
        </div>

        <input
          type="range"
          min={BASELINE_MIN_X}
          max={BASELINE_MAX_X}
          step={1}
          value={sliderValue}
          disabled={!canInteract || isSimulatingUI}
          onChange={(e) => {
            const raw = Number(e.target.value);
            const mapped = rotateViewForBlack ? BASELINE_MIN_X + BASELINE_MAX_X - raw : raw;
            handleStrikerSlide(mapped);
          }}
          aria-label="Position striker along baseline"
          className="w-full h-2 rounded-lg appearance-none bg-[#232327] accent-[#E2C99A] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        />
      </div>
    </div>
  );
}
