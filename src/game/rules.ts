import type {
  AABB,
  CameraPerspective,
  MissionId,
  MissionProgress,
  PlayerState,
  ProjectileState,
  TeacherConfig,
  TeacherId,
  TeacherState,
} from './types';
import { MISSIONS, ROOF_Y, TEACHER_CONFIGS, WORLD_HALF } from './types';
import { ROOFTOP_PAD, SECRET_EXIT_POS, SPAWN_POINT, ZONES } from './worldData';

export interface MoveInput {
  forward: number;
  strafe: number;
  cameraYaw: number;
  jumpPressed: boolean;
  jumpHeld: boolean;
  flyPressed: boolean;
  ascendHeld: boolean;
  descendHeld: boolean;
  runHeld: boolean;
  hidePressed: boolean;
  speedPressed: boolean;
  invisiblePressed: boolean;
  teleportPressed: boolean;
  firePressed: boolean;
}

export interface PlayerStepEvents {
  jumped: boolean;
  doubleJumped: boolean;
  landed: boolean;
  teleported: boolean;
  speedActivated: boolean;
  invisibleActivated: boolean;
  flyToggled: boolean;
  hitWall: boolean;
}

export interface TeacherStepResult {
  caughtPlayer: boolean;
  foundHidden: boolean;
  startedChase: boolean;
}

export const PLAYER_RADIUS = 0.48;
export const PLAYER_HEIGHT = 1.75;
export const GRAVITY = 26;
export const JUMP_SPEED = 11.4;
export const DOUBLE_JUMP_SPEED = 10.6;
export const WALK_SPEED = 7.6;
export const RUN_SPEED = 12.6;
export const SUPER_SPEED = 18.8;
export const FLY_SPEED = 14.5;
export const FLY_CLIMB_SPEED = 9.0;
export const CLIMB_SPEED = 7.4;

export const BLASTER_DAMAGE = 25;
export const BLASTER_SPEED = 40;
export const BLASTER_FIRE_COOLDOWN = 0.28;
export const BLASTER_RELOAD_TIME = 1.35;

export function createInitialPlayer(): PlayerState {
  return {
    x: SPAWN_POINT.x,
    y: SPAWN_POINT.y,
    z: SPAWN_POINT.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0, // Facing -Z toward C.K. Goyal School entrance
    grounded: true,
    onWall: false,
    climbing: false,
    flying: false,
    running: false,
    hiding: false,
    hidingSpotId: null,
    invisible: false,
    invisibleTimer: 0,
    speedBoostTimer: 0,
    speedCooldown: 0,
    invisibleCooldown: 0,
    teleportCooldown: 0,
    jumpsLeft: 2,
    coyoteTimer: 0.12,
    jumpBufferTimer: 0,
    health: 100,
    maxHealth: 100,
    stamina: 100,
    maxStamina: 100,
    ammo: 12,
    maxAmmo: 12,
    fireCooldown: 0,
    reloadTimer: 0,
    hurtTimer: 0,
    invulnTimer: 0,
    squashX: 1,
    squashY: 1,
    walkCycle: 0,
    coins: 0,
    score: 0,
  };
}

/**
 * Every teacher spawns right outside their OWN classroom's unique entrance
 * and starts actively pursuing immediately — NO timers and NO task prerequisites!
 */
export function createInitialTeachers(): TeacherState[] {
  return TEACHER_CONFIGS.map((cfg) => {
    const outDist = 4.2;
    let sx = cfg.entrancePos.x;
    let sz = cfg.entrancePos.z;
    if (cfg.entranceFacing === 'east') sx += outDist;
    else if (cfg.entranceFacing === 'west') sx -= outDist;
    else if (cfg.entranceFacing === 'south') sz += outDist;
    else sz -= outDist;

    return {
      id: cfg.id,
      x: sx,
      y: cfg.roomCenter.y,
      z: sz,
      yaw: 0,
      hp: cfg.maxHp,
      maxHp: cfg.maxHp,
      mood: 'chase',
      taskDone: false,
      defeated: false,
      stateTimer: 0,
      stunTimer: 0,
      hitFlashTimer: 0,
      dialogue: cfg.dialogues.angry[0],
      dialogueTimer: 3.5,
      alertLevel: 1,
    };
  });
}

