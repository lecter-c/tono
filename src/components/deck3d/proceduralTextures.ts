import * as THREE from 'three';

let brushedCache: THREE.CanvasTexture | null = null;
let pbtCache: THREE.CanvasTexture | null = null;
let knurlCache: THREE.CanvasTexture | null = null;

export function getBrushedTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (brushedCache) return brushedCache;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y++) {
    const v = 112 + Math.floor(((Math.sin(y * 1.7) + Math.cos(y * 5.3)) * 0.5 + 0.5) * 32);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 128, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  brushedCache = tex;
  return tex;
}

export function getPbtGrainTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (pbtCache) return pbtCache;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const img = ctx.createImageData(64, 64);
  let seed = 1337;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = 115 + (seed % 26);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  pbtCache = tex;
  return tex;
}

export function getKnurlTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (knurlCache) return knurlCache;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  for (let x = 0; x < 128; x++) {
    const v = x % 4 < 2 ? 210 : 50;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, 0, 1, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  knurlCache = tex;
  return tex;
}
