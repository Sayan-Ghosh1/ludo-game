import * as THREE from 'three';

export interface BrushedAluminiumMaps {
  albedoMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Deterministic PRNG so procedural brushed-metal grain stays consistent without flicker.
 */
function createSeededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Procedurally generates a physically realistic brushed-aluminium PBR texture set
 * (albedo + roughness + bump) with fine directional grain, soft diagonal satin sheen,
 * and micro surface imperfections. Zero external image dependencies.
 */
export function createBrushedAluminiumMaps(maxAnisotropy: number): BrushedAluminiumMaps {
  const size = 512;
  const rand = createSeededRandom(4207);

  // 1. Albedo Map (sRGB)
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const baseGrad = aCtx.createLinearGradient(0, 0, size, size);
  baseGrad.addColorStop(0, '#C1C6C7');
  baseGrad.addColorStop(0.28, '#B3B8B9');
  baseGrad.addColorStop(0.55, '#AEB3B4');
  baseGrad.addColorStop(0.82, '#B9BEBF');
  baseGrad.addColorStop(1, '#989EA0');
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, 0, size, size);

  // Fine horizontal brushed aluminium streaks
  for (let y = 0; y < size; y++) {
    const tone = Math.floor(172 + (rand() - 0.5) * 34);
    const alpha = 0.08 + rand() * 0.14;
    aCtx.fillStyle = `rgba(${tone}, ${tone + 2}, ${tone + 4}, ${alpha.toFixed(3)})`;
    aCtx.fillRect(0, y, size, 1);
  }

  // Subtle anisotropic brushed micro-scratches
  for (let i = 0; i < 900; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 35 + rand() * 190;
    const bright = rand() > 0.48;
    aCtx.fillStyle = bright
      ? `rgba(255,255,255,${(0.03 + rand() * 0.07).toFixed(3)})`
      : `rgba(70,76,80,${(0.025 + rand() * 0.055).toFixed(3)})`;
    aCtx.fillRect(x, y, len, 1);
  }

  // Soft diagonal satin light-roll reflection band
  const sheenGrad = aCtx.createLinearGradient(0, 0, size, size * 0.75);
  sheenGrad.addColorStop(0, 'rgba(255,255,255,0.12)');
  sheenGrad.addColorStop(0.35, 'rgba(255,255,255,0.0)');
  sheenGrad.addColorStop(0.58, 'rgba(255,255,255,0.1)');
  sheenGrad.addColorStop(1, 'rgba(30,34,36,0.08)');
  aCtx.fillStyle = sheenGrad;
  aCtx.fillRect(0, 0, size, size);

  // 2. Roughness Map (linear)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#4A4A4A'; // ~0.29 baseline satin roughness
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const v = Math.floor(62 + (rand() - 0.5) * 32);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(0, y, size, 1);
  }
  for (let i = 0; i < 600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 30 + rand() * 160;
    const v = rand() > 0.5 ? 92 : 44;
    rCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    rCtx.fillRect(x, y, len, 1);
  }

  // 3. Bump Map (linear)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    const v = Math.floor(128 + (rand() - 0.5) * 44);
    bCtx.fillStyle = `rgb(${v},${v},${v})`;
    bCtx.fillRect(0, y, size, 1);
  }

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.RepeatWrapping;
  albedoMap.repeat.set(0.11, 0.11);
  albedoMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(0.11, 0.11);
  roughnessMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(0.11, 0.11);
  bumpMap.anisotropy = maxAnisotropy;

  return {
    albedoMap,
    roughnessMap,
    bumpMap,
    dispose: () => {
      albedoMap.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Generates a soft radial contact shadow texture for grounding the board slab and pawns.
 */
export function createContactShadowTexture(innerOpacity = 0.58): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, size * 0.06, half, half, half);
  grad.addColorStop(0, `rgba(4, 6, 8, ${innerOpacity})`);
  grad.addColorStop(0.45, `rgba(4, 6, 8, ${(innerOpacity * 0.55).toFixed(3)})`);
  grad.addColorStop(0.78, `rgba(4, 6, 8, ${(innerOpacity * 0.16).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(4, 6, 8, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a soft rounded-square tabletop shadow texture beneath the thick aluminium slab.
 */
export function createBoardShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 46;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';

  const pad = 64;
  const w = size - pad * 2;
  const r = 34;
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.lineTo(pad + w - r, pad);
  ctx.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
  ctx.lineTo(pad + w, pad + w - r);
  ctx.quadraticCurveTo(pad + w, pad + w, pad + w - r, pad + w);
  ctx.lineTo(pad + r, pad + w);
  ctx.quadraticCurveTo(pad, pad + w, pad, pad + w - r);
  ctx.lineTo(pad, pad + r);
  ctx.quadraticCurveTo(pad, pad, pad + r, pad);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an engraved metallic star icon decal texture for the 4 safe star cells.
 */
export function createStarEmblemTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Subtle etched circular inner groove
  ctx.beginPath();
  ctx.arc(cx, cy, 98, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(226, 228, 228, 0.56)';
  ctx.lineWidth = 5;
  ctx.stroke();

  // 5-point machined star (high-contrast silver-pearl on #777D80 special cells)
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 74 : 32;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#E2E4E4';
  ctx.fill();
  ctx.strokeStyle = 'rgba(22, 26, 30, 0.58)';
  ctx.lineWidth = 4;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a crisp directional arrow inlay decal texture pointing along +X (rotate mesh on Y).
 */
export function createArrowEmblemTexture(
  strokeColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(64, 128);
  ctx.lineTo(184, 128);
  ctx.moveTo(140, 82);
  ctx.lineTo(188, 128);
  ctx.lineTo(140, 174);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a refined engraved metallic numeral texture (1-4) for optional pawn top/base identification.
 */
export function createNumeralBadgeTexture(
  numeral: number,
  bgColor: string,
  textColor: string,
  ringColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(half, half, 54, 0, Math.PI * 2);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = ringColor;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = '700 66px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(numeral), half, half + 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
