import * as THREE from 'three';

export interface ProceduralTextureSet {
  grass: THREE.CanvasTexture;
  courtyard: THREE.CanvasTexture;
  wallFacade: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  brickBase: THREE.CanvasTexture;
  roofConcrete: THREE.CanvasTexture;
  courtFloor: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  classroomTile: THREE.CanvasTexture;
  woodFloor: THREE.CanvasTexture;
  schoolSign: THREE.CanvasTexture;
  clockFace: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  createRoomSign: (roomLabel: string, teacherName: string, accent: string) => THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  options: { repeatX?: number; repeatY?: number; isColor?: boolean } = {},
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = options.isColor === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (options.repeatX || options.repeatY) {
    tex.repeat.set(options.repeatX || 1, options.repeatY || 1);
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const rand = seededRand(4201);
  const extraTextures: THREE.CanvasTexture[] = [];

  // 1. Natural sunlit grass turf with organic grain
  const [grassC, gCtx] = makeCanvas(256, 256);
  gCtx.fillStyle = '#4e7c3e';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const w = 1 + rand() * 3;
    const h = 2 + rand() * 5;
    const pick = rand();
    gCtx.fillStyle =
      pick < 0.35 ? 'rgba(116,158,76,0.34)' : pick < 0.7 ? 'rgba(54,94,42,0.32)' : 'rgba(148,163,82,0.18)';
    gCtx.fillRect(x, y, w, h);
  }
  const grass = finalizeTexture(grassC, maxAniso, { repeatX: 24, repeatY: 24 });