export function createInitialMissions(): MissionProgress[] {
  return MISSIONS.map((m) => ({
    id: m.id,
    progress: 0,
    completed: false,
  }));
}

/**
 * Returns the closest active pursuing teacher to the player (used for HUD bar & blaster aim assist).
 */
export function getActiveAngryTeacher(
  teachers: TeacherState[],
  playerX = 0,
  playerZ = 0,
): TeacherState | null {
  let best: TeacherState | null = null;
  let bestDist = Infinity;
  for (const t of teachers) {
    if (t.defeated) continue;
    const d = Math.hypot(t.x - playerX, t.z - playerZ);
    if (d < bestDist) {
      bestDist = d;
      best = t;
    }
  }
  return best;
}

/**
 * Triggers an optional bonus prank inside a teacher's detached classroom.
 * No lock/block against other teachers — players can do these anytime!
 */
export function triggerRoomTask(
  teachers: TeacherState[],
  teacherId: TeacherId,
): { ok: boolean; reason?: 'done' | 'missing'; teacher?: TeacherState } {
  const teacher = teachers.find((t) => t.id === teacherId);
  if (!teacher) return { ok: false, reason: 'missing' };
  if (teacher.taskDone) return { ok: false, reason: 'done' };

  const cfg = TEACHER_CONFIGS.find((c) => c.id === teacherId)!;
  teacher.taskDone = true;
  if (!teacher.defeated) {
    teacher.mood = 'chase';
    teacher.alertLevel = 1;
    teacher.dialogue = cfg.dialogues.angry[0];
    teacher.dialogueTimer = 4.0;
  }
  return { ok: true, teacher };
}

export function cyclePerspective(current: CameraPerspective): CameraPerspective {
  if (current === 'third') return 'first';
  if (current === 'first') return 'second';
  return 'third';
}

export interface CameraPose {
  px: number;
  py: number;
  pz: number;
  lx: number;
  ly: number;
  lz: number;
  hidePlayerBody: boolean;
}

/**
 * Pure camera pose calculator supporting true 1st-person, 2nd-person (front-facing),
 * and 3rd-person (behind player) perspectives.
 */
export function computeCameraPose(
  player: Pick<PlayerState, 'x' | 'y' | 'z'>,
  cameraYaw: number,
  cameraPitch: number,
  perspective: CameraPerspective,
): CameraPose {
  const sinY = Math.sin(cameraYaw);
  const cosY = Math.cos(cameraYaw);

  if (perspective === 'first') {
    const eyeY = player.y + 1.58;
    const lookDist = 16;
    const fpPitch = Math.max(-0.55, Math.min(0.65, cameraPitch - 0.19));
    const cosP = Math.cos(fpPitch);
    return {
      px: player.x - sinY * 0.18,
      py: eyeY,
      pz: player.z - cosY * 0.18,
      lx: player.x - sinY * cosP * lookDist,
      ly: eyeY - Math.sin(fpPitch) * lookDist,
      lz: player.z - cosY * cosP * lookDist,
      hidePlayerBody: true,
    };
  }

  if (perspective === 'second') {
    // 2nd Person: cinematic front-facing camera looking BACK at the student & pursuing teachers behind them
    const dist = 8.4;
    const height = 2.8 + Math.max(0, cameraPitch * 4.5);
    return {
      px: player.x - sinY * dist,
      py: Math.max(1.25, player.y + height),
      pz: player.z - cosY * dist,
      lx: player.x,
      ly: player.y + 1.35,
      lz: player.z,
      hidePlayerBody: false,
    };
  }

  // 3rd Person (default): behind player looking forward
  const dist = 9.8;
  const height = 3.2 + cameraPitch * 5.2;
  return {
    px: player.x + sinY * dist,
    py: Math.max(1.3, player.y + height),
    pz: player.z + cosY * dist,
    lx: player.x,
    ly: player.y + 1.55,
    lz: player.z,
    hidePlayerBody: false,
  };
}

