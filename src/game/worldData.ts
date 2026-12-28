import type { AABB, CoinDef, HidingSpotDef, PowerupDef, Vec3, ZoneDef } from './types';
import { ROOF_Y } from './types';

export const SPAWN_POINT: Vec3 = { x: 0, y: 0, z: 42 };
export const ROOFTOP_PAD: Vec3 = { x: 0, y: ROOF_Y, z: -50 };
export const SECRET_EXIT_POS: Vec3 = { x: -86, y: 0, z: -92 };

export const ZONES: ZoneDef[] = [
  { id: 'quad', name: 'Central Flagpole Quad', x: 0, z: 24, radius: 28, color: '#fde68a' },
  { id: 'principal', name: "Principal's Main Block (DoraemonPatil)", x: 0, z: -50, radius: 24, color: '#fca5a5' },
  { id: 'pt_office', name: 'PT Office & Gym (काळ्या सावंत)', x: -53, z: 6, radius: 16, color: '#fecaca' },
  { id: 'class_10b', name: 'Class 10-B Block (Rote Sir)', x: 53, z: 10, radius: 16, color: '#fef08a' },
  { id: 'library', name: 'Library Pavilion (Sable Madam)', x: -53, z: -44, radius: 16, color: '#99f6e4' },
  { id: 'lab', name: 'Science Lab (Shinde Madam)', x: 53, z: -44, radius: 16, color: '#f5d0fe' },
  { id: 'rooftop', name: 'Main Block Rooftop', x: 0, z: -50, radius: 30, y: ROOF_Y, color: '#bae6fd' },
  { id: 'football', name: 'Football & Sports Field', x: 0, z: 82, radius: 36, color: '#86efac' },
  { id: 'court', name: 'Basketball Court', x: -86, z: 2, radius: 18, color: '#fed7aa' },
  { id: 'canteen', name: 'School Canteen', x: -86, z: 44, radius: 16, color: '#fbcfe8' },
  { id: 'playground', name: 'Adventure Playground', x: -84, z: -38, radius: 16, color: '#fef08a' },
  { id: 'garden', name: 'Botanical Garden', x: 92, z: -6, radius: 24, color: '#86efac' },
  { id: 'parking', name: 'Bus Parking Lot', x: 76, z: 72, radius: 28, color: '#cbd5e1' },
  { id: 'tunnel', name: 'Secret Tunnel', x: -80, z: -80, radius: 18, color: '#a5b4fc' },
  { id: 'exit', name: 'Secret Exit Gate', x: -86, z: -92, radius: 10, color: '#6ee7b7' },
];

export const HIDING_SPOTS: HidingSpotDef[] = [
  { id: 'hide_pt', x: -61, y: 0, z: 6, zone: 'PT Office', label: 'PT Locker' },
  { id: 'hide_10b', x: 61, y: 0, z: 10, zone: 'Class 10-B', label: 'Classroom Cupboard' },
  { id: 'hide_library', x: -61, y: 0, z: -48, zone: 'Library', label: 'Bookstack Alcove' },
  { id: 'hide_lab', x: 44, y: 0, z: -48, zone: 'Science Lab', label: 'Lab Cabinet' },
  { id: 'hide_canteen', x: -91, y: 0, z: 48, zone: 'School Canteen', label: 'Canteen Booth' },
  { id: 'hide_garden', x: 96, y: 0, z: -18, zone: 'Botanical Garden', label: 'Garden Hedge' },
  { id: 'hide_bus', x: 72, y: 0, z: 63, zone: 'Bus Parking Lot', label: 'School Bus Side' },
];