  // 2. Natural sandstone courtyard pavers with subtle weathering
  const [courtC, cCtx] = makeCanvas(256, 256);
  cCtx.fillStyle = '#9e927f';
  cCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 4; row++) {
    const offset = row % 2 === 0 ? 0 : 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + offset;
      const y = row * 64;
      const v = Math.floor((rand() - 0.5) * 20);
      cCtx.fillStyle = `rgb(${204 + v}, ${191 + v}, ${168 + v})`;
      cCtx.fillRect(x + 2, y + 2, 60, 60);
      // subtle mineral speckle
      for (let s = 0; s < 14; s++) {
        cCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(70,60,48,0.1)';
        cCtx.fillRect(x + 4 + rand() * 52, y + 4 + rand() * 52, 2, 2);
      }
    }
  }
  const courtyard = finalizeTexture(courtC, maxAniso, { repeatX: 8, repeatY: 5 });

  // 3. Realistic warm limestone plaster school facade with subtle mortar & plinth
  const [wallC, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#e7dcc8';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    wCtx.fillStyle = rand() > 0.5 ? 'rgba(130,115,92,0.08)' : 'rgba(255,252,244,0.14)';
    wCtx.fillRect(rand() * 256, rand() * 256, 3 + rand() * 6, 2 + rand() * 4);
  }
  // Subtle horizontal architectural shadow bands
  wCtx.fillStyle = 'rgba(110,96,76,0.14)';
  wCtx.fillRect(0, 120, 256, 4);
  wCtx.fillRect(0, 236, 256, 20);
  const wallFacade = finalizeTexture(wallC, maxAniso, { repeatX: 6, repeatY: 1 });

  // 4. Terracotta brick wainscoting texture
  const [brkC, brCtx] = makeCanvas(256, 128);
  brCtx.fillStyle = '#c8bfb0';
  brCtx.fillRect(0, 0, 256, 128);
  for (let row = 0; row < 8; row++) {
    const off = row % 2 === 0 ? 0 : 16;
    for (let col = -1; col < 9; col++) {
      const x = col * 32 + off;
      const y = row * 16;
      const tone = Math.floor((rand() - 0.5) * 28);
      brCtx.fillStyle = `rgb(${156 + tone}, ${78 + Math.floor(tone * 0.5)}, ${58 + Math.floor(tone * 0.4)})`;
      brCtx.fillRect(x + 1.5, y + 1.5, 29, 13);
    }
  }
  const brickBase = finalizeTexture(brkC, maxAniso, { repeatX: 8, repeatY: 1 });

  // 5. Fine plaster bump map
  const [wbC, wbCtx] = makeCanvas(128, 128);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const shade = 100 + Math.floor(rand() * 55);
    wbCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    wbCtx.fillRect(rand() * 128, rand() * 128, 2, 2);
  }
  const wallBump = finalizeTexture(wbC, maxAniso, { repeatX: 8, repeatY: 2, isColor: false });

  // 6. Weathered rooftop concrete slabs
  const [roofC, rCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = '#a3acb6';
  rCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    rCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(40,50,60,0.09)';
    rCtx.fillRect(rand() * 256, rand() * 256, 3, 3);
  }
  rCtx.strokeStyle = 'rgba(71,85,105,0.45)';
  rCtx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 64) {
    rCtx.beginPath();
    rCtx.moveTo(i, 0);
    rCtx.lineTo(i, 256);
    rCtx.stroke();
    rCtx.beginPath();
    rCtx.moveTo(0, i);
    rCtx.lineTo(256, i);
    rCtx.stroke();
  }
  const roofConcrete = finalizeTexture(roofC, maxAniso, { repeatX: 6, repeatY: 3 });

  // 7. Realistic outdoor basketball court
  const [bbC, bbCtx] = makeCanvas(512, 320);
  bbCtx.fillStyle = '#33506b';
  bbCtx.fillRect(0, 0, 512, 320);
  bbCtx.fillStyle = '#b45a3a';
  bbCtx.fillRect(36, 36, 440, 248);
  for (let i = 0; i < 1200; i++) {
    bbCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
    bbCtx.fillRect(rand() * 512, rand() * 320, 2, 2);
  }
  bbCtx.strokeStyle = 'rgba(248,250,252,0.92)';
  bbCtx.lineWidth = 4;
  bbCtx.strokeRect(36, 36, 440, 248);
  bbCtx.beginPath();
  bbCtx.moveTo(256, 36);
  bbCtx.lineTo(256, 284);
  bbCtx.stroke();
  bbCtx.beginPath();
  bbCtx.arc(256, 160, 42, 0, Math.PI * 2);
  bbCtx.stroke();
  bbCtx.fillStyle = '#254c73';
  bbCtx.fillRect(36, 108, 76, 104);
  bbCtx.strokeRect(36, 108, 76, 104);
  bbCtx.fillRect(400, 108, 76, 104);
  bbCtx.strokeRect(400, 108, 76, 104);
  bbCtx.beginPath();
  bbCtx.arc(72, 160, 92, -Math.PI * 0.45, Math.PI * 0.45);
  bbCtx.stroke();
  bbCtx.beginPath();
  bbCtx.arc(440, 160, 92, Math.PI * 0.55, Math.PI * 1.45);
  bbCtx.stroke();
  const courtFloor = finalizeTexture(bbC, maxAniso, { repeatX: 1, repeatY: 1 });
  courtFloor.wrapS = THREE.ClampToEdgeWrapping;
  courtFloor.wrapT = THREE.ClampToEdgeWrapping;

  // 8. Fine asphalt with parking lines
  const [aspC, aCtx] = makeCanvas(256, 256);
  aCtx.fillStyle = '#3b424c';
  aCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    aCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
    aCtx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  aCtx.fillStyle = '#e5b842';
  aCtx.fillRect(0, 124, 56, 6);
  aCtx.fillRect(98, 124, 56, 6);
  aCtx.fillRect(198, 124, 58, 6);
  const asphalt = finalizeTexture(aspC, maxAniso, { repeatX: 4, repeatY: 3 });

  // 9. Realistic terrazzo school corridor tile
  const [tileC, tCtx] = makeCanvas(128, 128);
  tCtx.fillStyle = '#dfd9ce';
  tCtx.fillRect(0, 0, 128, 128);
  tCtx.fillStyle = '#cdc5b6';
  tCtx.fillRect(0, 0, 64, 64);
  tCtx.fillRect(64, 64, 64, 64);
  for (let i = 0; i < 160; i++) {
    tCtx.fillStyle = rand() > 0.5 ? 'rgba(90,82,70,0.16)' : 'rgba(255,255,255,0.22)';
    tCtx.fillRect(rand() * 128, rand() * 128, 2, 2);
  }
  const classroomTile = finalizeTexture(tileC, maxAniso, { repeatX: 10, repeatY: 5 });

  // 10. Rich walnut hardwood floor
  const [woodC, wdCtx] = makeCanvas(128, 128);
  wdCtx.fillStyle = '#7c4f31';
  wdCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    const shade = Math.floor((rand() - 0.5) * 16);
    wdCtx.fillStyle = `rgb(${128 + shade}, ${82 + Math.floor(shade * 0.6)}, ${52 + Math.floor(shade * 0.4)})`;
    wdCtx.fillRect(0, y, 128, 15);
    wdCtx.fillStyle = '#4e2e1a';
    wdCtx.fillRect(0, y + 15, 128, 1);
  }
  const woodFloor = finalizeTexture(woodC, maxAniso, { repeatX: 5, repeatY: 4 });

  // 11. Prestige Entrance Sign: C.K. GOYAL SCHOOL
  const [signC, sCtx] = makeCanvas(512, 128);
  const paintSchoolSign = () => {
    sCtx.fillStyle = '#0f233c';
    sCtx.fillRect(0, 0, 512, 128);
    sCtx.strokeStyle = '#d4a63a';
    sCtx.lineWidth = 6;
    sCtx.strokeRect(8, 8, 496, 112);
    sCtx.fillStyle = '#f3d06d';
    sCtx.font = 'bold 42px "Fredoka", sans-serif';
    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    sCtx.fillText('C.K. GOYAL SCHOOL', 256, 52);
    sCtx.fillStyle = '#cbd5e1';
    sCtx.font = '700 17px "Nunito", sans-serif';
    sCtx.fillText('EXCELLENCE & DISCIPLINE · EST. 1994', 256, 94);
  };
  paintSchoolSign();
  const schoolSign = finalizeTexture(signC, maxAniso);
  schoolSign.wrapS = THREE.ClampToEdgeWrapping;
  schoolSign.wrapT = THREE.ClampToEdgeWrapping;
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => {
      paintSchoolSign();
      schoolSign.needsUpdate = true;
    }).catch(() => {});
  }

  // 12. Clock Tower Face
  const [clkC, ckCtx] = makeCanvas(256, 256);
  ckCtx.fillStyle = '#f8f5ec';
  ckCtx.beginPath();
  ckCtx.arc(128, 128, 122, 0, Math.PI * 2);
  ckCtx.fill();
  ckCtx.lineWidth = 10;
  ckCtx.strokeStyle = '#1e293b';
  ckCtx.stroke();
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ckCtx.strokeStyle = '#0f172a';
    ckCtx.lineWidth = i % 3 === 0 ? 7 : 4;
    ckCtx.beginPath();
    ckCtx.moveTo(128 + Math.cos(ang) * 90, 128 + Math.sin(ang) * 90);
    ckCtx.lineTo(128 + Math.cos(ang) * 108, 128 + Math.sin(ang) * 108);
    ckCtx.stroke();
  }
  ckCtx.strokeStyle = '#0f172a';
  ckCtx.lineWidth = 9;
  ckCtx.beginPath();
  ckCtx.moveTo(128, 128);
  ckCtx.lineTo(128, 66);
  ckCtx.stroke();
  ckCtx.strokeStyle = '#991b1b';
  ckCtx.lineWidth = 6;
  ckCtx.beginPath();
  ckCtx.moveTo(128, 128);
  ckCtx.lineTo(180, 128);
  ckCtx.stroke();
  ckCtx.fillStyle = '#0f172a';
  ckCtx.beginPath();
  ckCtx.arc(128, 128, 9, 0, Math.PI * 2);
  ckCtx.fill();
  const clockFace = finalizeTexture(clkC, maxAniso);
  clockFace.wrapS = THREE.ClampToEdgeWrapping;
  clockFace.wrapT = THREE.ClampToEdgeWrapping;

  // 13. Soft radial contact shadow
  const [shC, shCtx] = makeCanvas(128, 128);
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 58);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.58)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.24)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeTexture(shC, 1);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  const createRoomSign = (roomLabel: string, teacherName: string, accent: string) => {
    const [rc, rctx] = makeCanvas(384, 96);
    rctx.fillStyle = '#0f172a';
    rctx.fillRect(0, 0, 384, 96);
    rctx.fillStyle = accent;
    rctx.fillRect(0, 0, 14, 96);
    rctx.strokeStyle = 'rgba(255,255,255,0.22)';
    rctx.lineWidth = 3;
    rctx.strokeRect(4, 4, 376, 88);
    rctx.fillStyle = '#f8fafc';
    rctx.font = 'bold 30px "Nunito", sans-serif';
    rctx.textAlign = 'center';
    rctx.textBaseline = 'middle';
    rctx.fillText(roomLabel.toUpperCase(), 196, 36);
    rctx.fillStyle = accent;
    rctx.font = '700 21px "Nunito", sans-serif';
    rctx.fillText(teacherName, 196, 70);
    const t = finalizeTexture(rc, maxAniso);
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    extraTextures.push(t);
    return t;
  };

  return {
    grass,
    courtyard,
    wallFacade,
    wallBump,
    brickBase,
    roofConcrete,
    courtFloor,
    asphalt,
    classroomTile,
    woodFloor,
    schoolSign,
    clockFace,
    contactShadow,
    createRoomSign,
    dispose: () => {
      grass.dispose();
      courtyard.dispose();
      wallFacade.dispose();
      wallBump.dispose();
      brickBase.dispose();
      roofConcrete.dispose();
      courtFloor.dispose();
      asphalt.dispose();
      classroomTile.dispose();
      woodFloor.dispose();
      schoolSign.dispose();
      clockFace.dispose();
      contactShadow.dispose();
      for (const t of extraTextures) t.dispose();
    },
  };
}