export function distanceXZ(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

export function distance3D(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): number {
  return Math.hypot(ax - bx, ay - by, az - bz);
}

export function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function lerpAngle(current: number, target: number, alpha: number): number {
  const diff = normalizeAngle(target - current);
  return current + diff * Math.min(1, Math.max(0, alpha));
}

export function resolveHorizontalCollision(
  player: Pick<PlayerState, 'x' | 'y' | 'z'>,
  colliders: AABB[],
  radius = PLAYER_RADIUS,
  height = PLAYER_HEIGHT,
): { x: number; z: number; hitWall: boolean; climbable: boolean } {
  let x = Math.max(-WORLD_HALF + radius, Math.min(WORLD_HALF - radius, player.x));
  let z = Math.max(-WORLD_HALF + radius, Math.min(WORLD_HALF - radius, player.z));
  let hitWall = false;
  let climbable = false;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (player.y + height <= c.minY + 0.05 || player.y >= c.maxY - 0.08) continue;

    const closestX = Math.max(c.minX, Math.min(x, c.maxX));
    const closestZ = Math.max(c.minZ, Math.min(z, c.maxZ));
    const dx = x - closestX;
    const dz = z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      hitWall = true;
      if (c.climbable) climbable = true;

      if (distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        x += (dx / dist) * push;
        z += (dz / dist) * push;
      } else {
        const penLeft = Math.abs(x - c.minX);
        const penRight = Math.abs(c.maxX - x);
        const penFront = Math.abs(c.maxZ - z);
        const penBack = Math.abs(z - c.minZ);
        const minPen = Math.min(penLeft, penRight, penFront, penBack);
        if (minPen === penLeft) x = c.minX - radius;
        else if (minPen === penRight) x = c.maxX + radius;
        else if (minPen === penBack) z = c.minZ - radius;
        else z = c.maxZ + radius;
      }
    }
  }

  return { x, z, hitWall, climbable };
}

export function findFloorHeight(
  x: number,
  currentY: number,
  z: number,
  colliders: AABB[],
  radius = PLAYER_RADIUS * 0.72,
): number {
  let floorY = 0;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) {
      if (c.maxY <= currentY + 0.55 && c.maxY > floorY) {
        floorY = c.maxY;
      }
    }
  }
  return floorY;
}

