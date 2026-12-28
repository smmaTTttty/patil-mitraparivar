import * as THREE from 'three';
import { ROOF_Y, TEACHER_CONFIGS, WORLD_HALF } from './types';
import type { TeacherId } from './types';
import type { ProceduralTextureSet } from './textures';
import { createTreeModel } from './models';
import {
  HIDING_SPOTS,
  POWERUPS,
  ROOFTOP_PAD,
  SECRET_EXIT_POS,
} from './worldData';

export interface TaskStationVisual {
  ring: THREE.Mesh;
  orb: THREE.Mesh;
  beam: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  orbMat: THREE.MeshStandardMaterial;
  beamMat: THREE.MeshBasicMaterial;
}

export interface WorldRefs {
  group: THREE.Group;
  coinMeshes: Map<string, THREE.Mesh>;
  powerupMeshes: Map<string, THREE.Group>;
  taskStations: Map<TeacherId, TaskStationVisual>;
  exitPortalRing: THREE.Mesh;
  rooftopBeacon: THREE.Mesh;
  flagMesh: THREE.Mesh;
  fountainDrops: THREE.Mesh[];
  clouds: THREE.Group[];
  lampBulbs: THREE.Mesh[];
}

export function buildSchoolWorld(tex: ProceduralTextureSet): WorldRefs {
  const group = new THREE.Group();

  // ---- Extended Natural Outdoor Grounds & Rolling Horizon Hills ----
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.grass, roughness: 0.94 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  group.add(ground);

  const hillMat = new THREE.MeshStandardMaterial({ color: 0x486e42, roughness: 0.96 });
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    const dist = 165 + (i % 3) * 28;
    const r = 42 + (i % 4) * 14;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), hillMat);
    hill.position.set(Math.cos(ang) * dist, -r * 0.72, Math.sin(ang) * dist);
    hill.scale.set(1.4, 0.56, 1.1);
    group.add(hill);
  }

  // ---- Brick Perimeter Campus Wall (240x240m) ----
  const fHalf = WORLD_HALF - 2;
  const fenceBrickMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.brickBase, roughness: 0.85 });
  const fenceCapMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.8 });
  const addFence = (x: number, z: number, w: number, d: number) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 2.8, d), fenceBrickMat);
    wall.position.set(x, 1.4, z);
    wall.receiveShadow = true;
    group.add(wall);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.32, d + 0.35), fenceCapMat);
    cap.position.set(x, 2.92, z);
    group.add(cap);
  };
  addFence(0, fHalf, fHalf * 2, 1.2);
  addFence(0, -fHalf, fHalf * 2, 1.2);
  addFence(-fHalf, 0, 1.2, fHalf * 2);
  addFence(fHalf, 0, 1.2, fHalf * 2);

  // ---- Ground Pavements (strictly separated Y layers -> ZERO Z-fighting!) ----
  const walkMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc0, roughness: 0.88 });
  const addWalk = (x: number, z: number, w: number, d: number) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), walkMat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, 0.018, z);
    p.receiveShadow = true;
    group.add(p);
  };

  // Grand Central Quad (y = 0.036)
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(72, 54),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.courtyard, roughness: 0.86 }),
  );
  quad.rotation.x = -Math.PI / 2;
  quad.position.set(0, 0.036, 25);
  quad.receiveShadow = true;
  group.add(quad);

  // Walkways connecting the Quad to EVERY separate classroom entrance
  addWalk(0, -19, 14, 34); // North spine to Principal's South Arch (z = -36)
  addWalk(-38, 6, 4.5, 10); // Link to PT Office East Doors
  addWalk(38, 10, 4.5, 10); // Link to Class 10-B West Doors
  addWalk(-53, -17, 10, 30); // Library South Portico promenade
  addWalk(-32, -16, 46, 6); // Crosswalk Quad <-> Library
  addWalk(53, -17, 10, 30); // East wing connector
  addWalk(72, -32, 12, 34); // East walkway around Science Lab to East Glass Ramp!
  addWalk(53, -24, 36, 6); // Connector to Science Lab East walkway
  addWalk(0, 56, 18, 10); // Quad -> Football Field
  addWalk(-56, 44, 40, 6); // Quad -> Canteen
  addWalk(-86, -65, 8, 42); // NW path -> Secret Tunnel

  // ---- Shared Materials ----
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.wallFacade, bumpMap: tex.wallBump, bumpScale: 0.04, roughness: 0.82 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.6 });
  const stoneTrimMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.72 });
  const windowGlassMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.14, metalness: 0.68 });
  const windowFrameMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.48, metalness: 0.35 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.roofConcrete, roughness: 0.88 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f4528, roughness: 0.78 });
  const floorTileMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.classroomTile, roughness: 0.54 });
  const woodFloorMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.woodFloor, roughness: 0.55 });

  // Helper to add recessed mullioned windows
  const addWindow = (x: number, y: number, z: number, rotY = 0, w = 2.8, h = 1.9) => {
    const wg = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, h + 0.24, 0.22), windowFrameMat);
    wg.add(frame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), windowGlassMat);
    glass.position.z = 0.04;
    wg.add(glass);
    const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, 0.16), windowFrameMat);
    mullV.position.z = 0.07;
    wg.add(mullV);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.45, 0.16, 0.38), stoneTrimMat);
    sill.position.set(0, -h / 2 - 0.12, 0.12);
    wg.add(sill);
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    group.add(wg);
  };

  // Helper to build a hollow detached classroom building with a UNIQUE entrance porch & plaque
  const buildClassroomBuilding = (opts: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    wallH: number;
    facing: 'north' | 'south' | 'east' | 'west';
    doorWidth: number;
    awningColor: number;
    floorMat: THREE.Material;
    signTex: THREE.CanvasTexture;
    roofAccent?: number;
  }) => {
    const { minX, maxX, minZ, maxZ, wallH, facing, doorWidth, awningColor, floorMat, signTex } = opts;
    const w = maxX - minX;
    const d = maxZ - minZ;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const t = 0.85;
    const halfD = doorWidth / 2;

    // Interior floor (y = 0.055)
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, d - 0.4), floorMat);
    fl.rotation.x = -Math.PI / 2;
    fl.position.set(cx, 0.055, cz);
    fl.receiveShadow = true;
    group.add(fl);

    // Roof slab + parapet trim
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.8, d + 0.8), roofMat);
    roof.position.set(cx, wallH + 0.4, cz);
    roof.castShadow = true;
    roof.receiveShadow = true;
    group.add(roof);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(w + 1.2, 0.45, d + 1.2),
      new THREE.MeshStandardMaterial({ color: opts.roofAccent ?? 0x7f1d1d, roughness: 0.6 }),
    );
    trim.position.set(cx, wallH + 0.85, cz);
    group.add(trim);

    const addWall = (px: number, pz: number, bw: number, bd: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, wallH, bd), wallMat);
      m.position.set(px, wallH / 2, pz);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    };

    // North wall
    if (facing === 'north') {
      const sw = (w - doorWidth) / 2;
      addWall(minX + sw / 2, minZ, sw, t);
      addWall(maxX - sw / 2, minZ, sw, t);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, wallH - 3.6, t), wallMat);
      lintel.position.set(cx, 3.6 + (wallH - 3.6) / 2, minZ);
      group.add(lintel);
    } else addWall(cx, minZ, w, t);

    // South wall
    if (facing === 'south') {
      const sw = (w - doorWidth) / 2;
      addWall(minX + sw / 2, maxZ, sw, t);
      addWall(maxX - sw / 2, maxZ, sw, t);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorWidth, wallH - 3.6, t), wallMat);
      lintel.position.set(cx, 3.6 + (wallH - 3.6) / 2, maxZ);
      group.add(lintel);
    } else addWall(cx, maxZ, w, t);

    // West wall
    if (facing === 'west') {
      const sd = (d - doorWidth) / 2;
      addWall(minX, minZ + sd / 2, t, sd);
      addWall(minX, maxZ - sd / 2, t, sd);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(t, wallH - 3.6, doorWidth), wallMat);
      lintel.position.set(minX, 3.6 + (wallH - 3.6) / 2, cz);
      group.add(lintel);
    } else addWall(minX, cz, t, d);

    // East wall
    if (facing === 'east') {
      const sd = (d - doorWidth) / 2;
      addWall(maxX, minZ + sd / 2, t, sd);
      addWall(maxX, maxZ - sd / 2, t, sd);
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(t, wallH - 3.6, doorWidth), wallMat);
      lintel.position.set(maxX, 3.6 + (wallH - 3.6) / 2, cz);
      group.add(lintel);
    } else addWall(maxX, cz, t, d);

    // Unique Entrance Canopy, Porch Columns & Plaque facing the entrance direction!
    const awningMat = new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.45 });
    const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
    const porchGroup = new THREE.Group();

    const awning = new THREE.Mesh(new THREE.BoxGeometry(doorWidth + 1.8, 0.35, 3.4), awningMat);
    awning.position.set(0, 3.9, 1.8);
    awning.castShadow = true;
    porchGroup.add(awning);

    for (const px of [-halfD - 0.5, halfD + 0.5]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.9, 0.45), doorFrameMat);
      col.position.set(px, 1.95, 3.1);
      porchGroup.add(col);
    }

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(doorWidth + 1.2, 1.7),
      new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }),
    );
    sign.position.set(0, 4.95, 0.72);
    porchGroup.add(sign);

    if (facing === 'south') {
      porchGroup.position.set(cx, 0, maxZ);
      porchGroup.rotation.y = 0;
    } else if (facing === 'north') {
      porchGroup.position.set(cx, 0, minZ);
      porchGroup.rotation.y = Math.PI;
    } else if (facing === 'east') {
      porchGroup.position.set(maxX, 0, cz);
      porchGroup.rotation.y = Math.PI / 2;
    } else {
      porchGroup.position.set(minX, 0, cz);
      porchGroup.rotation.y = -Math.PI / 2;
    }
    group.add(porchGroup);

    // Side windows on non-doorway sides
    if (facing !== 'south') addWindow(cx, 3.1, maxZ + 0.45, 0, 3.6, 1.8);
    if (facing !== 'north') addWindow(cx, 3.1, minZ - 0.45, Math.PI, 3.6, 1.8);
    if (facing !== 'east') addWindow(maxX + 0.45, 3.1, cz, Math.PI / 2, 3.6, 1.8);
    if (facing !== 'west') addWindow(minX - 0.45, 3.1, cz, -Math.PI / 2, 3.6, 1.8);
  };

  // ---- 1. PRINCIPAL'S MAIN BLOCK (South Grand Arch, 3 Stories + Clocktower) ----
  buildClassroomBuilding({
    minX: -30,
    maxX: 30,
    minZ: -64,
    maxZ: -36,
    wallH: 4.6,
    facing: 'south',
    doorWidth: 12.0,
    awningColor: 0x0f172a,
    floorMat: new THREE.MeshStandardMaterial({ color: 0x6b1d1d, roughness: 0.8 }),
    signTex: tex.createRoomSign("PRINCIPAL'S OFFICE", 'DoraemonPatil · South Entrance', '#ef4444'),
    roofAccent: 0x7f1d1d,
  });

  // Upper 2 stories of Principal's Main Block (4.6 → ROOF_Y)
  const mainUpper = new THREE.Mesh(new THREE.BoxGeometry(60, ROOF_Y - 4.6, 28), wallMat);
  mainUpper.position.set(0, 4.6 + (ROOF_Y - 4.6) / 2, -50);
  mainUpper.castShadow = true;
  mainUpper.receiveShadow = true;
  group.add(mainUpper);

  const mainRoof = new THREE.Mesh(new THREE.BoxGeometry(61.4, 0.7, 29.4), roofMat);
  mainRoof.position.set(0, ROOF_Y + 0.05, -50);
  mainRoof.receiveShadow = true;
  group.add(mainRoof);

  const mainCornice = new THREE.Mesh(new THREE.BoxGeometry(61.8, 0.55, 29.8), trimMat);
  mainCornice.position.set(0, ROOF_Y + 0.5, -50);
  group.add(mainCornice);

  // Monumental C.K. GOYAL SCHOOL Banner on front upper facade
  const schoolSign = new THREE.Mesh(
    new THREE.BoxGeometry(19, 3.9, 0.45),
    [
      new THREE.MeshStandardMaterial({ color: 0x0f172a }),
      new THREE.MeshStandardMaterial({ color: 0x0f172a }),
      new THREE.MeshStandardMaterial({ color: 0x0f172a }),
      new THREE.MeshStandardMaterial({ color: 0x0f172a }),
      new THREE.MeshStandardMaterial({ map: tex.schoolSign, roughness: 0.4 }),
      new THREE.MeshStandardMaterial({ color: 0x0f172a }),
    ],
  );
  schoolSign.position.set(0, 7.6, -35.7);
  group.add(schoolSign);

  // Upper windows on Main Block front & back
  for (const wx of [-24, -18, -12, 12, 18, 24]) {
    addWindow(wx, 6.8, -35.9, 0, 3.0, 1.9);
    addWindow(wx, 10.1, -35.9, 0, 3.0, 1.9);
    addWindow(wx, 6.8, -64.1, Math.PI, 3.0, 1.9);
    addWindow(wx, 10.1, -64.1, Math.PI, 3.0, 1.9);
  }

  // Clock Tower + Spire
  const tower = new THREE.Mesh(new THREE.BoxGeometry(8.2, 11.0, 6.8), wallMat);
  tower.position.set(0, ROOF_Y + 5.5, -59.5);
  tower.castShadow = true;
  group.add(tower);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(6.3, 5.2, 4), trimMat);
  spire.position.set(0, ROOF_Y + 13.5, -59.5);
  spire.rotation.y = Math.PI / 4;
  group.add(spire);
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(2.5, 24),
    new THREE.MeshBasicMaterial({ map: tex.clockFace }),
  );
  clockFace.position.set(0, ROOF_Y + 6.4, -56.05);
  group.add(clockFace);

  // Rooftop water tank
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.2, 4.4, 16),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 }),
  );
  tank.position.set(-20.5, ROOF_Y + 2.5, -56.5);
  group.add(tank);

  // Climbable Exterior Side Staircases on Main Block
  for (let i = 0; i < 4; i++) {
    const h = Math.min(3.0 + i * 3.0, ROOF_Y);
    const zCenter = -38 - i * 5.2 - 2.4;
    for (const sx of [-32.1, 32.1]) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(4.0, h, 4.8), stoneTrimMat);
      step.position.set(sx, h / 2, zCenter);
      step.receiveShadow = true;
      step.castShadow = true;
      group.add(step);
    }
  }

  // Principal Desk inside
  const pDesk = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.05, 1.5), woodMat);
  pDesk.position.set(0, 0.52, -54.75);
  group.add(pDesk);

  // ---- 2. PT OFFICE & GYM WING (East Double-Door Entrance) ----
  buildClassroomBuilding({
    minX: -66,
    maxX: -40,
    minZ: -6,
    maxZ: 18,
    wallH: 6.2,
    facing: 'east',
    doorWidth: 8.5,
    awningColor: 0xb91c1c,
    floorMat: floorTileMat,
    signTex: tex.createRoomSign('PT OFFICE & GYM', 'काळ्या सावंत · East Entrance', '#ef4444'),
    roofAccent: 0xb91c1c,
  });

  // ---- 3. CLASS 10-B ACADEMIC BLOCK (West Veranda Entrance) ----
  buildClassroomBuilding({
    minX: 40,
    maxX: 66,
    minZ: -2,
    maxZ: 22,
    wallH: 8.2,
    facing: 'west',
    doorWidth: 8.5,
    awningColor: 0xb45309,
    floorMat: floorTileMat,
    signTex: tex.createRoomSign('CLASS 10-B', 'Rote Sir · West Entrance', '#f59e0b'),
    roofAccent: 0xd97706,
  });

  // ---- 4. LIBRARY PAVILION (South Columned Portico Entrance) ----
  buildClassroomBuilding({
    minX: -66,
    maxX: -40,
    minZ: -56,
    maxZ: -32,
    wallH: 6.8,
    facing: 'south',
    doorWidth: 9.0,
    awningColor: 0x0f766e,
    floorMat: woodFloorMat,
    signTex: tex.createRoomSign('LIBRARY PAVILION', 'Sable Madam · South Entrance', '#14b8a6'),
    roofAccent: 0x0f766e,
  });

  // ---- 5. SCIENCE LAB BUILDING (East Garden Glass Ramp Entrance) ----
  buildClassroomBuilding({
    minX: 40,
    maxX: 66,
    minZ: -56,
    maxZ: -32,
    wallH: 7.2,
    facing: 'east',
    doorWidth: 8.5,
    awningColor: 0x86198f,
    floorMat: floorTileMat,
    signTex: tex.createRoomSign('SCIENCE LAB', 'Shinde Madam · East Entrance', '#e879f9'),
    roofAccent: 0xa21caf,
  });

  // ---- Optional Classroom Prank Desk Beacons (inside each detached room) ----
  const taskStations = new Map<TeacherId, TaskStationVisual>();
  for (const cfg of TEACHER_CONFIGS) {
    const colHex = new THREE.Color(cfg.color).getHex();
    const ringMat = new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.35, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cfg.taskDeskPos.x, 0.08, cfg.taskDeskPos.z);
    group.add(ring);

    const orbMat = new THREE.MeshStandardMaterial({ color: colHex, emissive: colHex, emissiveIntensity: 0.85, roughness: 0.2 });
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), orbMat);
    orb.position.set(cfg.taskDeskPos.x, 1.45, cfg.taskDeskPos.z);
    group.add(orb);

    const beamMat = new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.14, depthWrite: false });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 3.2, 12, 1, true), beamMat);
    beam.position.set(cfg.taskDeskPos.x, 1.6, cfg.taskDeskPos.z);
    group.add(beam);

    taskStations.set(cfg.id, { ring, orb, beam, ringMat, orbMat, beamMat });
  }

  // ---- Central Quad Flagpole, Benches & Lamp Posts ----
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 12, 10), ironMat);
  pole.position.set(-16, 6, 18);
  group.add(pole);
  const flagMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 2.2),
    new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide, roughness: 0.7 }),
  );
  flagMesh.position.set(-14.1, 10.7, 18);
  group.add(flagMesh);

  for (const bx of [-16, 16]) {
    for (const bz of [12, 32]) {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 0.7), woodMat);
      seat.position.set(bx, 0.56, bz);
      group.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.55, 0.14), woodMat);
      back.position.set(bx, 0.95, bz + 0.3);
      group.add(back);
      for (const lx of [-1.45, 1.45]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.62), ironMat);
        leg.position.set(bx + lx, 0.28, bz);
        group.add(leg);
      }
    }
  }

  const lampBulbs: THREE.Mesh[] = [];
  const lamps: Array<[number, number]> = [
    [-28, 12], [28, 12], [-28, 38], [28, 38],
    [-12, -24], [12, -24], [-40, -24], [72, -16],
    [-40, 62], [40, 62], [76, 48], [-76, 26],
  ];
  for (const [lx, lz] of lamps) {
    const lpost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.2, 8), ironMat);
    lpost.position.set(lx, 2.6, lz);
    group.add(lpost);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.45, roughness: 0.2 }),
    );
    bulb.position.set(lx, 5.3, lz);
    group.add(bulb);
    lampBulbs.push(bulb);
  }

  // ---- Football Field (South Quad) ----
  const field = new THREE.Mesh(
    new THREE.PlaneGeometry(66, 44),
    new THREE.MeshStandardMaterial({ color: 0x2f6f3e, roughness: 0.92 }),
  );
  field.rotation.x = -Math.PI / 2;
  field.position.set(0, 0.025, 82);
  field.receiveShadow = true;
  group.add(field);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide });
  const centerCircle = new THREE.Mesh(new THREE.RingGeometry(6.8, 7.2, 32), lineMat);
  centerCircle.rotation.x = -Math.PI / 2;
  centerCircle.position.set(0, 0.04, 82);
  group.add(centerCircle);
  const midLine = new THREE.Mesh(new THREE.PlaneGeometry(66, 0.35), lineMat);
  midLine.rotation.x = -Math.PI / 2;
  midLine.position.set(0, 0.04, 82);
  group.add(midLine);

  const goalMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  for (const gz of [63.8, 100.8]) {
    for (const gx of [-5.7, 5.7]) {
      const gp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 3.6, 8), goalMat);
      gp.position.set(gx, 1.8, gz);
      group.add(gp);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.24, 0.24), goalMat);
    bar.position.set(0, 3.6, gz);
    group.add(bar);
  }

  // ---- Basketball Court (West) ----
  const court = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 18),
    new THREE.MeshStandardMaterial({ color: 0x9a4f36, roughness: 0.85 }),
  );
  court.rotation.x = -Math.PI / 2;
  court.position.set(-86, 0.025, 2);
  court.receiveShadow = true;
  group.add(court);
  for (const hx of [-97, -75]) {
    const hp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 4.2, 8), ironMat);
    hp.position.set(hx, 2.1, 2);
    group.add(hp);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.5, 2.2), goalMat);
    board.position.set(hx + (hx < -86 ? 0.3 : -0.3), 3.6, 2);
    group.add(board);
  }

  // ---- Canteen Pavilion (South-West) ----
  const cantRoof = new THREE.Mesh(new THREE.BoxGeometry(20, 0.7, 17), trimMat);
  cantRoof.position.set(-86, 4.85, 41.5);
  group.add(cantRoof);
  const cantBack = new THREE.Mesh(new THREE.BoxGeometry(18, 4.5, 1.2), wallMat);
  cantBack.position.set(-86, 2.25, 34.1);
  group.add(cantBack);
  const cantCounter = new THREE.Mesh(new THREE.BoxGeometry(16, 1.3, 2.0), woodMat);
  cantCounter.position.set(-86, 0.65, 37.1);
  group.add(cantCounter);

  // ---- Adventure Playground Tower (North-West) ----
  const towerPlay = new THREE.Mesh(
    new THREE.BoxGeometry(8, 3.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6 }),
  );
  towerPlay.position.set(-84, 1.7, -38);
  group.add(towerPlay);
  const playRoof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 3.4, 4), new THREE.MeshStandardMaterial({ color: 0xd97706 }));
  playRoof.position.set(-84, 5.1, -38);
  playRoof.rotation.y = Math.PI / 4;
  group.add(playRoof);

  // ---- Botanical Garden & Fountain (East) ----
  const basin = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.6, 1.2, 20),
    stoneTrimMat,
  );
  basin.position.set(92, 0.6, -6);
  group.add(basin);
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(3.6, 20),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.25 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(92, 1.22, -6);
  group.add(water);

  const fountainDrops: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    group.add(drop);
    fountainDrops.push(drop);
  }

  // ---- Expanded Parking Lot (South-East): 2 School Buses + 2 Cars ----
  const lot = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 40),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex.asphalt, roughness: 0.9 }),
  );
  lot.rotation.x = -Math.PI / 2;
  lot.position.set(74, 0.022, 72);
  lot.receiveShadow = true;
  group.add(lot);

  const addBus = (bx: number, bz: number) => {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(17.5, 3.0, 4.3),
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4, metalness: 0.15 }),
    );
    body.position.set(bx, 2.0, bz);
    body.castShadow = true;
    group.add(body);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.5, 4.4), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    stripe.position.set(bx, 2.6, bz);
    group.add(stripe);
  };
  addBus(65, 66.2);
  addBus(65, 76.2);

  const addCar = (cx: number, cz: number, color: number) => {
    const car = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 1.2, 2.6),
      new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.4 }),
    );
    car.position.set(cx, 0.9, cz);
    group.add(car);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 2.3), windowGlassMat);
    cab.position.set(cx - 0.3, 1.75, cz);
    group.add(cab);
  };
  addCar(84.7, 66.5, 0x991b1b);
  addCar(84.7, 75.5, 0x1d4ed8);

  // ---- Secret Tunnel & NW Escape Gate ----
  const tunRoof = new THREE.Mesh(new THREE.BoxGeometry(22, 0.8, 12), stoneTrimMat);
  tunRoof.position.set(-83, 4.4, -80);
  group.add(tunRoof);
  for (const twx of [-93.9, -72.1]) {
    const tw = new THREE.Mesh(new THREE.BoxGeometry(1.0, 4.0, 12), fenceBrickMat);
    tw.position.set(twx, 2.0, -80);
    group.add(tw);
  }

  const exitPortalRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.2, 0.35, 12, 28),
    new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.16 }),
  );
  exitPortalRing.position.set(SECRET_EXIT_POS.x, 3.2, SECRET_EXIT_POS.z);
  group.add(exitPortalRing);

  // Rooftop Helipad Escape Beacon
  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(4.2, 28),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.55 }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(ROOFTOP_PAD.x, ROOFTOP_PAD.y + 0.42, ROOFTOP_PAD.z);
  group.add(pad);
  const rooftopBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.8, 22, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.08, depthWrite: false }),
  );
  rooftopBeacon.position.set(ROOFTOP_PAD.x, ROOFTOP_PAD.y + 11, ROOFTOP_PAD.z);
  group.add(rooftopBeacon);

  // ---- Hiding Spot Props ----
  for (const s of HIDING_SPOTS) {
    const locker = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 2.2, 1.4),
      new THREE.MeshStandardMaterial({ color: s.zone.includes('Garden') ? 0x166534 : 0x334155, roughness: 0.6 }),
    );
    locker.position.set(s.x, 1.1, s.z);
    group.add(locker);
  }

  // ---- Campus Trees (spread across the big 240x240m grounds) ----
  const treeCoords: Array<[number, number, number]> = [
    [-106, -96, 1.25], [-106, -40, 1.1], [-106, 24, 1.2], [-106, 80, 1.15],
    [106, -90, 1.2], [108, -22, 1.3], [108, 12, 1.15], [108, 42, 1.2], [108, 96, 1.1],
    [-46, 82, 1.35], [-46, 102, 1.1], [46, 104, 1.25], [22, -88, 1.3], [-24, -92, 1.25],
    [76, -86, 1.25], [82, -16, 0.95], [100, 2, 1.05], [-34, 48, 0.9], [34, 48, 0.95],
  ];
  for (const [tx, tz, sc] of treeCoords) {
    const tree = createTreeModel();
    tree.scale.setScalar(sc);
    tree.position.set(tx, 0, tz);
    group.add(tree);
  }

  // ---- Clouds ----
  const clouds: THREE.Group[] = [];
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 1.0, metalness: 0.0 });
  for (let i = 0; i < 12; i++) {
    const cg = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(5 + j * 1.4, 10, 8), cloudMat);
      puff.position.set((j - 1) * 5.2, j === 1 ? 1.5 : 0, 0);
      puff.scale.set(1.2, 0.65, 1.0);
      cg.add(puff);
    }
    cg.position.set(-140 + i * 28, 48 + (i % 3) * 10, -80 + (i % 4) * 50);
    group.add(cg);
    clouds.push(cg);
  }

  // ---- Coins & Powerups ----
  const coinMeshes = new Map<string, THREE.Mesh>();
  const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.48,
    metalness: 0.5,
    roughness: 0.22,
  });

  const powerupMeshes = new Map<string, THREE.Group>();
  for (const pu of POWERUPS) {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({ color: pu.color, emissive: pu.color, emissiveIntensity: 0.52, roughness: 0.2, metalness: 0.45 }),
    );
    g.add(core);
    g.position.set(pu.x, pu.y, pu.z);
    group.add(g);
    powerupMeshes.set(pu.id, g);
  }

  (group.userData as { coinGeo: THREE.BufferGeometry; coinMat: THREE.Material }).coinGeo = coinGeo;
  (group.userData as { coinGeo: THREE.BufferGeometry; coinMat: THREE.Material }).coinMat = coinMat;

  return {
    group,
    coinMeshes,
    powerupMeshes,
    taskStations,
    exitPortalRing,
    rooftopBeacon,
    flagMesh,
    fountainDrops,
    clouds,
    lampBulbs,
  };
}
