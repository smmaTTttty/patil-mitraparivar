import * as THREE from 'three';
import type {
  CameraPerspective,
  GamePhase,
  GameSettings,
  HudSnapshot,
  MissionId,
  MissionProgress,
  PlayerState,
  ProjectileState,
  RemotePlayer,
  RoomTaskView,
  TeacherId,
  TeacherState,
} from './types';
import {
  MISSIONS,
  ROOF_Y,
  SKINS,
  TEACHER_CONFIGS,
} from './types';
import {
  applyBlasterHit,
  applyTeacherCatch,
  computeCameraPose,
  createInitialMissions,
  createInitialPlayer,
  createInitialTeachers,
  cyclePerspective,
  distance3D,
  distanceXZ,
  fireBlaster,
  getActiveAngryTeacher,
  getZoneName,
  isExitReady,
  stepPlayerPhysics,
  stepTeacherAI,
  triggerRoomTask,
  updateMissionsState,
} from './rules';
import type { MoveInput } from './rules';
import {
  CAMPUS_COLLIDERS,
  generateCoins,
  HIDING_SPOTS,
  POWERUPS,
  ROOFTOP_PAD,
  SECRET_EXIT_POS,
} from './worldData';
import { createProceduralTextures } from './textures';
import type { ProceduralTextureSet } from './textures';
import { buildSchoolWorld } from './world';
import type { WorldRefs } from './world';
import { createStudentModel, createTeacherModel } from './models';
import type { CharacterRig, TeacherRig } from './models';
import { SoundEngine } from './audio';

export interface TouchInputState {
  moveX: number;
  moveY: number;
  runHeld: boolean;
  jumpHeld: boolean;
  descendHeld: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onMissionComplete: (missionId: MissionId, reward: number) => void;
  onCoinsCollected: (amount: number) => void;
  onGameEnd: (victory: boolean, score: number, runCoins: number, runTimeSec: number) => void;
  onBroadcastEvent: (text: string) => void;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

const INTRO_STEP_DURATION = 2.8;
const INTRO_TOTAL_STEPS = 1 + TEACHER_CONFIGS.length; // 1 Bunking scene + 5 teacher power spotlights
const INTRO_DURATION = INTRO_STEP_DURATION * INTRO_TOTAL_STEPS;

export class SchoolGameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private world: WorldRefs;
  private sound = new SoundEngine();

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;
  private rainGroup: THREE.Group;
  private rainPositions: Float32Array;
  private rainGeo: THREE.BufferGeometry;

  private studentRig: CharacterRig;
  private teacherRigs = new Map<TeacherId, TeacherRig>();
  private remoteRigs = new Map<string, { rig: CharacterRig; target: RemotePlayer }>();
  private projectileMeshes = new Map<number, THREE.Mesh>();
  private projectileGeo = new THREE.SphereGeometry(0.18, 10, 8);
  private projectileMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  private particlePool: Particle[] = [];
  private particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  private particlesGroup = new THREE.Group();

  private player: PlayerState;
  private teachers: TeacherState[];
  private missions: MissionProgress[];
  private activeMissionId: MissionId = 'scout_school';
  private coinsList = generateCoins();
  private collectedCoins = new Set<string>();
  private collectedPowerups = new Set<string>();
  private scoutedZones = new Set<string>();
  private projectiles: ProjectileState[] = [];
  private nextProjectileId = 1;
  private flashTimer = 0;

  private phase: GamePhase = 'title';
  private introTime = 0;
  private victory = false;
  private endReason = '';
  private runCoins = 0;
  private runTimeSec = 0;
  private settings: GameSettings;
  private selectedSkinId: string;
  private unlockedPowers: { teleport: boolean };
  private callbacks: EngineCallbacks;

  private keys = new Set<string>();
  private touch: TouchInputState = {
    moveX: 0,
    moveY: 0,
    runHeld: false,
    jumpHeld: false,
    descendHeld: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
  };
  private queuedJump = false;
  private queuedFly = false;
  private queuedHide = false;
  private queuedSpeed = false;
  private queuedInvis = false;
  private queuedTeleport = false;
  private queuedInteract = false;
  private queuedFire = false;

  private cameraYaw = 0;
  private cameraPitch = 0.24;
  private isDraggingCamera = false;
  private lastPointer = { x: 0, y: 0 };
  private pointerDownPos = { x: 0, y: 0 };
  private spectatingTargetId: string | null = null;

  private elapsed = 0;
  private hudEmitAccum = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private toastText = '';
  private toastTimer = 0;
  private isSoftwareGl = false;
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    selectedSkinId: string,
    unlockedPowers: { teleport: boolean },
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.settings = { ...initialSettings };
    this.selectedSkinId = selectedSkinId;
    this.unlockedPowers = { ...unlockedPowers };
    this.callbacks = callbacks;

    this.sound.configure(this.settings.muted, this.settings.musicVolume, this.settings.sfxVolume);