export function stepPlayerPhysics(
  player: PlayerState,
  input: MoveInput,
  dt: number,
  colliders: AABB[],
  unlockedPowers: { teleport: boolean } = { teleport: true },
): PlayerStepEvents {
  const safeDt = Math.min(Math.max(dt, 0), 0.05);
  const events: PlayerStepEvents = {
    jumped: false,
    doubleJumped: false,
    landed: false,
    teleported: false,
    speedActivated: false,
    invisibleActivated: false,
    flyToggled: false,
    hitWall: false,
  };

  player.speedCooldown = Math.max(0, player.speedCooldown - safeDt);
  player.invisibleCooldown = Math.max(0, player.invisibleCooldown - safeDt);
  player.teleportCooldown = Math.max(0, player.teleportCooldown - safeDt);
  player.speedBoostTimer = Math.max(0, player.speedBoostTimer - safeDt);
  player.invisibleTimer = Math.max(0, player.invisibleTimer - safeDt);
  player.hurtTimer = Math.max(0, player.hurtTimer - safeDt);
  player.invulnTimer = Math.max(0, player.invulnTimer - safeDt);
  player.fireCooldown = Math.max(0, player.fireCooldown - safeDt);

  if (player.reloadTimer > 0) {
    player.reloadTimer = Math.max(0, player.reloadTimer - safeDt);
    if (player.reloadTimer <= 0) {
      player.ammo = player.maxAmmo;
    }
  }

  if (player.invisibleTimer <= 0) player.invisible = false;

  const squashRate = 1 - Math.exp(-12 * safeDt);
  player.squashX += (1 - player.squashX) * squashRate;
  player.squashY += (1 - player.squashY) * squashRate;

  if (player.hiding) {
    player.vx = 0;
    player.vy = 0;
    player.vz = 0;
    player.stamina = Math.min(player.maxStamina, player.stamina + 18 * safeDt);
    if (
      Math.abs(input.forward) > 0.25 ||
      Math.abs(input.strafe) > 0.25 ||
      input.jumpPressed ||
      input.flyPressed ||
      input.firePressed
    ) {
      player.hiding = false;
      player.hidingSpotId = null;
    } else {
      return events;
    }
  }

  if (input.flyPressed && (player.flying || player.stamina >= 12)) {
    player.flying = !player.flying;
    events.flyToggled = true;
    if (player.flying) {
      player.grounded = false;
      player.vy = Math.max(player.vy, 5.2);
      player.squashX = 0.88;
      player.squashY = 1.14;
    }
  }

  if (input.speedPressed && player.speedCooldown <= 0 && player.stamina >= 18) {
    player.speedBoostTimer = 3.2;
    player.speedCooldown = 6.0;
    player.stamina = Math.max(0, player.stamina - 16);
    events.speedActivated = true;
  }

  if (input.invisiblePressed && player.invisibleCooldown <= 0 && player.stamina >= 20) {
    player.invisible = true;
    player.invisibleTimer = 5.0;
    player.invisibleCooldown = 14.0;
    player.stamina = Math.max(0, player.stamina - 18);
    events.invisibleActivated = true;
  }

  if (input.teleportPressed && unlockedPowers.teleport && player.teleportCooldown <= 0 && player.stamina >= 15) {
    const dirX = -Math.sin(player.yaw);
    const dirZ = -Math.cos(player.yaw);
    const destX = player.x + dirX * 14;
    const destZ = player.z + dirZ * 14;
    const resolved = resolveHorizontalCollision({ x: destX, y: player.y + 0.5, z: destZ }, colliders);
    player.x = resolved.x;
    player.z = resolved.z;
    const floor = findFloorHeight(player.x, player.y + 2, player.z, colliders);
    player.y = Math.max(player.y, floor);
    player.teleportCooldown = 10.0;
    player.stamina = Math.max(0, player.stamina - 15);
    events.teleported = true;
  }

  const fwdX = -Math.sin(input.cameraYaw);
  const fwdZ = -Math.cos(input.cameraYaw);
  const rightX = Math.cos(input.cameraYaw);
  const rightZ = -Math.sin(input.cameraYaw);

  let wishX = fwdX * input.forward + rightX * input.strafe;
  let wishZ = fwdZ * input.forward + rightZ * input.strafe;
  const wishMag = Math.hypot(wishX, wishZ);
  if (wishMag > 1) {
    wishX /= wishMag;
    wishZ /= wishMag;
  }

  const wantsRun = input.runHeld && wishMag > 0.1 && player.stamina > 2;
  player.running = wantsRun || player.speedBoostTimer > 0;

  let targetSpeed = WALK_SPEED;
  if (player.speedBoostTimer > 0) targetSpeed = SUPER_SPEED;
  else if (player.flying) targetSpeed = wantsRun ? FLY_SPEED * 1.3 : FLY_SPEED;
  else if (wantsRun) targetSpeed = RUN_SPEED;

  const accel = player.flying ? 7.5 : player.grounded ? 14 : 6.5;
  const blend = 1 - Math.exp(-accel * safeDt);
  player.vx += (wishX * targetSpeed - player.vx) * blend;
  player.vz += (wishZ * targetSpeed - player.vz) * blend;

  const hSpeed = Math.hypot(player.vx, player.vz);
  if (hSpeed > 0.4) {
    const targetYaw = Math.atan2(-player.vx, -player.vz);
    player.yaw = lerpAngle(player.yaw, targetYaw, 1 - Math.exp(-12 * safeDt));
  }

  if (input.jumpPressed) player.jumpBufferTimer = 0.14;
  else player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - safeDt);

  if (player.grounded) {
    player.coyoteTimer = 0.11;
    player.jumpsLeft = 2;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - safeDt);
  }

  if (player.flying) {
    let targetVy = 0;
    if (input.ascendHeld || input.jumpHeld) targetVy = FLY_CLIMB_SPEED;
    else if (input.descendHeld) targetVy = -FLY_CLIMB_SPEED;
    else targetVy = Math.sin(Date.now() * 0.004) * 0.2;

    player.vy += (targetVy - player.vy) * (1 - Math.exp(-8 * safeDt));
    const drain = (input.ascendHeld || input.jumpHeld ? 8.5 : 3.6) + (wantsRun ? 4.5 : 0);
    player.stamina = Math.max(0, player.stamina - drain * safeDt);
    if (player.stamina <= 0.1) player.flying = false;
  } else {
    if (player.jumpBufferTimer > 0) {
      if (player.coyoteTimer > 0 || player.grounded) {
        player.vy = JUMP_SPEED;
        player.grounded = false;
        player.coyoteTimer = 0;
        player.jumpBufferTimer = 0;
        player.jumpsLeft = 1;
        player.squashX = 0.86;
        player.squashY = 1.16;
        events.jumped = true;
      } else if (player.jumpsLeft > 0) {
        player.vy = DOUBLE_JUMP_SPEED;
        player.jumpBufferTimer = 0;
        player.jumpsLeft -= 1;
        player.squashX = 0.84;
        player.squashY = 1.18;
        events.doubleJumped = true;
      }
    }

    if (player.onWall && input.forward > 0.25 && (input.jumpHeld || player.climbing)) {
      player.climbing = true;
      player.vy = CLIMB_SPEED;
    } else {
      player.climbing = false;
      player.vy -= GRAVITY * safeDt;
    }

    if (!input.jumpHeld && player.vy > 4.5 && !player.climbing) {
      player.vy -= GRAVITY * 0.85 * safeDt;
    }

    if (wantsRun && hSpeed > 2) {
      player.stamina = Math.max(0, player.stamina - 10 * safeDt);
    } else {
      player.stamina = Math.min(player.maxStamina, player.stamina + (player.grounded ? 24 : 9) * safeDt);
    }
  }

  player.x += player.vx * safeDt;
  player.z += player.vz * safeDt;
  const col = resolveHorizontalCollision(player, colliders);
  player.x = col.x;
  player.z = col.z;
  player.onWall = col.climbable;
  events.hitWall = col.hitWall;

  const wasGrounded = player.grounded;
  player.y += player.vy * safeDt;

  const floorY = findFloorHeight(player.x, player.y, player.z, colliders);
  if (player.y <= floorY) {
    player.y = floorY;
    if (!wasGrounded && player.vy < -5) {
      player.squashX = 1.2;
      player.squashY = 0.8;
      events.landed = true;
    }
    player.vy = 0;
    player.grounded = true;
    if (player.flying && input.descendHeld) {
      player.flying = false;
    }
  } else {
    player.grounded = false;
  }

  const maxSkyY = ROOF_Y + 26;
  if (player.y > maxSkyY) {
    player.y = maxSkyY;
    player.vy = Math.min(0, player.vy);
  }

  if (player.grounded && hSpeed > 0.25) {
    player.walkCycle += hSpeed * safeDt * 1.65;
  }

  return events;
}

