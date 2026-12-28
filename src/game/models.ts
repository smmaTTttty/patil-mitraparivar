import * as THREE from 'three';
import type { SkinDef, TeacherConfig } from './types';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  blaster: THREE.Group;
  blasterFlash: THREE.Mesh;
  cape: THREE.Mesh;
  nameSprite?: THREE.Sprite;
  materials: THREE.MeshStandardMaterial[];
  shadowDisc: THREE.Mesh;
  applySkin: (skin: SkinDef) => void;
}

export interface TeacherRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  bodyMat: THREE.MeshStandardMaterial;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
  starsGroup: THREE.Group;
  statusRing: THREE.Mesh;
  shadowDisc: THREE.Mesh;
}

function makeNameSprite(text: string, color = '#1e3a5f'): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 56;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(12, 8, 232, 40, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 23px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 15), 128, 29);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.1, 0.46, 1);
  sprite.renderOrder = 20;
  return sprite;
}

export function createStudentModel(
  skin: SkinDef,
  shadowTex: THREE.Texture,
  labelName?: string,
): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const shirtMat = new THREE.MeshStandardMaterial({ color: skin.shirt, roughness: 0.58, metalness: 0.08 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: skin.pants, roughness: 0.72, metalness: 0.04 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe3b18a, roughness: 0.68, metalness: 0.0 });
  const hairMat = new THREE.MeshStandardMaterial({ color: skin.hair, roughness: 0.88, metalness: 0.0 });
  const accentMat = new THREE.MeshStandardMaterial({ color: skin.accent, roughness: 0.35, metalness: 0.45 });
  const capeMat = new THREE.MeshStandardMaterial({
    color: skin.cape,
    roughness: 0.55,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0xf0f9ff,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.25,
    roughness: 0.28,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.42, metalness: 0.15 });

  const allMats = [shirtMat, pantsMat, skinMat, hairMat, accentMat, capeMat, wingMat, shoeMat];

  // Realistic rounded legs & sneakers
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.76, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.42, 6, 10), pantsMat);
    thigh.position.y = -0.3;
    thigh.castShadow = true;
    leg.add(thigh);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.14, 0.34), shoeMat);
    shoe.position.set(0, -0.66, -0.05);
    shoe.castShadow = true;
    leg.add(shoe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.35), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 }));
    sole.position.set(0, -0.73, -0.05);
    leg.add(sole);
    return leg;
  };
  const leftLeg = makeLeg(-0.145);
  const rightLeg = makeLeg(0.145);
  bodyPivot.add(leftLeg, rightLeg);

  // Sculpted torso blazer with slight taper
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.23, 0.68, 12), shirtMat);
  torso.scale.set(1.12, 1, 0.72);
  torso.position.y = 1.09;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.1, 10), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 }));
  collar.position.set(0, 1.41, 0);
  bodyPivot.add(collar);

  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.04), accentMat);
  tie.position.set(0, 1.18, -0.185);
  bodyPivot.add(tie);

  // Backpack with dual shoulder straps
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.18), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 }));
  pack.position.set(0, 1.1, 0.23);
  pack.castShadow = true;
  bodyPivot.add(pack);
  const packTrim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.2), accentMat);
  packTrim.position.set(0, 1.24, 0.235);
  bodyPivot.add(packTrim);

  // Sleek mechanical glider wings (unfold when flying)
  const makeWing = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.2, 1.22, 0.28);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(side * 0.6, 0.46, side * 1.25, 0.12);
    shape.quadraticCurveTo(side * 0.9, -0.12, side * 0.5, -0.16);
    shape.lineTo(0, -0.22);
    shape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1 });
    const mesh = new THREE.Mesh(wingGeo, wingMat);
    mesh.position.z = -0.02;
    g.add(mesh);
    g.scale.setScalar(0.22);
    return g;
  };
  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);
  bodyPivot.add(leftWing, rightWing);

  // Subtle flowing cape
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.64), capeMat);
  cape.position.set(0, 0.96, 0.34);
  cape.rotation.x = 0.22;
  bodyPivot.add(cape);

  // Rounded arms
  const makeArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.36, 1.32, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.36, 6, 10), shirtMat);
    sleeve.position.y = -0.24;
    sleeve.castShadow = true;
    arm.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), skinMat);
    hand.position.y = -0.49;
    arm.add(hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyPivot.add(leftArm, rightArm);

  // Non-lethal Sci-Fi Stun Blaster in student's right hand!
  const blaster = new THREE.Group();
  blaster.position.set(0.02, -0.46, -0.14);
  const bBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.14, 0.44),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.32, metalness: 0.72 }),
  );
  blaster.add(bBody);
  const bBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.045, 0.34, 10),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.25, metalness: 0.85 }),
  );
  bBarrel.rotation.x = Math.PI / 2;
  bBarrel.position.set(0, 0.02, -0.34);
  blaster.add(bBarrel);
  const bCell = new THREE.Mesh(
    new THREE.BoxGeometry(0.125, 0.06, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.1, roughness: 0.1 }),
  );
  bCell.position.set(0, 0.04, -0.08);
  blaster.add(bCell);
  const blasterFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.9 }),
  );
  blasterFlash.position.set(0, 0.02, -0.54);
  blasterFlash.visible = false;
  blaster.add(blasterFlash);
  rightArm.add(blaster);

  // Realistic rounded head & sculpted hair
  const head = new THREE.Group();
  head.position.set(0, 1.66, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), skinMat);
  skull.scale.set(0.96, 1.04, 0.96);
  skull.castShadow = true;
  head.add(skull);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.255, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat,
  );
  hairCap.position.set(0, 0.03, 0.02);
  hairCap.rotation.x = -0.18;
  head.add(hairCap);

  // Subtle realistic eyes (facing -Z)
  const eyeW = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const pupilM = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  for (const ex of [-0.085, 0.085]) {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), eyeW);
    ew.position.set(ex, 0.02, -0.21);
    head.add(ew);
    const ep = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), pupilM);
    ep.position.set(ex, 0.02, -0.238);
    head.add(ep);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.024, 0.02), new THREE.MeshBasicMaterial({ color: 0x7c2d12 }));
  mouth.position.set(0, -0.09, -0.218);
  head.add(mouth);

  bodyPivot.add(head);

  // Soft contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.6, 20),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.45, depthWrite: false }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  root.add(shadowDisc);

  let nameSprite: THREE.Sprite | undefined;
  if (labelName) {
    nameSprite = makeNameSprite(labelName, skin.shirt);
    nameSprite.position.y = 2.38;
    root.add(nameSprite);
  }

  return {
    root,
    bodyPivot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftWing,
    rightWing,
    blaster,
    blasterFlash,
    cape,
    nameSprite,
    materials: allMats,
    shadowDisc,
    applySkin: (nextSkin: SkinDef) => {
      shirtMat.color.set(nextSkin.shirt);
      pantsMat.color.set(nextSkin.pants);
      accentMat.color.set(nextSkin.accent);
      capeMat.color.set(nextSkin.cape);
      hairMat.color.set(nextSkin.hair);
    },
  };
}

