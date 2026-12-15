import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { PLAYER_COLORS, getTokenBoardPoint } from '../../lib/ludoRules';
import { PlayerColor, TokensMap } from '../../types/ludo';
import {
  boardCoordToWorld,
  createStudioEnvironment,
  detectWebGLCapabilities,
  disposeObject3D,
  scheduleAfterSoftwareDraw,
} from './three/webglUtils';
import { CELL_DISC_TOP_Y, DICE_PAD_TOP_Y, buildLuxuryMetallicBoard } from './three/boardBuilder';
import { createPawnEntity, createSharedPawnResources } from './three/pawnBuilder';
import {
  DICE_HALF,
  createLuxuryDice3D,
  getDiceTargetQuaternion,
} from './three/diceBuilder';
import { LudoBoard2D } from './LudoBoard2D';

interface DemoPiece {
  color: PlayerColor;
  idx: number;
  pos: number;
}

const INITIAL_DEMO: DemoPiece[] = [
  { color: 'red', idx: 0, pos: 14 },
  { color: 'red', idx: 1, pos: 52 },
  { color: 'red', idx: 2, pos: -1 },
  { color: 'red', idx: 3, pos: -1 },
  { color: 'green', idx: 0, pos: 19 },
  { color: 'green', idx: 1, pos: 4 },
  { color: 'green', idx: 2, pos: -1 },
  { color: 'green', idx: 3, pos: -1 },
  { color: 'yellow', idx: 0, pos: 28 },
  { color: 'yellow', idx: 1, pos: 53 },
  { color: 'yellow', idx: 2, pos: -1 },
  { color: 'yellow', idx: 3, pos: -1 },
  { color: 'blue', idx: 0, pos: 9 },
  { color: 'blue', idx: 1, pos: 37 },
  { color: 'blue', idx: 2, pos: -1 },
  { color: 'blue', idx: 3, pos: -1 },
];

const FALLBACK_TOKENS: TokensMap = {
  red: [14, 52, -1, -1],
  green: [19, 4, -1, -1],
  yellow: [28, 53, -1, -1],
  blue: [9, 37, -1, -1],
};

/**
 * Hero 3D Luxury Metallic Tabletop Showcase: renders the actual Three.js brushed-aluminium
 * board, 16 sculpted 3D metallic pawns, and tumbling chrome silver die with graceful studio
 * camera sway and automatic 2D metallic SVG fallback when WebGL is unavailable.
 */