/**
 * Fires a non-lethal Stun Blaster energy bolt.
 * Smoothly snaps aim toward the active angry teacher if they are nearby and ahead.
 */
export function fireBlaster(
  player: PlayerState,
  cameraYaw: number,
  activeTeacher: TeacherState | null,
  nextId: number,
): ProjectileState | null {
  if (player.fireCooldown > 0 || player.reloadTimer > 0) return null;
  if (player.ammo <= 0) {
    player.reloadTimer = BLASTER_RELOAD_TIME;
    return null;
  }

  player.ammo -= 1;
  player.fireCooldown = BLASTER_FIRE_COOLDOWN;
  if (player.ammo <= 0) {
    player.reloadTimer = BLASTER_RELOAD_TIME;
  }

  const originX = player.x;
  const originY = player.y + 1.28;
  const originZ = player.z;

  // Base forward direction from camera yaw
  let dx = -Math.sin(cameraYaw);
  let dy = 0;
  let dz = -Math.cos(cameraYaw);

  // Friendly aim assist toward the active angry teacher within 34m and ~60° cone
  if (activeTeacher && !activeTeacher.defeated) {
    const tx = activeTeacher.x - originX;
    const ty = activeTeacher.y + 1.2 - originY;
    const tz = activeTeacher.z - originZ;
    const dist = Math.hypot(tx, ty, tz);
    if (dist > 0.5 && dist < 34) {
      const horizLen = Math.max(0.01, Math.hypot(tx, tz));
      const dot = (tx / horizLen) * dx + (tz / horizLen) * dz;
      if (dot > 0.35) {
        dx = tx / dist;
        dy = ty / dist;
        dz = tz / dist;
        player.yaw = Math.atan2(-dx, -dz);
      }
    }
  }

  return {
    id: nextId,
    x: originX + dx * 0.85,
    y: originY,
    z: originZ + dz * 0.85,
    vx: dx * BLASTER_SPEED,
    vy: dy * BLASTER_SPEED,
    vz: dz * BLASTER_SPEED,
    life: 1.15,
    damage: BLASTER_DAMAGE,
  };
}

