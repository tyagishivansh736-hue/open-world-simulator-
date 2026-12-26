import * as THREE from 'three';

export interface WorldTextureSet {
  roadHorizontal: THREE.CanvasTexture;
  roadVertical: THREE.CanvasTexture;
  skylineFacade: THREE.CanvasTexture;
  skylineEmissive: THREE.CanvasTexture;
  warmFacade: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  runway: THREE.CanvasTexture;
  railTrack: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createWorldTextures(maxAnisotropy: number): WorldTextureSet {
  // 1. Road Asphalt (Horizontal - lanes along X)
  const [rCanv, rCtx] = makeCanvas(512, 512);
  rCtx.fillStyle = '#24272d';
  rCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3200; i++) {
    const shade = 30 + Math.floor(Math.random() * 18);
    rCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    rCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  // Curb lines
  rCtx.fillStyle = '#cbd5e1';
  rCtx.fillRect(0, 18, 512, 8);
  rCtx.fillRect(0, 486, 512, 8);
  // Dashed yellow centerline
  rCtx.fillStyle = '#f59e0b';
  for (let x = 12; x < 512; x += 64) {
    rCtx.fillRect(x, 251, 36, 10);
  }
  const roadHorizontal = finalizeTexture(rCanv, maxAnisotropy, 1, 1, true);

  // Vertical road (rotated 90 deg)
  const roadVertical = roadHorizontal.clone();
  roadVertical.center.set(0.5, 0.5);
  roadVertical.rotation = Math.PI / 2;
  roadVertical.needsUpdate = true;

  // 2. Modern Glass Skyscraper Facade + Emissive Map
  const [sCanv, sCtx] = makeCanvas(256, 512);
  const [seCanv, seCtx] = makeCanvas(256, 512);
  sCtx.fillStyle = '#1e293b';
  sCtx.fillRect(0, 0, 256, 512);
  seCtx.fillStyle = '#000000';
  seCtx.fillRect(0, 0, 256, 512);

  for (let y = 12; y < 500; y += 24) {
    for (let x = 10; x < 246; x += 28) {
      const lit = Math.random() > 0.38;
      sCtx.fillStyle = lit ? '#64748b' : '#334155';
      sCtx.fillRect(x, y, 20, 16);
      if (lit) {
        seCtx.fillStyle = Math.random() > 0.25 ? '#fef3c7' : '#bae6fd';
        seCtx.fillRect(x + 2, y + 2, 16, 12);
      }
    }
  }
  const skylineFacade = finalizeTexture(sCanv, maxAnisotropy, 1, 1, true);
  const skylineEmissive = finalizeTexture(seCanv, maxAnisotropy, 1, 1, true);

  // 3. Warm Residential / Commercial Facade
  const [wCanv, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#d6cfc4';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 18; y < 240; y += 44) {
    for (let x = 18; x < 238; x += 48) {
      wCtx.fillStyle = '#334155';
      wCtx.fillRect(x, y, 30, 26);
      wCtx.fillStyle = '#94a3b8';
      wCtx.fillRect(x + 3, y + 3, 24, 20);
    }
  }
  const warmFacade = finalizeTexture(wCanv, maxAnisotropy, 1, 1, true);

  // 4. Grass / Park Terrain
  const [gCanv, gCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = '#2d5a34';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    gCtx.fillStyle = Math.random() > 0.5 ? '#356a3d' : '#244a2a';
    gCtx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const grass = finalizeTexture(gCanv, maxAnisotropy, 28, 28, true);

  // 5. Airport Runway Tarmac
  const [runCanv, runCtx] = makeCanvas(512, 256);
  runCtx.fillStyle = '#1f242b';
  runCtx.fillRect(0, 0, 512, 256);
  runCtx.fillStyle = '#f8fafc';
  runCtx.fillRect(0, 12, 512, 6);
  runCtx.fillRect(0, 238, 512, 6);
  for (let x = 24; x < 500; x += 64) {
    runCtx.fillRect(x, 123, 36, 10);
  }
  const runway = finalizeTexture(runCanv, maxAnisotropy, 4, 1, true);

  // 6. Railway Ballast & Ties
  const [tCanv, tCtx] = makeCanvas(256, 128);
  tCtx.fillStyle = '#47433e';
  tCtx.fillRect(0, 0, 256, 128);
  tCtx.fillStyle = '#332920';
  for (let x = 6; x < 256; x += 24) {
    tCtx.fillRect(x, 16, 10, 96);
  }
  tCtx.fillStyle = '#cbd5e1';
  tCtx.fillRect(0, 32, 256, 6);
  tCtx.fillRect(0, 90, 256, 6);
  const railTrack = finalizeTexture(tCanv, maxAnisotropy, 40, 1, true);

  // 7. Radial Contact Shadow
  const [cCanv, cCtx] = makeCanvas(128, 128);
  const grad = cCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.65)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeTexture(cCanv, 1, 1, 1, true);

  return {
    roadHorizontal,
    roadVertical,
    skylineFacade,
    skylineEmissive,
    warmFacade,
    grass,
    runway,
    railTrack,
    contactShadow,
  };
}
