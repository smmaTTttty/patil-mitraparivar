import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBlasterHit,
  applyTeacherCatch,
  computeCameraPose,
  createInitialMissions,
  createInitialPlayer,
  createInitialTeachers,
  cyclePerspective,
  fireBlaster,
  getActiveAngryTeacher,
  isExitReady,
  stepPlayerPhysics,
  stepTeacherAI,
  triggerRoomTask,
  updateMissionsState,
} from './rules.ts';
import { TEACHER_CONFIGS, WORLD_HALF } from './types.ts';
import { CAMPUS_COLLIDERS } from './worldData.ts';

test('big school campus has unique entrance directions for detached classrooms', () => {
  assert.ok(WORLD_HALF >= 120);
  const facings = new Set(TEACHER_CONFIGS.map((c) => c.entranceFacing));
  assert.ok(facings.size >= 3);
  // Every entrance is unique in world position
  const keys = new Set(TEACHER_CONFIGS.map((c) => `${c.entrancePos.x},${c.entrancePos.z}`));
  assert.equal(keys.size, TEACHER_CONFIGS.length);
});

test('all teachers actively pursue IMMEDIATELY without any timer or task gate', () => {
  const player = createInitialPlayer();
  const teachers = createInitialTeachers();
  for (const t of teachers) {
    assert.equal(t.mood, 'chase');
    assert.equal(t.defeated, false);
  }
  const patil = teachers.find((t) => t.id === 'patil')!;
  const patilCfg = TEACHER_CONFIGS.find((c) => c.id === 'patil')!;
  const startDist = Math.hypot(player.x - patil.x, player.z - patil.z);
  stepTeacherAI(patil, patilCfg, player, 0.05, CAMPUS_COLLIDERS);
  const afterDist = Math.hypot(player.x - patil.x, player.z - patil.z);
  assert.ok(afterDist < startDist, 'teacher must actively close distance immediately');
});

test('optional classroom pranks are not locked behind another teacher', () => {
  const teachers = createInitialTeachers();
  assert.equal(triggerRoomTask(teachers, 'sawant').ok, true);
  assert.equal(triggerRoomTask(teachers, 'shinde').ok, true);
  assert.equal(triggerRoomTask(teachers, 'sawant').ok, false);
});

test('teacher power scales up across rooms while chase speed stays fair', () => {
  const sawant = TEACHER_CONFIGS.find((t) => t.id === 'sawant')!;
  const patil = TEACHER_CONFIGS.find((t) => t.id === 'patil')!;
  assert.equal(sawant.name, 'काळ्या सावंत');
  assert.equal(patil.name, 'DoraemonPatil');
  for (const cfg of TEACHER_CONFIGS) {
    assert.ok(cfg.powerTitle.trim().length > 0);
    assert.ok(cfg.powerDesc.trim().length > 0);
  }
  assert.ok(patil.maxHp > sawant.maxHp * 2.5);
  assert.ok(patil.damage > sawant.damage * 2);
  assert.ok(Math.abs(patil.speedChase - sawant.speedChase) <= 0.8);

  const player = createInitialPlayer();
  const teachers = createInitialTeachers();
  const sawantState = teachers.find((t) => t.id === 'sawant')!;
  applyTeacherCatch(player, sawant, sawantState);
  assert.equal(player.health, 100 - sawant.damage);
});

test('1st, 2nd, and 3rd person perspective switcher produces distinct camera poses', () => {
  const player = { x: 0, y: 0, z: 20 };
  const third = computeCameraPose(player, 0, 0.2, 'third');
  const first = computeCameraPose(player, 0, 0.2, 'first');
  const second = computeCameraPose(player, 0, 0.2, 'second');

  // Third person sits behind (+Z relative to facing -Z) and shows body
  assert.ok(third.pz > player.z);
  assert.equal(third.hidePlayerBody, false);

  // First person sits at eye height inside player and hides body
  assert.ok(Math.abs(first.py - 1.58) < 0.05);
  assert.equal(first.hidePlayerBody, true);
  assert.ok(first.lz < player.z);

  // Second person sits IN FRONT (-Z) looking BACK at the student
  assert.ok(second.pz < player.z);
  assert.equal(second.lz, player.z);
  assert.equal(second.hidePlayerBody, false);

  assert.equal(cyclePerspective('third'), 'first');
  assert.equal(cyclePerspective('first'), 'second');
  assert.equal(cyclePerspective('second'), 'third');
});

test('Stun Blaster fires, defeats nearest pursuing teacher, and unlocks final escape', () => {
  const player = createInitialPlayer();
  const teachers = createInitialTeachers();
  const sawantState = teachers.find((t) => t.id === 'sawant')!;
  const sawantCfg = TEACHER_CONFIGS.find((c) => c.id === 'sawant')!;

  sawantState.x = player.x;
  sawantState.z = player.z - 8;

  const nearest = getActiveAngryTeacher(teachers, player.x, player.z);
  assert.equal(nearest?.id, 'sawant');

  const bolt = fireBlaster(player, 0, nearest, 1);
  assert.ok(bolt);
  assert.equal(player.ammo, player.maxAmmo - 1);

  let defeatedNow = false;
  for (let i = 0; i < 6; i++) {
    const hit = applyBlasterHit(sawantState, sawantCfg, 25);
    if (hit.defeatedNow) defeatedNow = true;
  }
  assert.equal(defeatedNow, true);
  assert.equal(isExitReady(teachers), false);
  for (const t of teachers) t.defeated = true;
  assert.equal(isExitReady(teachers), true);

  const missions = createInitialMissions();
  const done = updateMissionsState(missions, {
    scoutedZonesCount: 3,
    tasksDoneCount: 5,
    defeatedIds: ['sawant', 'shinde', 'rote', 'sable', 'patil'],
    finalExitTriggered: true,
  });
  assert.ok(done.includes('scout_school'));
  assert.ok(done.includes('defeat_all_teachers'));
  assert.ok(done.includes('defeat_patil'));
  assert.ok(done.includes('final_escape'));

  stepPlayerPhysics(
    player,
    {
      forward: 0,
      strafe: 0,
      cameraYaw: 0,
      jumpPressed: false,
      jumpHeld: true,
      flyPressed: true,
      ascendHeld: true,
      descendHeld: false,
      runHeld: false,
      hidePressed: false,
      speedPressed: false,
      invisiblePressed: false,
      teleportPressed: false,
      firePressed: false,
    },
    0.05,
    CAMPUS_COLLIDERS,
  );
  assert.equal(player.flying, true);
});