export function applyBlasterHit(
  teacher: TeacherState,
  config: TeacherConfig,
  damage: number,
): { defeatedNow: boolean } {
  if (teacher.defeated) return { defeatedNow: false };
  teacher.hp = Math.max(0, teacher.hp - damage);
  teacher.hitFlashTimer = 0.22;
  teacher.stunTimer = Math.max(teacher.stunTimer, 0.16);
  if (teacher.hp <= 0) {
    teacher.defeated = true;
    teacher.mood = 'defeated';
    teacher.dialogue = config.dialogues.defeated;
    teacher.dialogueTimer = 4.0;
    return { defeatedNow: true };
  }
  const hitLines = config.dialogues.hit;
  teacher.dialogue = hitLines[Math.floor(teacher.stateTimer * 2) % hitLines.length];
  teacher.dialogueTimer = 2.0;
  return { defeatedNow: false };
}

export function getZoneName(x: number, y: number, z: number): string {
  if (y >= ROOF_Y - 0.8 && x >= -31 && x <= 31 && z >= -65 && z <= -35) {
    return 'Main Block Rooftop';
  }
  let bestName = 'Campus Grounds';
  let bestDist = Infinity;
  for (let i = 0; i < ZONES.length; i++) {
    const zone = ZONES[i];
    if (zone.y !== undefined && Math.abs(y - zone.y) > 4.5) continue;
    const d = distanceXZ(x, z, zone.x, zone.z);
    if (d <= zone.radius && d < bestDist) {
      bestDist = d;
      bestName = zone.name;
    }
  }
  return bestName;
}

/**
 * Steps a single teacher's AI:
 * - NO timer and NO task required: every undefeated teacher immediately comes after the student!
 * - Slides smoothly around detached building walls when blocked.
 * - Speed stays fair across all 5 while power (HP & damage) scales up sharply.
 */