export function ShowcaseBoard() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const mountEl = containerRef.current;
    if (!mountEl) return;

    const caps = detectWebGLCapabilities();
    if (!caps.supported) {
      setWebglFailed(true);
      return;
    }

    const isSoftwareGl = caps.isSoftwareGl;
    const enableShadows = !isSoftwareGl;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(1, mountEl.clientWidth);
    const height = Math.max(1, mountEl.clientHeight);
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.shadowMap.enabled = enableShadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07080a);
    scene.fog = new THREE.FogExp2(0x07080a, 0.014);

    let envHandle: ReturnType<typeof createStudioEnvironment>;
    try {
      envHandle = createStudioEnvironment(renderer);
      scene.environment = envHandle.texture;
    } catch {
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
      setWebglFailed(true);
      return;
    }

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.5, 90);
    camera.position.set(5.4, 15.6, 13.8);
    camera.lookAt(0, 0.1, 0.25);

    // Studio 3-point + softbox lighting
    scene.add(new THREE.HemisphereLight(0xdce8f8, 0x1b1d21, 0.8));

    const keyLight = new THREE.DirectionalLight(0xfff5e6, 2.35);
    keyLight.position.set(11, 20, 10);
    keyLight.castShadow = enableShadows;
    if (enableShadows) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 6;
      keyLight.shadow.camera.far = 42;
      keyLight.shadow.camera.left = -10.5;
      keyLight.shadow.camera.right = 10.5;
      keyLight.shadow.camera.top = 10.5;
      keyLight.shadow.camera.bottom = -10.5;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xc7dcf5, 0.9);
    fillLight.position.set(-13, 12, -8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffe9ca, 1.05);
    rimLight.position.set(-3, 9.5, -14);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xffffff, 2.1, 12, 7);
      softbox.position.set(-4, 13, 4);
      softbox.lookAt(0, 0, 0);
      scene.add(softbox);
    }

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const board = buildLuxuryMetallicBoard(maxAniso, false, enableShadows);
    scene.add(board.group);

    const pawnRes = createSharedPawnResources(maxAniso, false);
    const demoState = INITIAL_DEMO.map((d) => ({ ...d }));
    const pawnList = demoState.map((d) => {
      const entity = createPawnEntity(d.color, d.idx, pawnRes, enableShadows, false);
      const pt = getTokenBoardPoint(d.color, d.idx, d.pos);
      const w = boardCoordToWorld(pt.x, pt.y);
      entity.group.position.set(w.x, CELL_DISC_TOP_Y, w.z);
      scene.add(entity.group);
      return {
        entity,
        fromX: w.x,
        fromZ: w.z,
        toX: w.x,
        toZ: w.z,
        hopT: 1,
      };
    });

    // Twin luxury chrome dice resting & occasionally tumbling in the showcase
    const dice = createLuxuryDice3D(false, enableShadows);
    const yardAnchor = boardCoordToWorld(3.0, 3.0);
    dice.root.position.set(yardAnchor.x, DICE_PAD_TOP_Y, yardAnchor.z);
    const targetDieQuat = new THREE.Quaternion();
    getDiceTargetQuaternion(6, 0.35, targetDieQuat);
    dice.cubeGroup.quaternion.copy(targetDieQuat);
    scene.add(dice.root);

    const activeMovers = [0, 4, 8, 12];
    let stepCounter = 0;
    let stepTimer = 0;
    let activeColor: PlayerColor = 'red';
    let diceBounceT = 1;

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(mountEl);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // Defer compilation cleanly to first draw or fallback on render failure
      }
    }

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    const timer = new THREE.Timer();

    const tick = () => {
      if (disposed) return;
      timer.update();
      const dt = Math.min(timer.getDelta(), 0.05);
      const elapsed = timer.getElapsed();

      // Gentle luxury product-turntable camera sway
      const swayAngle = Math.sin(elapsed * 0.28) * 0.38;
      const radius = 15.2;
      camera.position.x = Math.sin(swayAngle) * radius;
      camera.position.z = Math.cos(swayAngle) * radius;
      camera.position.y = 14.2 + Math.sin(elapsed * 0.45) * 0.6;
      camera.lookAt(0, 0.1, 0.2);

      // Advance one showcase pawn every 1.7s with physical hop arc
      stepTimer += dt;
      if (stepTimer >= 1.7) {
        stepTimer = 0;
        const moverIdx = activeMovers[stepCounter % activeMovers.length];
        stepCounter += 1;
        const item = demoState[moverIdx];
        const pWrap = pawnList[moverIdx];
        activeColor = item.color;

        item.pos = item.pos >= 48 ? 2 : item.pos + 2;
        const pt = getTokenBoardPoint(item.color, item.idx, item.pos);
        const w = boardCoordToWorld(pt.x, pt.y);
        pWrap.fromX = pWrap.entity.group.position.x;
        pWrap.fromZ = pWrap.entity.group.position.z;
        pWrap.toX = w.x;
        pWrap.toZ = w.z;
        pWrap.hopT = 0;

        // Trigger a subtle showcase chrome die tumble
        const face = ((stepCounter * 2) % 6) + 1;
        getDiceTargetQuaternion(face, (stepCounter % 5) * 0.45, targetDieQuat);
        diceBounceT = 0;
      }

      // Update active yard turn shimmer
      for (const color of PLAYER_COLORS) {
        const ring = board.yardTurnRings[color];
        const mat = ring.material as THREE.MeshPhysicalMaterial;
        mat.opacity = THREE.MathUtils.damp(mat.opacity, color === activeColor ? 0.72 : 0, 5, dt);
        ring.visible = mat.opacity > 0.01;
      }

      // Update hopping pawns
      for (const pWrap of pawnList) {
        if (pWrap.hopT < 1) {
          pWrap.hopT = Math.min(1, pWrap.hopT + dt * 2.2);
          const t = pWrap.hopT;
          const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
          pWrap.entity.group.position.x = THREE.MathUtils.lerp(pWrap.fromX, pWrap.toX, ease);
          pWrap.entity.group.position.z = THREE.MathUtils.lerp(pWrap.fromZ, pWrap.toZ, ease);
          pWrap.entity.visualGroup.position.y = Math.sin(t * Math.PI) * 0.75;
        } else {
          pWrap.entity.visualGroup.position.y = 0;
        }
      }

      // Update showcase chrome die bounce
      if (diceBounceT < 1) {
        diceBounceT = Math.min(1, diceBounceT + dt * 1.45);
        const bounce = Math.abs(Math.sin(diceBounceT * Math.PI * 2)) * Math.pow(1 - diceBounceT, 1.5) * 1.25;
        dice.cubeGroup.position.y = DICE_HALF + bounce;
        dice.cubeGroup.quaternion.slerp(targetDieQuat, Math.min(1, dt * 8));
      } else {
        dice.cubeGroup.position.y = DICE_HALF;
      }

      try {
        renderer.render(scene, camera);
      } catch {
        disposed = true;
        setWebglFailed(true);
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
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      board.dispose();
      pawnRes.dispose();
      dice.dispose();
      disposeObject3D(scene);
      envHandle.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full max-w-[520px] aspect-square mx-auto select-none">
      <div
        className="pointer-events-none absolute -inset-6 rounded-[36px] opacity-60 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 46% 40%, rgba(226, 228, 228, 0.16), rgba(226, 201, 154, 0.08) 45%, transparent 72%)',
        }}
        aria-hidden="true"
      />
      <div className="relative w-full h-full rounded-[24px] p-2 sm:p-2.5 bg-gradient-to-br from-[#232528] via-[#131416] to-[#0A0B0C] border border-white/[0.12] shadow-[0_32px_80px_-24px_rgba(0,0,0,0.94),inset_0_1px_0_rgba(255,255,255,0.12)]">
        {webglFailed ? (
          <LudoBoard2D
            tokens={FALLBACK_TOKENS}
            activeColors={PLAYER_COLORS}
            players={[]}
            currentTurnColor="red"
            validTokenIndices={[]}
            canInteract={false}
            diceValue={6}
            lastEvent={null}
            onSelectToken={() => {}}
          />
        ) : (
          <div
            ref={containerRef}
            className="w-full h-full rounded-[16px] overflow-hidden bg-[#07080A]"
            aria-label="Live 3D luxury metallic Ludo tabletop preview"
          />
        )}
      </div>
    </div>
  );
}