export const POWERUPS: PowerupDef[] = [
  { id: 'pu_quad_ammo', kind: 'ammo', label: 'Energy Cells', x: -16, y: 0.9, z: 32, color: 0x38bdf8 },
  { id: 'pu_field_energy', kind: 'energy', label: 'Flight Cell', x: 0, y: 0.9, z: 82, color: 0xf59e0b },
  { id: 'pu_court_med', kind: 'medkit', label: 'First Aid Kit', x: -86, y: 0.9, z: 2, color: 0xef4444 },
  { id: 'pu_roof_energy', kind: 'energy', label: 'Flight Cell', x: 18, y: ROOF_Y + 0.9, z: -50, color: 0xf59e0b },
  { id: 'pu_garden_med', kind: 'medkit', label: 'First Aid Kit', x: 94, y: 0.9, z: 12, color: 0xef4444 },
  { id: 'pu_canteen_ammo', kind: 'ammo', label: 'Energy Cells', x: -84, y: 0.9, z: 38, color: 0x38bdf8 },
  { id: 'pu_lab_ammo', kind: 'ammo', label: 'Energy Cells', x: 76, y: 0.9, z: -44, color: 0x38bdf8 },
  { id: 'pu_tunnel_cloak', kind: 'cloak', label: 'Stealth Pack', x: -72, y: 0.9, z: -76, color: 0x14b8a6 },
];

export function generateCoins(): CoinDef[] {
  const coins: CoinDef[] = [];
  let idx = 0;
  const addLine = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1);
      coins.push({
        id: `coin_${idx++}`,
        x: Number((x1 + (x2 - x1) * t).toFixed(2)),
        y: Number((y1 + (y2 - y1) * t).toFixed(2)),
        z: Number((z1 + (z2 - z1) * t).toFixed(2)),
      });
    }
  };

  // Grand quad spine straight to Principal's South Arch
  addLine(0, 0.95, 36, 0, 0.95, -30, 8);
  // Path to PT Office East Entrance
  addLine(-12, 0.95, 6, -38, 0.95, 6, 4);
  // Path to Class 10-B West Entrance
  addLine(12, 0.95, 10, 38, 0.95, 10, 4);
  // Path to Library South Portico
  addLine(-22, 0.95, -22, -53, 0.95, -28, 4);
  // Path wrapping to Science Lab East Glass Ramp
  addLine(68, 0.95, -18, 68, 0.95, -44, 4);
  // Rooftop line
  addLine(-20, ROOF_Y + 1.0, -50, 20, ROOF_Y + 1.0, -50, 5);
  // Football Field & Parking Trails
  addLine(-24, 0.95, 82, 24, 0.95, 82, 5);
  addLine(-84, 0.95, -56, -84, 0.95, -88, 4);

  return coins;
}

/**
 * Helper to create a hollow detached classroom building with ONE clear open entrance doorway
 * on the specified side ('north' | 'south' | 'east' | 'west') so players can physically walk
 * through every classroom's distinct door.
 */