export function stepTeacherAI(
  teacher: TeacherState,
  config: TeacherConfig,
  player: PlayerState,
  dt: number,
  colliders: AABB[],
): TeacherStepResult {
  const safeDt = Math.min(Math.max(dt, 0), 0.05);
  const res: TeacherStepResult = {
    caughtPlayer: false,
    foundHidden: false,
    startedChase: false,
  };

  teacher.dialogueTimer = Math.max(0, teacher.dialogueTimer - safeDt);
  teacher.hitFlashTimer = Math.max(0, teacher.hitFlashTimer - safeDt);
  teacher.stateTimer += safeDt;

  if (teacher.defeated) {
    teacher.mood = 'defeated';
    return res;
  }

  if (teacher.stunTimer > 0) {
    teacher.stunTimer = Math.max(0, teacher.stunTimer - safeDt);
    teacher.mood = 'stunned';
    return res;
  }

  const dist = distanceXZ(teacher.x, teacher.z, player.x, player.z);
  const dy = Math.abs(player.y - teacher.y);
  const canReachHeight = dy < 3.4;

  // Handle hidden/invisible detection (Shinde Madam has best radar!)
  if (player.hiding || player.invisible) {
    if (dist <= config.detectHiddenRange && config.detectHiddenRange > 0) {
      res.foundHidden = true;
      player.hiding = false;
      player.hidingSpotId = null;
      if (config.id === 'shinde') {
        player.invisible = false;
        player.invisibleTimer = 0;
      }
      teacher.dialogue = config.dialogues.hiddenFound;
      teacher.dialogueTimer = 3.0;
    } else {
      teacher.mood = 'detecting';
      teacher.yaw += safeDt * 2.2;
      return res;
    }
  }

  teacher.mood = 'chase';
  const moveSpeed = config.speedChase;

  const dx = player.x - teacher.x;
  const dz = player.z - teacher.z;
  const len = Math.hypot(dx, dz);
  if (len > 0.25) {
    const nx = dx / len;
    const nz = dz / len;
    const prevX = teacher.x;
    const prevZ = teacher.z;
    teacher.x += nx * moveSpeed * safeDt;
    teacher.z += nz * moveSpeed * safeDt;

    const resolved = resolveHorizontalCollision(teacher, colliders, 0.56, 1.9);
    teacher.x = resolved.x;
    teacher.z = resolved.z;

    // Gentle wall-slide tangent nudge if blocked by a detached classroom wall
    const movedDist = Math.hypot(teacher.x - prevX, teacher.z - prevZ);
    if (resolved.hitWall && movedDist < moveSpeed * safeDt * 0.4) {
      const sign = teacher.id === 'sawant' || teacher.id === 'sable' ? 1 : -1;
      const sx = -nz * sign;
      const sz = nx * sign;
      teacher.x += sx * moveSpeed * safeDt * 0.85;
      teacher.z += sz * moveSpeed * safeDt * 0.85;
      const r2 = resolveHorizontalCollision(teacher, colliders, 0.56, 1.9);
      teacher.x = r2.x;
      teacher.z = r2.z;
    }

    const targetYaw = Math.atan2(nx, nz);
    teacher.yaw = lerpAngle(teacher.yaw, targetYaw, 1 - Math.exp(-8.5 * safeDt));
  }

  if (canReachHeight && !player.hiding && player.invulnTimer <= 0 && dist <= config.catchRange) {
    teacher.dialogue = config.dialogues.caught;
    teacher.dialogueTimer = 2.8;
    teacher.stunTimer = 1.15;
    res.caughtPlayer = true;
  }

  return res;
}

export function applyTeacherCatch(player: PlayerState, config: TeacherConfig, teacher: TeacherState): boolean {
  player.health = Math.max(0, player.health - config.damage);
  player.hurtTimer = 0.4;
  player.invulnTimer = 1.85;
  const dx = player.x - teacher.x;
  const dz = player.z - teacher.z;
  const len = Math.max(0.01, Math.hypot(dx, dz));
  player.vx = (dx / len) * 14;
  player.vz = (dz / len) * 14;
  player.vy = 6.2;
  player.grounded = false;
  return player.health <= 0;
}

export function updateMissionsState(
  missions: MissionProgress[],
  stats: {
    scoutedZonesCount: number;
    tasksDoneCount: number;
    defeatedIds: TeacherId[];
    finalExitTriggered: boolean;
  },
): MissionId[] {
  const newlyCompleted: MissionId[] = [];
  const complete = (m: MissionProgress, val: number) => {
    const def = MISSIONS.find((d) => d.id === m.id)!;
    m.progress = Math.min(def.target, Math.max(m.progress, val));
    if (!m.completed && m.progress >= def.target) {
      m.completed = true;
      newlyCompleted.push(m.id);
    }
  };

  const defeatedCount = stats.defeatedIds.length;

  for (const m of missions) {
    if (m.completed && m.id !== 'final_escape') continue;
    switch (m.id) {
      case 'scout_school':
        complete(m, stats.scoutedZonesCount);
        break;
      case 'complete_tasks':
        complete(m, stats.tasksDoneCount);
        break;
      case 'defeat_sawant':
        if (stats.defeatedIds.includes('sawant')) complete(m, 1);
        break;
      case 'defeat_all_teachers':
        complete(m, defeatedCount);
        break;
      case 'defeat_patil':
        if (stats.defeatedIds.includes('patil')) complete(m, 1);
        break;
      case 'final_escape':
        if (defeatedCount >= TEACHER_CONFIGS.length && stats.finalExitTriggered) {
          complete(m, 1);
        }
        break;
    }
  }

  return newlyCompleted;
}

export function isExitReady(teachers: TeacherState[]): boolean {
  return teachers.every((t) => t.defeated);
}

export { ROOFTOP_PAD, SECRET_EXIT_POS };