export function createTeacherModel(cfg: TeacherConfig, shadowTex: THREE.Texture): TeacherRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.scale.setScalar(cfg.scale);
  root.add(bodyPivot);

  const coatMat = new THREE.MeshStandardMaterial({ color: cfg.coatColor, roughness: 0.62, metalness: 0.05 });
  const trouserMat = new THREE.MeshStandardMaterial({ color: cfg.trouserColor, roughness: 0.76, metalness: 0.02 });
  const skinMat = new THREE.MeshStandardMaterial({ color: cfg.skinColor, roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.88 });
  const accentMat = new THREE.MeshStandardMaterial({ color: cfg.accentColor, roughness: 0.32, metalness: 0.38 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.42 });

  // Rounded legs
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.82, 0);
    const p = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.48, 6, 10), trouserMat);
    p.position.y = -0.34;
    p.castShadow = true;
    leg.add(p);
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.38), shoeMat);
    sh.position.set(0, -0.74, 0.05);
    leg.add(sh);
    return leg;
  };
  const leftLeg = makeLeg(-0.16);
  const rightLeg = makeLeg(0.16);
  bodyPivot.add(leftLeg, rightLeg);

  // Tailored torso
  const torsoRadiusTop = cfg.id === 'patil' ? 0.34 : cfg.id === 'rote' ? 0.33 : 0.28;
  const torsoRadiusBot = cfg.id === 'rote' ? 0.36 : 0.26;
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoRadiusTop, torsoRadiusBot, 0.84, 14),
    coatMat,
  );
  torso.scale.set(1.1, 1, 0.74);
  torso.position.y = 1.24;
  torso.castShadow = true;
  bodyPivot.add(torso);

  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 0.05), accentMat);
  sash.position.set(cfg.id === 'shinde' ? 0.12 : 0, 1.24, torsoRadiusTop * 0.72);
  bodyPivot.add(sash);

  // Rounded arms
  const makeArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * (torsoRadiusTop * 1.1 + 0.12), 1.54, 0);
    const sl = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.42, 6, 10), coatMat);
    sl.position.y = -0.28;
    sl.castShadow = true;
    arm.add(sl);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), skinMat);
    h.position.y = -0.58;
    arm.add(h);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyPivot.add(leftArm, rightArm);

  // Signature teacher props
  if (cfg.id === 'sawant') {
    const ruler = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.0, 0.12), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 }));
    ruler.position.set(0, -0.74, 0.24);
    ruler.rotation.x = 0.85;
    rightArm.add(ruler);
  } else if (cfg.id === 'shinde') {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.04), new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0xd946ef, emissiveIntensity: 0.4 }));
    pad.position.set(0, -0.58, 0.2);
    pad.rotation.x = -0.5;
    rightArm.add(pad);
  } else if (cfg.id === 'rote') {
    const book = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.4, 0.08), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6 }));
    book.position.set(0, -0.62, 0.18);
    leftArm.add(book);
  } else if (cfg.id === 'sable') {
    const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 1.3, 8), new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4 }));
    baton.position.set(0, -0.8, 0.34);
    baton.rotation.x = 1.05;
    rightArm.add(baton);
  } else if (cfg.id === 'patil') {
    const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.052, 1.5, 10), new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.42 }));
    cane.position.set(0, -0.84, 0.32);
    cane.rotation.x = 0.85;
    rightArm.add(cane);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.88, roughness: 0.18 }));
    tip.position.set(0, -0.35, 0.72);
    rightArm.add(tip);
  }

  // Realistic rounded head
  const head = new THREE.Group();
  head.position.set(0, 1.9, 0);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 14), skinMat);
  face.scale.set(0.96, 1.05, 0.96);
  face.castShadow = true;
  head.add(face);

  if (cfg.id === 'shinde') {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.285, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
    hair.position.set(0, 0.04, -0.02);
    head.add(hair);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), hairMat);
    bun.position.set(0, 0.06, -0.29);
    head.add(bun);
  } else if (cfg.id === 'patil') {
    const hairSides = new THREE.Mesh(new THREE.SphereGeometry(0.285, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hairSides.position.set(0, 0.04, -0.02);
    head.add(hairSides);
  } else {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hair.position.set(0, 0.04, -0.02);
    head.add(hair);
  }

  // Eyes facing +Z
  const eyeW = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const pupilM = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  for (const ex of [-0.095, 0.095]) {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), eyeW);
    ew.position.set(ex, 0.03, 0.23);
    head.add(ew);
    const ep = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), pupilM);
    ep.position.set(ex, 0.03, 0.26);
    head.add(ep);
  }

  if (cfg.id === 'shinde' || cfg.id === 'patil') {
    const rimMat = new THREE.MeshStandardMaterial({
      color: cfg.id === 'patil' ? 0xd4a63a : 0xc026d3,
      metalness: 0.72,
      roughness: 0.25,
    });
    for (const gx of [-0.095, 0.095]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.015, 6, 14), rimMat);
      ring.position.set(gx, 0.03, 0.255);
      head.add(ring);
    }
  }

  // Animated eyebrows
  const browMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  const leftBrow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.04), browMat);
  leftBrow.position.set(-0.095, 0.13, 0.245);
  const rightBrow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.04), browMat);
  rightBrow.position.set(0.095, 0.13, 0.245);
  head.add(leftBrow, rightBrow);

  if (cfg.id === 'sawant' || cfg.id === 'rote' || cfg.id === 'patil') {
    const must = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.id === 'patil' ? 0.3 : 0.22, 0.055, 0.05),
      new THREE.MeshStandardMaterial({ color: cfg.id === 'patil' ? 0x1f2937 : cfg.hairColor, roughness: 0.9 }),
    );
    must.position.set(0, -0.065, 0.245);
    head.add(must);
  }

  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: 0x7f1d1d }));
  mouth.position.set(0, -0.13, 0.235);
  head.add(mouth);

  bodyPivot.add(head);

  // Overhead HP bar (visible when angry/active!)
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.y = 2.65 * cfg.scale;
  hpBarGroup.visible = false;
  const hpBarBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 0.2),
    new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide }),
  );
  const hpBarFill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.42, 0.13),
    new THREE.MeshBasicMaterial({ color: cfg.color, side: THREE.DoubleSide }),
  );
  hpBarFill.position.z = 0.01;
  hpBarGroup.add(hpBarBg, hpBarFill);
  root.add(hpBarGroup);

  // Dizzy knockout stars group (visible when defeated!)
  const starsGroup = new THREE.Group();
  starsGroup.position.y = 1.05;
  starsGroup.visible = false;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    star.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
    starsGroup.add(star);
  }
  root.add(starsGroup);

  // Status ring on floor around angry teacher
  const statusRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95 * cfg.scale, 1.18 * cfg.scale, 32),
    new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }),
  );
  statusRing.rotation.x = -Math.PI / 2;
  statusRing.position.y = 0.07;
  statusRing.visible = false;
  root.add(statusRing);

  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.75 * cfg.scale, 20),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.48, depthWrite: false }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  root.add(shadowDisc);

  return {
    root,
    bodyPivot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftBrow,
    rightBrow,
    bodyMat: coatMat,
    hpBarBg,
    hpBarFill,
    hpBarGroup,
    starsGroup,
    statusRing,
    shadowDisc,
  };
}

export function createTreeModel(): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5d3d28, roughness: 0.94 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x2a5c34, roughness: 0.85 });
  const leafMid = new THREE.MeshStandardMaterial({ color: 0x3b7642, roughness: 0.8 });
  const leafLight = new THREE.MeshStandardMaterial({ color: 0x4f8e4d, roughness: 0.78 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 3.4, 10), trunkMat);
  trunk.position.y = 1.7;
  trunk.castShadow = true;
  g.add(trunk);

  // Realistic organic clustered foliage spheres
  const parts: Array<[number, number, number, number, THREE.MeshStandardMaterial]> = [
    [0, 3.9, 0, 1.85, leafDark],
    [-0.95, 4.1, 0.45, 1.35, leafMid],
    [0.95, 4.0, -0.3, 1.4, leafMid],
    [0.3, 5.1, 0.25, 1.35, leafLight],
    [-0.45, 4.9, -0.5, 1.15, leafLight],
  ];
  for (const [x, y, z, r, mat] of parts) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
    s.position.set(x, y, z);
    s.scale.set(1.08, 0.86, 1.05);
    s.castShadow = true;
    g.add(s);
  }

  return g;
}