function addBuildingWithDoor(
  b: AABB[],
  id: string,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  wallH: number,
  facing: 'north' | 'south' | 'east' | 'west',
  doorWidth = 8.0,
) {
  const t = 0.85;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const halfD = doorWidth / 2;

  // Solid roof slab (flyable & walkable!)
  b.push({
    id: `${id}_roof`,
    minX,
    maxX,
    minY: wallH,
    maxY: wallH + 0.8,
    minZ,
    maxZ,
    climbable: true,
  });

  // NORTH wall (minZ)
  if (facing === 'north') {
    b.push({ id: `${id}_n1`, minX, maxX: cx - halfD, minY: 0, maxY: wallH, minZ: minZ - t / 2, maxZ: minZ + t / 2, climbable: true });
    b.push({ id: `${id}_n2`, minX: cx + halfD, maxX, minY: 0, maxY: wallH, minZ: minZ - t / 2, maxZ: minZ + t / 2, climbable: true });
  } else {
    b.push({ id: `${id}_n`, minX, maxX, minY: 0, maxY: wallH, minZ: minZ - t / 2, maxZ: minZ + t / 2, climbable: true });
  }

  // SOUTH wall (maxZ)
  if (facing === 'south') {
    b.push({ id: `${id}_s1`, minX, maxX: cx - halfD, minY: 0, maxY: wallH, minZ: maxZ - t / 2, maxZ: maxZ + t / 2, climbable: true });
    b.push({ id: `${id}_s2`, minX: cx + halfD, maxX, minY: 0, maxY: wallH, minZ: maxZ - t / 2, maxZ: maxZ + t / 2, climbable: true });
  } else {
    b.push({ id: `${id}_s`, minX, maxX, minY: 0, maxY: wallH, minZ: maxZ - t / 2, maxZ: maxZ + t / 2, climbable: true });
  }

  // WEST wall (minX)
  if (facing === 'west') {
    b.push({ id: `${id}_w1`, minX: minX - t / 2, maxX: minX + t / 2, minY: 0, maxY: wallH, minZ, maxZ: cz - halfD, climbable: true });
    b.push({ id: `${id}_w2`, minX: minX - t / 2, maxX: minX + t / 2, minY: 0, maxY: wallH, minZ: cz + halfD, maxZ, climbable: true });
  } else {
    b.push({ id: `${id}_w`, minX: minX - t / 2, maxX: minX + t / 2, minY: 0, maxY: wallH, minZ, maxZ, climbable: true });
  }

  // EAST wall (maxX)
  if (facing === 'east') {
    b.push({ id: `${id}_e1`, minX: maxX - t / 2, maxX: maxX + t / 2, minY: 0, maxY: wallH, minZ, maxZ: cz - halfD, climbable: true });
    b.push({ id: `${id}_e2`, minX: maxX - t / 2, maxX: maxX + t / 2, minY: 0, maxY: wallH, minZ: cz + halfD, maxZ, climbable: true });
  } else {
    b.push({ id: `${id}_e`, minX: maxX - t / 2, maxX: maxX + t / 2, minY: 0, maxY: wallH, minZ, maxZ, climbable: true });
  }
}