    // Detect software WebGL (SwiftShader) so headless environments remain silky responsive
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    const rendererInfo = gl?.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = rendererInfo ? String(gl?.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL)) : '';
    this.isSoftwareGl = /swiftshader|llvmpipe|software/i.test(rendererStr);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x6fa8dc);
    this.fog = new THREE.FogExp2(0x9bc4e8, 0.0024);
    this.scene.fog = this.fog;

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.2, 640);

    // Realistic three-point daylight rig scaled for the huge 240x240m campus
    this.hemiLight = new THREE.HemisphereLight(0xcfe4fa, 0x6f7354, 1.08);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 2.05);
    this.sunLight.position.set(85, 110, 75);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 360;
    const sc = 115;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0x93c5fd, 0.55);
    this.fillLight.position.set(-34, 24, -26);
    this.scene.add(this.fillLight);

    this.textures = createProceduralTextures(this.renderer);
    this.world = buildSchoolWorld(this.textures);
    this.scene.add(this.world.group);

    // Populate coins
    const { coinGeo, coinMat } = this.world.group.userData as {
      coinGeo: THREE.BufferGeometry;
      coinMat: THREE.Material;
    };
    for (const c of this.coinsList) {
      const m = new THREE.Mesh(coinGeo, coinMat);
      m.position.set(c.x, c.y, c.z);
      m.rotation.x = Math.PI / 2;
      this.world.group.add(m);
      this.world.coinMeshes.set(c.id, m);
    }

    // Rain particle system
    this.rainGroup = new THREE.Group();
    const rainCount = 420;
    this.rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 90;
      this.rainPositions[i * 3 + 1] = Math.random() * 42;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainPts = new THREE.Points(
      this.rainGeo,
      new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.2, transparent: true, opacity: 0.6 }),
    );
    this.rainGroup.add(rainPts);
    this.rainGroup.visible = false;
    this.scene.add(this.rainGroup);

    this.scene.add(this.particlesGroup);

    this.player = createInitialPlayer();
    this.teachers = createInitialTeachers();
    this.missions = createInitialMissions();

    const skin = SKINS.find((s) => s.id === this.selectedSkinId) || SKINS[0];
    this.studentRig = createStudentModel(skin, this.textures.contactShadow);
    this.scene.add(this.studentRig.root);

    for (const cfg of TEACHER_CONFIGS) {
      const rig = createTeacherModel(cfg, this.textures.contactShadow);
      this.teacherRigs.set(cfg.id, rig);
      this.scene.add(rig.root);
    }

    this.applyAtmosphere();
    this.bindEvents();
    this.syncDocumentState();
    this.emitHud();

    this.lastFrameMs = performance.now();
    this.scheduleNextFrame();
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.rafId = window.setTimeout(() => {
        if (!this.disposed) this.loop(performance.now());
      }, 95);
    } else {
      this.rafId = requestAnimationFrame((now) => this.loop(now));
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.touch.jumpHeld = false;
    this.touch.descendHeld = false;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    this.sound.unlock();

    if (this.phase === 'intro') {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        this.skipIntro();
      }
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.phase === 'playing') this.setPhase('paused');
      else if (this.phase === 'paused') this.setPhase('playing');
      return;
    }

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }

    const firstPress = !this.keys.has(e.code);
    this.keys.add(e.code);

    if (!firstPress || this.phase !== 'playing') return;

    if (e.code === 'Space') this.queuedJump = true;
    else if (e.code === 'KeyF') this.queuedFly = true;
    else if (e.code === 'KeyH') this.queuedHide = true;
    else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.queuedSpeed = true;
    else if (e.code === 'KeyQ') this.queuedInvis = true;
    else if (e.code === 'KeyT') this.queuedTeleport = true;
    else if (e.code === 'KeyE') this.queuedInteract = true;
    else if (e.code === 'KeyG') this.queuedFire = true;
    else if (e.code === 'KeyV') this.cycleCameraPerspective();
    else if (e.code === 'KeyR' && this.player.ammo < this.player.maxAmmo && this.player.reloadTimer <= 0) {
      this.player.reloadTimer = 1.1;
      this.showToast('Reloading Stun Blaster...');
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    this.isDraggingCamera = true;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.isDraggingCamera || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    const sens = 0.0055 * this.settings.sensitivity;
    this.cameraYaw -= dx * sens;
    this.cameraPitch = Math.max(-0.22, Math.min(0.85, this.cameraPitch + dy * sens));
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!this.isDraggingCamera) return;
    const moved = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    this.isDraggingCamera = false;
    // Quick tap/click on canvas fires the Stun Blaster!
    if (this.phase === 'playing' && moved < 8 && e.button === 0) {
      this.queuedFire = true;
    }
  };

  public startNewRun(skipIntroIfFlag = false): void {
    this.sound.unlock();
    this.sound.startMusic();

    this.player = createInitialPlayer();
    this.teachers = createInitialTeachers();
    this.missions = createInitialMissions();
    this.activeMissionId = 'scout_school';
    this.collectedCoins.clear();
    this.collectedPowerups.clear();
    this.scoutedZones.clear();
    this.clearProjectiles();
    this.runCoins = 0;
    this.runTimeSec = 0;
    this.victory = false;
    this.endReason = '';
    this.cameraYaw = 0;
    this.cameraPitch = 0.26;
    this.spectatingTargetId = null;

    this.world.coinMeshes.forEach((m) => {
      m.visible = true;
    });
    this.world.powerupMeshes.forEach((m) => {
      m.visible = true;
    });

    for (const t of this.teachers) {
      const rig = this.teacherRigs.get(t.id);
      if (rig) {
        rig.root.position.set(t.x, t.y, t.z);
        rig.bodyPivot.rotation.set(0, 0, 0);
        rig.hpBarGroup.visible = false;
        rig.starsGroup.visible = false;
        rig.statusRing.visible = false;
      }
    }

    const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    if (skipIntroIfFlag || params?.get('skipintro') === '1') {
      this.beginPlaying();
    } else {
      this.introTime = 0;
      this.setPhase('intro');
    }
  }

  public skipIntro(): void {
    if (this.phase !== 'intro') return;
    this.beginPlaying();
  }

  public advanceIntroStep(): void {
    if (this.phase !== 'intro') return;
    const currentStep = Math.floor(this.introTime / INTRO_STEP_DURATION);
    const nextTime = (currentStep + 1) * INTRO_STEP_DURATION;
    if (nextTime >= INTRO_DURATION) {
      this.beginPlaying();
    } else {
      this.introTime = nextTime;
      this.emitHud();
    }
  }

  private beginPlaying(): void {
    // Spawn player in the Grand Quad facing all detached classroom wings
    this.player.x = 0;
    this.player.y = 0;
    this.player.z = 42;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.yaw = 0;
    this.player.flying = false;
    this.studentRig.root.position.set(0, 0, 42);
    this.studentRig.root.rotation.set(0, 0, 0);
    this.cameraYaw = 0;
    this.cameraPitch = 0.24;

    // Reset all 5 teachers right outside their unique classroom doors — chasing IMMEDIATELY!
    const freshTeachers = createInitialTeachers();
    for (let i = 0; i < this.teachers.length; i++) {
      this.teachers[i] = freshTeachers[i];
      const t = this.teachers[i];
      const rig = this.teacherRigs.get(t.id);
      if (rig) {
        rig.root.position.set(t.x, t.y, t.z);
        rig.hpBarGroup.visible = true;
        rig.statusRing.visible = true;
      }
    }

    this.setPhase('playing');
    this.showToast('Teachers are coming! Press V to switch 1st / 2nd / 3rd person.');
  }

  public setPerspective(mode: CameraPerspective): void {
    this.settings.cameraPerspective = mode;
    const label = mode === 'first' ? 'First Person' : mode === 'second' ? 'Second Person (Front)' : 'Third Person';
    this.showToast(`Camera: ${label}`);
    this.emitHud();
  }

  public cycleCameraPerspective(): CameraPerspective {
    const next = cyclePerspective(this.settings.cameraPerspective || 'third');
    this.setPerspective(next);
    return next;
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    this.syncDocumentState();
    this.emitHud();
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.sound.configure(this.settings.muted, this.settings.musicVolume, this.settings.sfxVolume);
    if (!this.settings.muted && (this.phase === 'playing' || this.phase === 'intro')) {
      this.sound.startMusic();
    }
    this.applyAtmosphere();
    this.emitHud();
  }

  public setSkin(skinId: string): void {
    this.selectedSkinId = skinId;
    const skin = SKINS.find((s) => s.id === skinId) || SKINS[0];
    this.studentRig.applySkin(skin);
  }

  public setUnlockedPowers(powers: { teleport: boolean }): void {
    this.unlockedPowers = { ...powers };
  }

  public setActiveMission(id: MissionId): void {
    this.activeMissionId = id;
    this.emitHud();
  }

  public updateTouchInput(patch: Partial<TouchInputState>): void {
    Object.assign(this.touch, patch);
  }

  public triggerTouchAction(
    action: 'jump' | 'fly' | 'hide' | 'speed' | 'invisible' | 'teleport' | 'interact' | 'fire',
  ): void {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    if (action === 'jump') this.queuedJump = true;
    else if (action === 'fly') this.queuedFly = true;
    else if (action === 'hide') this.queuedHide = true;
    else if (action === 'speed') this.queuedSpeed = true;
    else if (action === 'invisible') this.queuedInvis = true;
    else if (action === 'teleport') this.queuedTeleport = true;
    else if (action === 'interact') this.queuedInteract = true;
    else if (action === 'fire') this.queuedFire = true;
  }

  public syncRemotePlayers(list: RemotePlayer[]): void {
    const aliveIds = new Set(list.map((p) => p.id));
    for (const [id, entry] of this.remoteRigs) {
      if (!aliveIds.has(id)) {
        this.scene.remove(entry.rig.root);
        this.remoteRigs.delete(id);
      }
    }
    for (const rp of list) {
      let entry = this.remoteRigs.get(rp.id);
      if (!entry) {
        const skin = SKINS.find((s) => s.id === rp.skinId) || SKINS[0];
        const rig = createStudentModel(skin, this.textures.contactShadow, rp.name);
        rig.root.position.set(rp.x, rp.y, rp.z);
        this.scene.add(rig.root);
        entry = { rig, target: { ...rp } };
        this.remoteRigs.set(rp.id, entry);
      } else {
        entry.target = { ...rp };
      }
    }
  }

  public cycleSpectator(remotes: RemotePlayer[]): string | null {
    if (remotes.length === 0) {
      this.spectatingTargetId = null;
      return null;
    }
    const idx = remotes.findIndex((r) => r.id === this.spectatingTargetId);
    const next = remotes[(idx + 1) % remotes.length];
    this.spectatingTargetId = next.id;
    return next.name;
  }

  public clearSpectator(): void {
    this.spectatingTargetId = null;
  }

  public getPlayerSnapshot() {
    return {
      x: this.player.x,
      y: this.player.y,
      z: this.player.z,
      yaw: this.player.yaw,
      flying: this.player.flying,
      invisible: this.player.invisible,
      hiding: this.player.hiding,
      trickTimer: 0,
      running: this.player.running,
      health: this.player.health,
      score: this.player.score,
    };
  }

  private clearProjectiles(): void {
    for (const m of this.projectileMeshes.values()) {
      this.scene.remove(m);
    }
    this.projectileMeshes.clear();
    this.projectiles = [];
  }

  private syncDocumentState(): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = this.phase === 'gameover' ? 'gameover' : this.phase;
    }
  }

  private showToast(text: string): void {
    this.toastText = text;
    this.toastTimer = 3.2;
  }

  private applyAtmosphere(): void {
    const { timeOfDay, weather } = this.settings;
    let sky = 0x6ea6d8;
    let fogColor = 0x9cc0e0;
    let fogDensity = 0.0024;
    let sunColor = 0xfff0d4;
    let sunInt = 2.05;
    let hemiInt = 1.08;
    let lampEmissive = 0.35;

    if (timeOfDay === 'sunset') {
      sky = 0xd98a62;
      fogColor = 0xc9937a;
      fogDensity = 0.0036;
      sunColor = 0xffa86c;
      sunInt = 1.75;
      hemiInt = 0.78;
      lampEmissive = 1.4;
      this.sunLight.position.set(-85, 42, 65);
    } else if (timeOfDay === 'night') {
      sky = 0x111a2e;
      fogColor = 0x162138;
      fogDensity = 0.0052;
      sunColor = 0x8eaad6;
      sunInt = 0.72;
      hemiInt = 0.45;
      lampEmissive = 2.4;
      this.sunLight.position.set(-55, 85, 45);
    } else {
      this.sunLight.position.set(85, 110, 75);
    }

    if (weather === 'fog') {
      fogDensity = Math.max(fogDensity, 0.011);
    } else if (weather === 'rain') {
      fogDensity = Math.max(fogDensity, 0.0065);
      sunInt *= 0.72;
    }

    this.scene.background = new THREE.Color(sky);
    this.fog.color.setHex(fogColor);
    this.fog.density = fogDensity;
    this.sunLight.color.setHex(sunColor);
    this.sunLight.intensity = sunInt;
    this.hemiLight.intensity = hemiInt;
    this.rainGroup.visible = weather === 'rain';

    for (const bulb of this.world.lampBulbs) {
      const m = bulb.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = lampEmissive;
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count = 8, speed = 5): void {
    if (this.isSoftwareGl && count > 5) count = 5;
    for (let i = 0; i < count; i++) {
      if (this.particlePool.length > 90) break;
      const mat = new THREE.MeshBasicMaterial({ color: colorHex });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.set(x, y, z);
      const ang = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.7);
      this.particlesGroup.add(mesh);
      this.particlePool.push({
        mesh,
        vx: Math.cos(ang) * sp,
        vy: 2 + Math.random() * speed * 0.85,
        vz: Math.sin(ang) * sp,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }
  }

  private loop(nowMs: number): void {
    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = nowMs;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.elapsed += dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.renderer.render(this.scene, this.camera);
      this.scheduleNextFrame();
      return;
    }

    this.updateAmbientWorld(dt);

    if (this.phase === 'title') {
      this.updateTitleShowcase(dt);
    } else if (this.phase === 'intro') {
      this.updateIntroCutscene(dt);
    } else if (this.phase === 'playing') {
      this.updateGameplay(dt);
    }

    this.updateParticles(dt);
    this.updateRemotePlayers(dt);
    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  }

  private updateAmbientWorld(dt: number): void {
    const windSpeed = this.settings.weather === 'windy' ? 4.2 : 1.0;

    this.world.coinMeshes.forEach((m, id) => {
      if (!m.visible) return;
      m.rotation.z += dt * 2.2;
      const base = this.coinsList.find((c) => c.id === id);
      if (base) m.position.y = base.y + Math.sin(this.elapsed * 2.6 + base.x) * 0.14;
    });

    this.world.powerupMeshes.forEach((g, id) => {
      if (!g.visible) return;
      g.rotation.y += dt * 1.8;
      const def = POWERUPS.find((p) => p.id === id);
      if (def) g.position.y = def.y + Math.sin(this.elapsed * 2.8 + def.x) * 0.2;
    });

    // Update glowing room task stations
    const activeTeacher = getActiveAngryTeacher(this.teachers);
    this.world.taskStations.forEach((st, tid) => {
      const t = this.teachers.find((x) => x.id === tid);
      if (!t) return;
      st.orb.rotation.y += dt * 2.0;
      st.orb.position.y = 1.55 + Math.sin(this.elapsed * 3.0) * 0.16;
      if (t.defeated) {
        st.ringMat.color.setHex(0x10b981);
        st.orbMat.color.setHex(0x10b981);
        st.orbMat.emissive.setHex(0x10b981);
        st.beamMat.opacity = 0.05;
        st.orb.visible = false;
      } else if (activeTeacher && activeTeacher.id === tid) {
        st.ringMat.color.setHex(0xef4444);
        st.orbMat.color.setHex(0xef4444);
        st.orbMat.emissive.setHex(0xef4444);
        st.beamMat.opacity = 0.24;
        st.orb.visible = true;
      } else if (activeTeacher) {
        st.beamMat.opacity = 0.04;
        st.orb.visible = true;
        st.orbMat.emissiveIntensity = 0.25;
      } else {
        st.beamMat.opacity = 0.16;
        st.orb.visible = true;
        st.orbMat.emissiveIntensity = 0.85;
      }
    });

    this.world.flagMesh.rotation.y = Math.sin(this.elapsed * 3.0 * windSpeed) * 0.18;

    this.world.fountainDrops.forEach((d, idx) => {
      const phase = (this.elapsed * 1.8 + idx / 6) % 1;
      const ang = (idx / 6) * Math.PI * 2;
      d.position.set(
        92 + Math.cos(ang) * phase * 2.2,
        1.2 + Math.sin(phase * Math.PI) * 2.4,
        -6 + Math.sin(ang) * phase * 2.2,
      );
    });

    for (const cg of this.world.clouds) {
      cg.position.x += dt * 1.8 * windSpeed;
      if (cg.position.x > 165) cg.position.x = -165;
    }

    const exitReady = isExitReady(this.teachers);
    (this.world.exitPortalRing.material as THREE.MeshBasicMaterial).opacity = exitReady ? 0.65 : 0.14;
    (this.world.rooftopBeacon.material as THREE.MeshBasicMaterial).opacity = exitReady ? 0.28 : 0.06;

    if (this.rainGroup.visible) {
      const pos = this.rainPositions;
      for (let i = 0; i < pos.length; i += 3) {
        pos[i + 1] -= dt * 36;
        if (pos[i + 1] < 0) pos[i + 1] = 40;
      }
      this.rainGeo.attributes.position.needsUpdate = true;
    }
  }

  private updateTitleShowcase(_dt: number): void {
    const t = this.elapsed * 0.18;
    this.camera.position.set(Math.sin(t) * 34, 24 + Math.sin(t * 2) * 2.0, 26 + Math.cos(t) * 10);
    this.camera.lookAt(0, 6.2, -32);

    this.studentRig.root.visible = true;
    this.studentRig.root.position.set(Math.sin(this.elapsed * 0.9) * 9, ROOF_Y + 2.2, -46);
    this.studentRig.root.rotation.y = Math.cos(this.elapsed * 0.9) * 0.4;
    this.animateStudentRig(this.studentRig, true, true, false, 0.25);

    this.teachers.forEach((tr, i) => {
      const cfg = TEACHER_CONFIGS[i];
      const rig = this.teacherRigs.get(tr.id)!;
      rig.root.position.set(cfg.entrancePos.x, 0, cfg.entrancePos.z + (cfg.entranceFacing === 'south' ? 3 : 0));
      rig.root.rotation.y = Math.sin(this.elapsed + i) * 0.25;
      rig.hpBarGroup.visible = false;
      rig.statusRing.visible = false;
      this.animateTeacherRig(rig, tr, this.elapsed * 2);
    });
  }

  private updateIntroCutscene(dt: number): void {
    this.introTime += dt;
    const t = this.introTime;

    if (t >= INTRO_DURATION) {
      this.beginPlaying();
      return;
    }

    const stepIdx = Math.min(INTRO_TOTAL_STEPS - 1, Math.floor(t / INTRO_STEP_DURATION));
    const localT = t - stepIdx * INTRO_STEP_DURATION;
    const p = Math.max(0, Math.min(1, localT / INTRO_STEP_DURATION));

    this.studentRig.root.visible = true;

    if (stepIdx === 0) {
      // Scene 0: Student bunking school and flying above the huge campus
      this.studentRig.root.position.set(
        Math.sin(p * Math.PI) * 14,
        4.5 + Math.sin(p * Math.PI * 0.9) * 8.5,
        -12 + p * 36,
      );
      this.studentRig.root.rotation.y = Math.PI + Math.sin(p * 4) * 0.25;
      this.animateStudentRig(this.studentRig, true, true, false, 0.5);
      this.camera.position.set(-22 + p * 14, 13, 12 + p * 16);
      this.camera.lookAt(
        this.studentRig.root.position.x,
        this.studentRig.root.position.y + 0.8,
        this.studentRig.root.position.z,
      );
      return;
    }

    // Scenes 1..5: Spotlight each teacher standing proudly/angrily outside their unique entrance!
    const cfg = TEACHER_CONFIGS[stepIdx - 1];
    let dirX = 0;
    let dirZ = 1;
    if (cfg.entranceFacing === 'north') {
      dirX = 0;
      dirZ = -1;
    } else if (cfg.entranceFacing === 'south') {
      dirX = 0;
      dirZ = 1;
    } else if (cfg.entranceFacing === 'east') {
      dirX = 1;
      dirZ = 0;
    } else if (cfg.entranceFacing === 'west') {
      dirX = -1;
      dirZ = 0;
    }

    const tx = cfg.entrancePos.x + dirX * 4.2;
    const tz = cfg.entrancePos.z + dirZ * 4.2;
    const teacherYaw = Math.atan2(dirX, dirZ);

    // Ensure every teacher stands cleanly at their doorway during the showcase
    TEACHER_CONFIGS.forEach((other, idx) => {
      const oRig = this.teacherRigs.get(other.id)!;
      let ox = 0;
      let oz = 1;
      if (other.entranceFacing === 'north') {
        ox = 0;
        oz = -1;
      } else if (other.entranceFacing === 'east') {
        ox = 1;
        oz = 0;
      } else if (other.entranceFacing === 'west') {
        ox = -1;
        oz = 0;
      }
      oRig.root.position.set(other.entrancePos.x + ox * 4.2, 0, other.entrancePos.z + oz * 4.2);
      oRig.root.rotation.y = Math.atan2(ox, oz);
      oRig.statusRing.visible = other.id === cfg.id;
      oRig.leftBrow.rotation.z = -0.45;
      oRig.rightBrow.rotation.z = 0.45;
      oRig.rightArm.rotation.x =
        other.id === cfg.id ? -1.75 + Math.sin(this.elapsed * 14 + idx) * 0.55 : -0.35;
      oRig.leftArm.rotation.x =
        other.id === cfg.id ? -0.9 + Math.cos(this.elapsed * 12 + idx) * 0.35 : 0.2;
    });

    // Camera stands in front of the teacher looking back at them + their unique classroom entrance sign
    const perpX = -dirZ;
    const perpZ = dirX;
    const sway = (p - 0.5) * 2.8;
    const camDist = cfg.id === 'patil' ? 10.5 : 8.6;
    this.camera.position.set(
      tx + dirX * camDist + perpX * sway,
      cfg.id === 'patil' ? 3.8 : 3.1,
      tz + dirZ * camDist + perpZ * sway,
    );
    this.camera.lookAt(
      tx - dirX * 1.4,
      cfg.id === 'patil' ? 2.4 : 2.0,
      tz - dirZ * 1.4,
    );
    void teacherYaw;
  }

  private getIntroView() {
    if (this.phase !== 'intro') {
      return {
        active: false,
        progress: 0,
        stepIndex: 0,
        totalSteps: INTRO_TOTAL_STEPS,
        title: '',
        caption: '',
      };
    }
    const t = this.introTime;
    const stepIdx = Math.min(INTRO_TOTAL_STEPS - 1, Math.floor(t / INTRO_STEP_DURATION));
    const progress = Math.min(1, t / INTRO_DURATION);

    if (stepIdx === 0) {
      return {
        active: true,
        progress,
        stepIndex: 0,
        totalSteps: INTRO_TOTAL_STEPS,
        title: 'Bunking School at C.K. Goyal!',
        caption:
          'While classes are running, our flying student takes off over the huge 240m campus. Meet the 5 teachers hunting you right away:',
      };
    }

    const cfg = TEACHER_CONFIGS[stepIdx - 1];
    return {
      active: true,
      progress,
      stepIndex: stepIdx,
      totalSteps: INTRO_TOTAL_STEPS,
      title: cfg.name,
      caption: cfg.powerDesc,
      teacher: {
        id: cfg.id,
        index: stepIdx,
        total: TEACHER_CONFIGS.length,
        name: cfg.name,
        role: cfg.title,
        roomName: cfg.roomName,
        entranceLabel: cfg.entranceLabel,
        color: cfg.color,
        hp: cfg.maxHp,
        damage: cfg.damage,
        speed: cfg.speedChase,
        detectHiddenRange: cfg.detectHiddenRange,
        powerTitle: cfg.powerTitle,
        powerDesc: cfg.powerDesc,
        quote: cfg.dialogues.angry[0],
        isBoss: cfg.id === 'patil',
      },
    };
  }

  private consumeMoveInput(): MoveInput {
    const sens = 0.006 * this.settings.sensitivity;
    if (this.touch.lookDeltaX !== 0 || this.touch.lookDeltaY !== 0) {
      this.cameraYaw -= this.touch.lookDeltaX * sens;
      this.cameraPitch = Math.max(-0.22, Math.min(0.85, this.cameraPitch + this.touch.lookDeltaY * sens));
      this.touch.lookDeltaX = 0;
      this.touch.lookDeltaY = 0;
    }

    if (this.keys.has('KeyJ')) this.cameraYaw += 0.042;
    if (this.keys.has('KeyL')) this.cameraYaw -= 0.042;

    let forward = 0;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;

    forward -= this.touch.moveY;
    strafe += this.touch.moveX;
    forward = Math.max(-1, Math.min(1, forward));
    strafe = Math.max(-1, Math.min(1, strafe));

    const input: MoveInput = {
      forward,
      strafe,
      cameraYaw: this.cameraYaw,
      jumpPressed: this.queuedJump,
      jumpHeld: this.keys.has('Space') || this.touch.jumpHeld,
      flyPressed: this.queuedFly,
      ascendHeld: this.keys.has('Space') || this.touch.jumpHeld,
      descendHeld: this.keys.has('KeyX') || this.keys.has('ControlLeft') || this.touch.descendHeld,
      runHeld: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touch.runHeld,
      hidePressed: this.queuedHide,
      speedPressed: this.queuedSpeed,
      invisiblePressed: this.queuedInvis,
      teleportPressed: this.queuedTeleport,
      firePressed: this.queuedFire,
    };

    this.queuedJump = false;
    this.queuedFly = false;
    this.queuedHide = false;
    this.queuedSpeed = false;
    this.queuedInvis = false;
    this.queuedTeleport = false;
    this.queuedFire = false;
    return input;
  }

  private updateGameplay(dt: number): void {
    this.runTimeSec += dt;
    this.toastTimer = Math.max(0, this.toastTimer - dt);
    this.flashTimer = Math.max(0, this.flashTimer - dt);
    this.trauma = Math.max(0, this.trauma - dt * 2.0);
    this.studentRig.blasterFlash.visible = this.flashTimer > 0;

    const wantInteract = this.queuedInteract;
    this.queuedInteract = false;

    const input = this.consumeMoveInput();

    // Hide toggle inside lockers/hedge
    if (input.hidePressed) {
      if (this.player.hiding) {
        this.player.hiding = false;
        this.player.hidingSpotId = null;
      } else {
        const nearSpot = HIDING_SPOTS.find((s) => distanceXZ(this.player.x, this.player.z, s.x, s.z) < 3.6);
        if (nearSpot) {
          this.player.hiding = true;
          this.player.hidingSpotId = nearSpot.id;
          this.player.x = nearSpot.x;
          this.player.z = nearSpot.z;
          this.player.flying = false;
          this.showToast(`Hiding in ${nearSpot.label}. Watch out for Shinde Madam!`);
        } else {
          this.showToast('Move close to a locker or hedge to hide.');
        }
      }
    }

    // Player physics
    if (!this.spectatingTargetId) {
      const events = stepPlayerPhysics(this.player, input, dt, CAMPUS_COLLIDERS, this.unlockedPowers);
      if (events.jumped) this.sound.playJump(false);
      if (events.doubleJumped) {
        this.sound.playJump(true);
        this.spawnBurst(this.player.x, this.player.y + 0.3, this.player.z, 0x38bdf8, 8, 4);
      }
      if (events.flyToggled) this.sound.playFlyToggle(this.player.flying);
      if (events.speedActivated) {
        this.sound.playPower('speed');
        this.spawnBurst(this.player.x, this.player.y + 0.8, this.player.z, 0xf97316, 10, 5);
      }
      if (events.invisibleActivated) {
        this.sound.playPower('invisible');
        this.spawnBurst(this.player.x, this.player.y + 1.0, this.player.z, 0x14b8a6, 10, 4);
      }
      if (events.teleported) {
        this.sound.playPower('teleport');
        this.spawnBurst(this.player.x, this.player.y + 1.0, this.player.z, 0xfacc15, 14, 6);
      }

      // Stun Blaster Fire!
      if (input.firePressed) {
        const activeAngry = getActiveAngryTeacher(this.teachers, this.player.x, this.player.z);
        const bolt = fireBlaster(this.player, this.cameraYaw, activeAngry, this.nextProjectileId++);
        if (bolt) {
          this.sound.playBlaster();
          this.flashTimer = 0.08;
          this.trauma = Math.min(1, this.trauma + 0.08);
          this.projectiles.push(bolt);
          const mesh = new THREE.Mesh(this.projectileGeo, this.projectileMat);
          mesh.position.set(bolt.x, bolt.y, bolt.z);
          this.scene.add(mesh);
          this.projectileMeshes.set(bolt.id, mesh);
        } else if (this.player.reloadTimer > 0) {
          this.showToast('Reloading Stun Blaster...');
        }
      }
    }

    // Track explored campus zones
    const currentZone = getZoneName(this.player.x, this.player.y, this.player.z);
    if (currentZone !== 'Campus Grounds' && currentZone !== 'Central Flagpole Quad') {
      this.scoutedZones.add(currentZone);
    }

    // Optional bonus classroom prank interaction ([E] / USE inside any teacher's detached room!)
    if (wantInteract) {
      const nearCfg = TEACHER_CONFIGS.find((cfg) => {
        const ts = this.teachers.find((t) => t.id === cfg.id);
        return (
          ts &&
          !ts.taskDone &&
          distanceXZ(this.player.x, this.player.z, cfg.taskDeskPos.x, cfg.taskDeskPos.z) < 4.5 &&
          this.player.y < 3.6
        );
      });
      if (nearCfg) {
        const res = triggerRoomTask(this.teachers, nearCfg.id);
        if (res.ok) {
          this.sound.playMissionComplete();
          this.runCoins += 25;
          this.player.score += 100;
          this.callbacks.onCoinsCollected(25);
          this.trauma = Math.min(1, this.trauma + 0.22);
          this.spawnBurst(nearCfg.taskDeskPos.x, 1.4, nearCfg.taskDeskPos.z, 0xfacc15, 14, 5.5);
          this.showToast(`Bonus prank in ${nearCfg.roomName}! +25 coins`);
          this.callbacks.onBroadcastEvent(`Pulled a prank in ${nearCfg.roomName}!`);
        }
      }
    }

    // Step blaster projectiles & hit checks against ALL undefeated pursuing teachers
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      let remove = p.life <= 0 || p.y < 0;
      if (!remove) {
        for (let ti = 0; ti < this.teachers.length; ti++) {
          const targetT = this.teachers[ti];
          if (targetT.defeated) continue;
          const cfg = TEACHER_CONFIGS[ti];
          if (distance3D(p.x, p.y, p.z, targetT.x, targetT.y + 1.25 * cfg.scale, targetT.z) < 1.35 * cfg.scale) {
            remove = true;
            const hit = applyBlasterHit(targetT, cfg, p.damage);
            this.spawnBurst(p.x, p.y, p.z, 0x38bdf8, 10, 5.5);
            this.hitstopTimer = hit.defeatedNow ? 0.065 : 0.02;
            if (hit.defeatedNow) {
              this.sound.playKnockout();
              this.player.score += 150;
              this.runCoins += 40;
              this.callbacks.onCoinsCollected(40);
              this.trauma = Math.min(1, this.trauma + 0.45);
              this.spawnBurst(targetT.x, targetT.y + 1.2, targetT.z, 0xfacc15, 22, 7);
              this.showToast(`${cfg.name} knocked out! +40 coins`);
              this.callbacks.onBroadcastEvent(`Knocked out ${cfg.name}!`);
            } else {
              this.sound.playHit();
            }
            break;
          }
        }
      }

      const mesh = this.projectileMeshes.get(p.id);
      if (remove) {
        if (mesh) {
          this.scene.remove(mesh);
          this.projectileMeshes.delete(p.id);
        }
        this.projectiles.splice(i, 1);
      } else if (mesh) {
        mesh.position.set(p.x, p.y, p.z);
      }
    }

    // Coins & Pickups
    for (const coin of this.coinsList) {
      if (this.collectedCoins.has(coin.id)) continue;
      if (distance3D(this.player.x, this.player.y + 0.9, this.player.z, coin.x, coin.y, coin.z) < 1.8) {
        this.collectedCoins.add(coin.id);
        const mesh = this.world.coinMeshes.get(coin.id);
        if (mesh) mesh.visible = false;
        this.player.coins += 10;
        this.runCoins += 10;
        this.player.score += 15;
        this.sound.playCoin();
        this.callbacks.onCoinsCollected(10);
      }
    }

    for (const pu of POWERUPS) {
      if (this.collectedPowerups.has(pu.id)) continue;
      if (distance3D(this.player.x, this.player.y + 0.9, this.player.z, pu.x, pu.y, pu.z) < 2.2) {
        this.collectedPowerups.add(pu.id);
        const mesh = this.world.powerupMeshes.get(pu.id);
        if (mesh) mesh.visible = false;
        this.sound.playPower('pickup');
        if (pu.kind === 'ammo') {
          this.player.ammo = this.player.maxAmmo;
          this.player.reloadTimer = 0;
        } else if (pu.kind === 'medkit') {
          this.player.health = Math.min(this.player.maxHealth, this.player.health + 45);
        } else if (pu.kind === 'energy') {
          this.player.stamina = this.player.maxStamina;
        } else if (pu.kind === 'cloak') {
          this.player.invisible = true;
          this.player.invisibleTimer = 5.0;
        }
        this.showToast(`Picked up ${pu.label}!`);
      }
    }

    // Step all 5 teachers (only the single angry one chases!)
    for (let i = 0; i < this.teachers.length; i++) {
      const t = this.teachers[i];
      const cfg = TEACHER_CONFIGS[i];
      const res = stepTeacherAI(t, cfg, this.player, dt, CAMPUS_COLLIDERS);

      if (res.foundHidden) {
        this.trauma = Math.min(1, this.trauma + 0.3);
        this.showToast(`${cfg.name} spotted your hiding spot!`);
      }
      if (res.caughtPlayer) {
        this.sound.playCatch();
        this.hitstopTimer = 0.05;
        this.trauma = Math.min(1, this.trauma + 0.55);
        this.showToast(`${cfg.name} hit you for ${cfg.damage} DMG!`);
        const defeated = applyTeacherCatch(this.player, cfg, t);
        if (defeated) {
          this.finishRun(false, `Overpowered by ${cfg.name} (${cfg.damage} DMG)!`);
          return;
        }
      }

      const rig = this.teacherRigs.get(t.id)!;
      rig.root.position.set(t.x, t.y, t.z);
      rig.root.rotation.y = t.yaw;
      this.animateTeacherRig(rig, t, this.elapsed * (t.mood === 'chase' ? 10 : 3.5));

      // Update floating HP bar facing camera for every pursuing teacher
      const showHp = !t.defeated;
      rig.hpBarGroup.visible = showHp;
      rig.statusRing.visible = showHp;
      rig.starsGroup.visible = t.defeated;
      if (showHp) {
        rig.hpBarGroup.lookAt(this.camera.position);
        const ratio = Math.max(0.01, t.hp / t.maxHp);
        rig.hpBarFill.scale.x = ratio;
        rig.hpBarFill.position.x = -(1 - ratio) * 0.71;
      }
      if (t.defeated) {
        rig.starsGroup.rotation.y += dt * 4.5;
      }
      // Hit flash emissive pulse
      rig.bodyMat.emissive.setHex(t.hitFlashTimer > 0 ? 0xffffff : 0x000000);
      rig.bodyMat.emissiveIntensity = t.hitFlashTimer > 0 ? 0.65 : 0;
    }

    // Check Final Escape (unlocked after knocking out all 5 teachers)
    const exitReady = isExitReady(this.teachers);
    const distSecretExit = distanceXZ(this.player.x, this.player.z, SECRET_EXIT_POS.x, SECRET_EXIT_POS.z);
    const nearRooftopPad =
      this.player.y >= ROOF_Y - 0.8 &&
      distanceXZ(this.player.x, this.player.z, ROOFTOP_PAD.x, ROOFTOP_PAD.z) < 5.8;
    const finalExitTriggered =
      exitReady && ((distSecretExit < 4.5 && wantInteract) || distSecretExit < 2.6 || (nearRooftopPad && wantInteract));

    const tasksDoneCount = this.teachers.filter((t) => t.taskDone).length;
    const defeatedIds = this.teachers.filter((t) => t.defeated).map((t) => t.id);

    const completedNow = updateMissionsState(this.missions, {
      scoutedZonesCount: this.scoutedZones.size,
      tasksDoneCount,
      defeatedIds,
      finalExitTriggered,
    });

    for (const mid of completedNow) {
      const def = MISSIONS.find((d) => d.id === mid)!;
      this.runCoins += def.reward;
      this.player.score += def.reward * 2;
      this.sound.playMissionComplete();
      this.showToast(`Mission Complete: ${def.title} (+${def.reward} coins)`);
      this.callbacks.onMissionComplete(mid, def.reward);
      if (mid === 'final_escape') {
        this.finishRun(true, 'You cleared all 5 rooms and escaped C.K. Goyal School!');
        return;
      }
    }

    // Animate player & apply 1st / 2nd / 3rd person perspective pose
    const perspective = this.settings.cameraPerspective || 'third';
    const camOrigin = { x: this.player.x, y: this.player.y, z: this.player.z };
    if (this.spectatingTargetId) {
      const remote = this.remoteRigs.get(this.spectatingTargetId);
      if (remote) {
        camOrigin.x = remote.rig.root.position.x;
        camOrigin.y = remote.rig.root.position.y;
        camOrigin.z = remote.rig.root.position.z;
      } else {
        this.spectatingTargetId = null;
      }
    }

    const pose = computeCameraPose(camOrigin, this.cameraYaw, this.cameraPitch, perspective);

    this.studentRig.root.position.set(this.player.x, this.player.y, this.player.z);
    this.studentRig.root.rotation.y = this.player.yaw;
    this.studentRig.root.visible = !this.player.hiding && !(pose.hidePlayerBody && !this.spectatingTargetId);
    const isMoving = Math.hypot(this.player.vx, this.player.vz) > 0.5;
    this.animateStudentRig(
      this.studentRig,
      this.player.flying,
      isMoving,
      this.player.invisible,
      this.player.walkCycle,
    );
    this.studentRig.bodyPivot.scale.set(this.player.squashX, this.player.squashY, this.player.squashX);
    this.studentRig.shadowDisc.position.y = -this.player.y + 0.025;

    const blend = perspective === 'first' ? 1 : 1 - Math.exp(-12 * dt);
    this.camera.position.x += (pose.px - this.camera.position.x) * blend;
    this.camera.position.y += (pose.py - this.camera.position.y) * blend;
    this.camera.position.z += (pose.pz - this.camera.position.z) * blend;

    const shake = this.trauma * this.trauma * 0.25;
    this.camera.position.x += (Math.random() - 0.5) * shake;
    this.camera.position.y += (Math.random() - 0.5) * shake;
    this.camera.lookAt(pose.lx, pose.ly, pose.lz);
  }

  private animateStudentRig(
    rig: CharacterRig,
    flying: boolean,
    moving: boolean,
    invisible: boolean,
    cycle: number,
  ): void {
    const wingTarget = flying ? 1.0 : 0.18;
    rig.leftWing.scale.setScalar(rig.leftWing.scale.x + (wingTarget - rig.leftWing.scale.x) * 0.2);
    rig.rightWing.scale.setScalar(rig.rightWing.scale.x + (wingTarget - rig.rightWing.scale.x) * 0.2);

    if (flying) {
      rig.leftWing.rotation.y = Math.sin(this.elapsed * 12) * 0.3;
      rig.rightWing.rotation.y = -Math.sin(this.elapsed * 12) * 0.3;
      rig.bodyPivot.rotation.x = 0.28;
      rig.leftLeg.rotation.x = 0.3;
      rig.rightLeg.rotation.x = 0.18;
      rig.leftArm.rotation.x = -0.35;
      rig.rightArm.rotation.x = -1.25; // aiming Stun Blaster forward!
    } else if (moving) {
      rig.bodyPivot.rotation.x = 0.08;
      const swing = Math.sin(cycle) * 0.72;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftArm.rotation.x = -swing * 0.75;
      rig.rightArm.rotation.x = -1.25; // ready to fire blaster
    } else {
      rig.bodyPivot.rotation.x = 0;
      rig.leftLeg.rotation.x *= 0.8;
      rig.rightLeg.rotation.x *= 0.8;
      rig.leftArm.rotation.x = 0;
      rig.rightArm.rotation.x = -1.15;
    }

    // Subtle blaster recoil when firing
    rig.blaster.position.z = this.flashTimer > 0 ? -0.05 : -0.14;
    rig.cape.rotation.x = flying ? 0.95 + Math.sin(this.elapsed * 14) * 0.14 : moving ? 0.45 : 0.16;

    for (const m of rig.materials) {
      m.transparent = invisible;
      m.opacity = invisible ? 0.25 : 1.0;
    }
  }

  private animateTeacherRig(rig: TeacherRig, t: TeacherState, cycle: number): void {
    if (t.defeated) {
      rig.bodyPivot.rotation.x = -Math.PI / 2;
      rig.bodyPivot.position.y = 0.32;
      return;
    }
    rig.bodyPivot.position.y = 0;
    rig.bodyPivot.rotation.x = 0;

    if (t.mood === 'chase') {
      const sw = Math.sin(cycle) * 0.82;
      rig.leftLeg.rotation.x = sw;
      rig.rightLeg.rotation.x = -sw;
      rig.leftArm.rotation.x = -sw * 0.9;
      rig.rightArm.rotation.x = -1.1 + Math.sin(cycle * 1.4) * 0.35;
      rig.leftBrow.rotation.z = -0.45;
      rig.rightBrow.rotation.z = 0.45;
    } else if (t.mood === 'stunned' || t.mood === 'detecting') {
      rig.leftLeg.rotation.x *= 0.8;
      rig.rightLeg.rotation.x *= 0.8;
      rig.rightArm.rotation.x = -0.6;
      rig.leftArm.rotation.x = -0.6;
      rig.leftBrow.rotation.z = 0.25;
      rig.rightBrow.rotation.z = -0.25;
    } else {
      rig.leftLeg.rotation.x = 0;
      rig.rightLeg.rotation.x = 0;
      rig.leftArm.rotation.x = Math.sin(this.elapsed * 1.4) * 0.08;
      rig.rightArm.rotation.x = -0.2;
      rig.leftBrow.rotation.z = -0.1;
      rig.rightBrow.rotation.z = 0.1;
    }
  }

  private updateRemotePlayers(dt: number): void {
    const lerp = 1 - Math.exp(-10 * dt);
    this.remoteRigs.forEach(({ rig, target }) => {
      rig.root.position.x += (target.x - rig.root.position.x) * lerp;
      rig.root.position.y += (target.y - rig.root.position.y) * lerp;
      rig.root.position.z += (target.z - rig.root.position.z) * lerp;
      rig.root.rotation.y = target.yaw;
      rig.root.visible = !target.hiding;
      this.animateStudentRig(rig, target.flying, target.running, target.invisible, this.elapsed * 8);
    });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particlePool.length - 1; i >= 0; i--) {
      const p = this.particlePool[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particlesGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particlePool.splice(i, 1);
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
    }
  }

  private finishRun(victory: boolean, reason: string): void {
    this.victory = victory;
    this.endReason = reason;
    if (victory) this.sound.playVictory();
    this.setPhase('gameover');
    this.callbacks.onGameEnd(victory, this.player.score, this.runCoins, this.runTimeSec);
  }

  private emitHud(): void {
    const activeT = getActiveAngryTeacher(this.teachers, this.player.x, this.player.z);
    const activeCfg = activeT ? TEACHER_CONFIGS.find((c) => c.id === activeT.id)! : null;

    const nearSpot = HIDING_SPOTS.find((s) => distanceXZ(this.player.x, this.player.z, s.x, s.z) < 3.8);
    const nearRoomCfg = TEACHER_CONFIGS.find((cfg) => {
      const ts = this.teachers.find((t) => t.id === cfg.id);
      return (
        ts &&
        !ts.taskDone &&
        distanceXZ(this.player.x, this.player.z, cfg.taskDeskPos.x, cfg.taskDeskPos.z) < 4.5 &&
        this.player.y < 3.6
      );
    });
    const nearExit = distanceXZ(this.player.x, this.player.z, SECRET_EXIT_POS.x, SECRET_EXIT_POS.z) < 6.0;
    const nearRooftopPad =
      this.player.y >= ROOF_Y - 0.8 &&
      distanceXZ(this.player.x, this.player.z, ROOFTOP_PAD.x, ROOFTOP_PAD.z) < 6.0;

    const roomTasks: RoomTaskView[] = TEACHER_CONFIGS.map((cfg) => {
      const ts = this.teachers.find((t) => t.id === cfg.id)!;
      const status = ts.defeated ? 'cleared' : 'active';
      return {
        teacherId: cfg.id,
        teacherName: cfg.name,
        roomName: `${cfg.roomName} · ${cfg.entranceLabel}`,
        taskTitle: cfg.taskTitle,
        taskDesc: cfg.taskDesc,
        status,
        maxHp: cfg.maxHp,
        hp: ts.hp,
        damage: cfg.damage,
        color: cfg.color,
      };
    });

    const minimapPlayers = [
      {
        x: this.player.x,
        z: this.player.z,
        yaw: this.player.yaw,
        color: '#38bdf8',
        self: true,
        name: 'You',
      },
      ...Array.from(this.remoteRigs.values()).map(({ target }) => ({
        x: target.x,
        z: target.z,
        yaw: target.yaw,
        color: '#22c55e',
        name: target.name,
      })),
    ];

    const minimapTeachers = this.teachers
      .filter((t) => !t.defeated)
      .map((t) => ({
        x: t.x,
        z: t.z,
        mood: t.mood,
        color: TEACHER_CONFIGS.find((c) => c.id === t.id)!.color,
        id: t.id,
      }));

    const minimapRooms = TEACHER_CONFIGS.map((cfg) => {
      const ts = this.teachers.find((t) => t.id === cfg.id)!;
      const status: 'ready' | 'active' | 'cleared' = ts.defeated ? 'cleared' : 'active';
      return {
        x: cfg.roomCenter.x,
        z: cfg.roomCenter.z,
        status,
        label: cfg.roomName,
        color: cfg.color,
      };
    });

    const spectatingTarget = this.spectatingTargetId
      ? this.remoteRigs.get(this.spectatingTargetId)?.target.name || null
      : null;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      victory: this.victory,
      endReason: this.endReason,
      health: Math.round(this.player.health),
      maxHealth: this.player.maxHealth,
      stamina: Math.round(this.player.stamina),
      maxStamina: this.player.maxStamina,
      ammo: this.player.ammo,
      maxAmmo: this.player.maxAmmo,
      reloading: this.player.reloadTimer > 0,
      coins: this.player.coins,
      runCoins: this.runCoins,
      score: this.player.score,
      altitude: Math.max(0, Math.round(this.player.y)),
      zoneName: getZoneName(this.player.x, this.player.y, this.player.z),
      flying: this.player.flying,
      running: this.player.running,
      hiding: this.player.hiding,
      invisible: this.player.invisible,
      speedBoostTimer: this.player.speedBoostTimer,
      speedCooldown: this.player.speedCooldown,
      invisibleCooldown: this.player.invisibleCooldown,
      teleportCooldown: this.player.teleportCooldown,
      scoutMode: false,
      roomsCleared: this.teachers.filter((t) => t.defeated).length,
      totalRooms: this.teachers.length,
      scoutedZonesCount: this.scoutedZones.size,
      activeTeacher:
        activeT && activeCfg
          ? {
              id: activeT.id,
              name: activeCfg.name,
              roomName: activeCfg.roomName,
              hp: Math.round(activeT.hp),
              maxHp: activeT.maxHp,
              damage: activeCfg.damage,
              color: activeCfg.color,
              dialogue: activeT.dialogue,
            }
          : null,
      roomTasks,
      nearRoomTask: nearRoomCfg
        ? {
            teacherId: nearRoomCfg.id,
            roomName: nearRoomCfg.roomName,
            taskTitle: nearRoomCfg.taskTitle,
            blockedByActive: false,
          }
        : null,
      nearHidingSpot: nearSpot ? nearSpot.label : null,
      nearExit,
      nearRooftopPad,
      exitReady: isExitReady(this.teachers),
      runTimeSec: this.runTimeSec,
      toast: this.toastTimer > 0 ? this.toastText : '',
      intro: this.getIntroView(),
      missions: this.missions.map((m) => ({ ...m })),
      activeMissionId: this.activeMissionId,
      cameraPerspective: this.settings.cameraPerspective || 'third',
      spectatingTarget,
      minimapPlayers,
      minimapTeachers,
      minimapRooms,
    });
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      if (this.isSoftwareGl) window.clearTimeout(this.rafId);
      else cancelAnimationFrame(this.rafId);
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.sound.dispose();
    this.textures.dispose();
    this.renderer.dispose();
  }
}