export function buildCampusColliders(): AABB[] {
  const b: AABB[] = [];

  // 1. Principal's Main Block — SOUTH Grand Arch Entrance (z = -36)
  addBuildingWithDoor(b, 'principal', -30, 30, -64, -36, 4.6, 'south', 12.0);
  // Upper stories (floor of rooftop at ROOF_Y = 12.2)
  b.push({
    id: 'principal_upper',
    minX: -30,
    maxX: 30,
    minY: 4.6,
    maxY: ROOF_Y,
    minZ: -64,
    maxZ: -36,
    climbable: true,
    label: 'Main School Block',
  });
  // Clock tower & rooftop tank
  b.push({ id: 'clock_tower', minX: -4.2, maxX: 4.2, minY: ROOF_Y, maxY: ROOF_Y + 11.0, minZ: -63, maxZ: -56, climbable: true });
  b.push({ id: 'water_tank', minX: -24, maxX: -17, minY: ROOF_Y, maxY: ROOF_Y + 4.8, minZ: -60, maxZ: -53, climbable: true });
  // Principal desk inside
  b.push({ id: 'principal_desk', minX: -3.0, maxX: 3.0, minY: 0, maxY: 1.05, minZ: -55.5, maxZ: -54.0 });

  // Climbable Exterior Staircases (West & East of Main Block)
  for (let i = 0; i < 4; i++) {
    const topY = 3.0 + i * 3.0;
    const zStart = -38 - i * 5.2;
    b.push({ id: `stairs_west_${i}`, minX: -34.2, maxX: -30.0, minY: 0, maxY: Math.min(topY, ROOF_Y), minZ: zStart - 4.8, maxZ: zStart, climbable: true });
    b.push({ id: `stairs_east_${i}`, minX: 30.0, maxX: 34.2, minY: 0, maxY: Math.min(topY, ROOF_Y), minZ: zStart - 4.8, maxZ: zStart, climbable: true });
  }

  // 2. PT Office & Gym Wing — EAST Double-Door Entrance (x = -40)
  addBuildingWithDoor(b, 'pt', -66, -40, -6, 18, 6.2, 'east', 8.5);

  // 3. Class 10-B Academic Block — WEST Veranda Entrance (x = 40)
  addBuildingWithDoor(b, 'c10b', 40, 66, -2, 22, 8.2, 'west', 8.5);

  // 4. Library Pavilion — SOUTH Columned Portico Entrance (z = -32)
  addBuildingWithDoor(b, 'library', -66, -40, -56, -32, 6.8, 'south', 9.0);

  // 5. Science Lab Wing — EAST Glass Ramp Entrance (x = 66)
  addBuildingWithDoor(b, 'lab', 40, 66, -56, -32, 7.2, 'east', 8.5);

  // Canteen Pavilion (South-West)
  b.push({ id: 'canteen_counter', minX: -94, maxX: -78, minY: 0, maxY: 1.3, minZ: 36, maxZ: 38.2 });
  b.push({ id: 'canteen_back', minX: -95, maxX: -77, minY: 0, maxY: 4.5, minZ: 33.5, maxZ: 34.8, climbable: true });
  b.push({ id: 'canteen_roof', minX: -96, maxX: -76, minY: 4.5, maxY: 5.2, minZ: 33, maxZ: 50, climbable: true });

  // Basketball Hoop Posts
  b.push({ id: 'hoop_west', minX: -97.4, maxX: -96.6, minY: 0, maxY: 4.2, minZ: 1.6, maxZ: 2.4 });
  b.push({ id: 'hoop_east', minX: -75.4, maxX: -74.6, minY: 0, maxY: 4.2, minZ: 1.6, maxZ: 2.4 });

  // Playground Tower
  b.push({ id: 'play_tower', minX: -88, maxX: -80, minY: 0, maxY: 3.4, minZ: -42, maxZ: -34, climbable: true });

  // Garden Fountain (East Garden)
  b.push({ id: 'garden_fountain', minX: 88, maxX: 96, minY: 0, maxY: 1.3, minZ: -10, maxZ: -2 });

  // Football Field Goalposts
  b.push({ id: 'goal_n_l', minX: -6, maxX: -5.4, minY: 0, maxY: 3.6, minZ: 63.5, maxZ: 64.1 });
  b.push({ id: 'goal_n_r', minX: 5.4, maxX: 6, minY: 0, maxY: 3.6, minZ: 63.5, maxZ: 64.1 });
  b.push({ id: 'goal_s_l', minX: -6, maxX: -5.4, minY: 0, maxY: 3.6, minZ: 100.5, maxZ: 101.1 });
  b.push({ id: 'goal_s_r', minX: 5.4, maxX: 6, minY: 0, maxY: 3.6, minZ: 100.5, maxZ: 101.1 });

  // Parking Lot: 2 School Buses + 2 Cars
  b.push({ id: 'bus_1', minX: 56, maxX: 74, minY: 0, maxY: 3.6, minZ: 64, maxZ: 68.5, climbable: true });
  b.push({ id: 'bus_2', minX: 56, maxX: 74, minY: 0, maxY: 3.6, minZ: 74, maxZ: 78.5, climbable: true });
  b.push({ id: 'car_1', minX: 82, maxX: 87.5, minY: 0, maxY: 1.8, minZ: 65, maxZ: 68 });
  b.push({ id: 'car_2', minX: 82, maxX: 87.5, minY: 0, maxY: 1.8, minZ: 74, maxZ: 77 });

  // Secret Tunnel leading to NW Exit Gate
  b.push({ id: 'tunnel_roof', minX: -94, maxX: -72, minY: 4.0, maxY: 4.8, minZ: -86, maxZ: -74, climbable: true });
  b.push({ id: 'tunnel_wall_w', minX: -94.4, maxX: -93.4, minY: 0, maxY: 4.0, minZ: -86, maxZ: -74 });
  b.push({ id: 'tunnel_wall_e', minX: -72.6, maxX: -71.6, minY: 0, maxY: 4.0, minZ: -86, maxZ: -74 });

  return b;
}

export const CAMPUS_COLLIDERS: AABB[] = buildCampusColliders();
