export type GamePhase = 'title' | 'intro' | 'playing' | 'paused' | 'gameover';

export type TimeOfDay = 'day' | 'sunset' | 'night';

export type WeatherMode = 'clear' | 'rain' | 'windy' | 'fog';

export type TeacherId = 'sawant' | 'shinde' | 'rote' | 'sable' | 'patil';

export type TeacherMood =
  | 'waiting'
  | 'patrol'
  | 'angry'
  | 'chase'
  | 'detecting'
  | 'stunned'
  | 'defeated';

export type RoomTaskStatus = 'ready' | 'active' | 'cleared';

export type CameraPerspective = 'first' | 'second' | 'third';

export type MissionId =
  | 'scout_school'
  | 'complete_tasks'
  | 'defeat_sawant'
  | 'defeat_all_teachers'
  | 'defeat_patil'
  | 'final_escape';

export type PowerId = 'fly' | 'speed' | 'invisible' | 'teleport';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AABB {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  climbable?: boolean;
  label?: string;
}

export interface ZoneDef {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  y?: number;
  color: string;
}

export interface HidingSpotDef {
  id: string;
  x: number;
  y: number;
  z: number;
  zone: string;
  label: string;
}

export interface PowerupDef {
  id: string;
  kind: 'energy' | 'ammo' | 'medkit' | 'cloak';
  label: string;
  x: number;
  y: number;
  z: number;
  color: number;
}

export interface CoinDef {
  id: string;
  x: number;
  y: number;
  z: number;
}

export interface SkinDef {
  id: string;
  name: string;
  shirt: string;
  pants: string;
  accent: string;
  cape: string;
  hair: string;
  cost: number;
  description: string;
}

export interface PowerCatalogDef {
  id: PowerId;
  name: string;
  keyBind: string;
  cost: number;
  cooldown: number;
  description: string;
  color: string;
}

export interface TeacherConfig {
  id: TeacherId;
  name: string;
  title: string;
  roomName: string;
  roomCenter: Vec3;
  entrancePos: Vec3;
  entranceLabel: string;
  entranceFacing: 'north' | 'south' | 'east' | 'west';
  taskDeskPos: Vec3;
  taskTitle: string;
  taskDesc: string;
  powerTitle: string;
  powerDesc: string;
  maxHp: number;
  damage: number;
  speedPatrol: number;
  speedChase: number;
  detectRange: number;
  detectHiddenRange: number;
  catchRange: number;
  color: string;
  coatColor: number;
  trouserColor: number;
  skinColor: number;
  hairColor: number;
  accentColor: number;
  scale: number;
  dialogues: {
    waiting: string;
    angry: string[];
    hiddenFound: string;
    hit: string[];
    caught: string;
    defeated: string;
  };
}

export interface MissionDef {
  id: MissionId;
  title: string;
  shortDesc: string;
  reward: number;
  target: number;
  zoneHint: string;
}

export interface MissionProgress {
  id: MissionId;
  progress: number;
  completed: boolean;
}

export interface RoomTaskView {
  teacherId: TeacherId;
  teacherName: string;
  roomName: string;
  taskTitle: string;
  taskDesc: string;
  status: RoomTaskStatus;
  maxHp: number;
  hp: number;
  damage: number;
  color: string;
}

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  grounded: boolean;
  onWall: boolean;
  climbing: boolean;
  flying: boolean;
  running: boolean;
  hiding: boolean;
  hidingSpotId: string | null;
  invisible: boolean;
  invisibleTimer: number;
  speedBoostTimer: number;
  speedCooldown: number;
  invisibleCooldown: number;
  teleportCooldown: number;
  jumpsLeft: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  ammo: number;
  maxAmmo: number;
  fireCooldown: number;
  reloadTimer: number;
  hurtTimer: number;
  invulnTimer: number;
  squashX: number;
  squashY: number;
  walkCycle: number;
  coins: number;
  score: number;
}

export interface TeacherState {
  id: TeacherId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  mood: TeacherMood;
  taskDone: boolean;
  defeated: boolean;
  stateTimer: number;
  stunTimer: number;
  hitFlashTimer: number;
  dialogue: string;
  dialogueTimer: number;
  alertLevel: number;
}

export interface ProjectileState {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  damage: number;
}

export interface RemotePlayer {
  id: string;
  name: string;
  skinId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  flying: boolean;
  invisible: boolean;
  hiding: boolean;
  trickTimer: number;
  running: boolean;
  health: number;
  spectating: boolean;
  isHost: boolean;
}

export interface RoomInfo {
  code: string;
  isPrivate: boolean;
  hostId: string;
  playerCount: number;
  maxPlayers: number;
  mode: 'coop' | 'race' | 'survival';
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  players: Array<{
    id: string;
    name: string;
    skinId: string;
    isHost: boolean;
    spectating: boolean;
    ready: boolean;
    score: number;
  }>;
}

export interface SaveData {
  playerName: string;
  coins: number;
  bestScore: number;
  bestTimeSec: number | null;
  selectedSkin: string;
  unlockedSkins: string[];
  unlockedPowers: PowerId[];
  completedMissions: MissionId[];
  totalEscapes: number;
  settings: GameSettings;
}

export interface GameSettings {
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  showTouchControls: 'auto' | 'on' | 'off';
  sensitivity: number;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  graphicsQuality: 'high' | 'balanced';
  cameraPerspective: CameraPerspective;
}

export interface IntroTeacherSpotlight {
  id: TeacherId;
  index: number; // 1..5
  total: number;
  name: string;
  role: string;
  roomName: string;
  entranceLabel: string;
  color: string;
  hp: number;
  damage: number;
  speed: number;
  detectHiddenRange: number;
  powerTitle: string;
  powerDesc: string;
  quote: string;
  isBoss: boolean;
}

export interface IntroViewState {
  active: boolean;
  progress: number; // 0..1
  stepIndex: number; // 0..5 (0 = bunking school, 1..5 = teachers)
  totalSteps: number;
  title: string;
  caption: string;
  teacher?: IntroTeacherSpotlight;
}

export interface HudSnapshot {
  phase: GamePhase;
  victory: boolean;
  endReason: string;
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  coins: number;
  runCoins: number;
  score: number;
  altitude: number;
  zoneName: string;
  flying: boolean;
  running: boolean;
  hiding: boolean;
  invisible: boolean;
  speedBoostTimer: number;
  speedCooldown: number;
  invisibleCooldown: number;
  teleportCooldown: number;
  scoutMode: boolean;
  roomsCleared: number;
  totalRooms: number;
  scoutedZonesCount: number;
  activeTeacher: {
    id: TeacherId;
    name: string;
    roomName: string;
    hp: number;
    maxHp: number;
    damage: number;
    color: string;
    dialogue: string;
  } | null;
  roomTasks: RoomTaskView[];
  nearRoomTask: {
    teacherId: TeacherId;
    roomName: string;
    taskTitle: string;
    blockedByActive: boolean;
  } | null;
  nearHidingSpot: string | null;
  nearExit: boolean;
  nearRooftopPad: boolean;
  exitReady: boolean;
  runTimeSec: number;
  toast: string;
  intro: IntroViewState;
  missions: MissionProgress[];
  activeMissionId: MissionId;
  cameraPerspective: CameraPerspective;
  spectatingTarget: string | null;
  minimapPlayers: Array<{ x: number; z: number; yaw: number; color: string; self?: boolean; name: string }>;
  minimapTeachers: Array<{ x: number; z: number; mood: TeacherMood; color: string; id: TeacherId }>;
  minimapRooms: Array<{ x: number; z: number; status: RoomTaskStatus; label: string; color: string }>;
}

export const SKINS: SkinDef[] = [
  {
    id: 'sky_blazer',
    name: 'Sky Blazer',
    shirt: '#1d4ed8',
    pants: '#1e293b',
    accent: '#f59e0b',
    cape: '#b91c1c',
    hair: '#24170f',
    cost: 0,
    description: 'Classic C.K. Goyal navy blazer with gold crest.',
  },
  {
    id: 'solar_ace',
    name: 'Solar Ace',
    shirt: '#ea580c',
    pants: '#1f2937',
    accent: '#fde047',
    cape: '#f59e0b',
    hair: '#3b2416',
    cost: 120,
    description: 'Sporty orange flight jacket with warm amber trim.',
  },
  {
    id: 'mint_ninja',
    name: 'Shadow Scout',
    shirt: '#0f766e',
    pants: '#0f172a',
    accent: '#5eead4',
    cape: '#115e59',
    hair: '#111827',
    cost: 180,
    description: 'Tactical campus jacket built for stealth scouting.',
  },
  {
    id: 'royal_captain',
    name: 'House Captain',
    shirt: '#7f1d1d',
    pants: '#f8fafc',
    accent: '#facc15',
    cape: '#991b1b',
    hair: '#1c1917',
    cost: 260,
    description: 'Maroon prefect uniform with golden shoulder stripes.',
  },
  {
    id: 'cloud_ranger',
    name: 'Cloud Ranger',
    shirt: '#0369a1',
    pants: '#334155',
    accent: '#bae6fd',
    cape: '#0284c7',
    hair: '#451a03',
    cost: 340,
    description: 'Sleek sky-blue windbreaker designed for rooftop runs.',
  },
];

export const POWER_CATALOG: PowerCatalogDef[] = [
  {
    id: 'fly',
    name: 'Sky Fly',
    keyBind: 'F',
    cost: 0,
    cooldown: 0,
    description: 'Soar freely above school rooftops and rooms.',
    color: '#38bdf8',
  },
  {
    id: 'speed',
    name: 'Sprint Boost',
    keyBind: 'Shift',
    cost: 0,
    cooldown: 6,
    description: 'Quick burst of speed to kite angry teachers.',
    color: '#f97316',
  },
  {
    id: 'invisible',
    name: 'Stealth Cloak',
    keyBind: 'Q',
    cost: 0,
    cooldown: 14,
    description: 'Vanish briefly. Shinde Madam can still sense you!',
    color: '#14b8a6',
  },
  {
    id: 'teleport',
    name: 'Short Blink',
    keyBind: 'T',
    cost: 80,
    cooldown: 10,
    description: 'Dash 14m forward to reposition fast.',
    color: '#facc15',
  },
];

/**
 * Every teacher starts active immediately — no timers or task gates!
 * Each teacher owns a detached classroom building with a DIFFERENT entrance direction.
 * Speed stays fair (~7.0–7.7) across all 5 while HP & power scale sharply.
 */
export const TEACHER_CONFIGS: TeacherConfig[] = [
  {
    id: 'sawant',
    name: 'काळ्या सावंत',
    title: 'PT Master',
    roomName: 'PT Office & Gym Wing',
    roomCenter: { x: -53, y: 0, z: 6 },
    entrancePos: { x: -40, y: 0, z: 6 },
    entranceLabel: 'East Gym Double Doors',
    entranceFacing: 'east',
    taskDeskPos: { x: -54, y: 0, z: 6 },
    taskTitle: 'Bonus: Hide PT Stopwatch',
    taskDesc: 'Optional prank inside the PT Wing (East entrance) for bonus score & coins.',
    powerTitle: 'Whistle Rush',
    powerDesc: 'Charges straight out of the PT Wing to pressure you quickly with close-range PT hits.',
    maxHp: 100,
    damage: 16,
    speedPatrol: 4.5,
    speedChase: 7.0,
    detectRange: 260,
    detectHiddenRange: 0,
    catchRange: 2.0,
    color: '#ef4444',
    coatColor: 0xe2e8f0,
    trouserColor: 0x7c2d12,
    skinColor: 0xdca57a,
    hairColor: 0x1c1917,
    accentColor: 0xdc2626,
    scale: 1.08,
    dialogues: {
      waiting: 'Heading out from the PT Wing!',
      angry: ['I saw you flying over C.K. Goyal!', 'No escaping PT period!', 'Drop the blaster and run laps!'],
      hiddenFound: 'Found you behind that locker!',
      hit: ['Hey! Watch the whistle!', 'Whoa—good stun shot!'],
      caught: 'Caught you! 100 push-ups right now!',
      defeated: 'Ugh... dizzy... PT class dismissed!',
    },
  },
  {
    id: 'shinde',
    name: 'Shinde Madam',
    title: 'Science Teacher',
    roomName: 'Science Lab Building',
    roomCenter: { x: 53, y: 0, z: -44 },
    entrancePos: { x: 66, y: 0, z: -44 },
    entranceLabel: 'East Garden Glass Ramp',
    entranceFacing: 'east',
    taskDeskPos: { x: 51, y: 0, z: -44 },
    taskTitle: 'Bonus: Mix Fizzy Beaker',
    taskDesc: 'Optional experiment prank inside Science Lab (enter from East garden ramp).',
    powerTitle: 'Heat-Scan Goggles',
    powerDesc: 'Detects hidden students up to 10.5m away—even inside lockers and garden hedges.',
    maxHp: 140,
    damage: 22,
    speedPatrol: 4.5,
    speedChase: 7.2,
    detectRange: 260,
    detectHiddenRange: 10.5,
    catchRange: 2.05,
    color: '#d946ef',
    coatColor: 0x831843,
    trouserColor: 0x3b0764,
    skinColor: 0xe3af86,
    hairColor: 0x171717,
    accentColor: 0xfde047,
    scale: 1.03,
    dialogues: {
      waiting: 'Scanning campus from Science Lab!',
      angry: ['I detected your heat signature!', 'You cannot hide from my lab glasses!', 'Zero marks for bunking!'],
      hiddenFound: 'I sensed you through the cabinet!',
      hit: ['My goggles!', 'Careful with that blaster near glass!'],
      caught: 'Caught! Detention in the lab!',
      defeated: 'Okay, okay... experiment canceled!',
    },
  },
  {
    id: 'rote',
    name: 'Rote Sir',
    title: 'Class 10-B Teacher',
    roomName: 'Class 10-B Block',
    roomCenter: { x: 53, y: 0, z: 10 },
    entrancePos: { x: 40, y: 0, z: 10 },
    entranceLabel: 'West Veranda Doorway',
    entranceFacing: 'west',
    taskDeskPos: { x: 54, y: 0, z: 10 },
    taskTitle: 'Bonus: Doodle Chalkboard',
    taskDesc: 'Optional prank inside Class 10-B (enter via West covered veranda).',
    powerTitle: 'Surprise Patrol',
    powerDesc: 'Flanks across open walkways fast, deals 28 DMG, and spots hidden students within 4.5m.',
    maxHp: 180,
    damage: 28,
    speedPatrol: 4.7,
    speedChase: 7.3,
    detectRange: 260,
    detectHiddenRange: 4.5,
    catchRange: 2.1,
    color: '#f59e0b',
    coatColor: 0x92400e,
    trouserColor: 0x334155,
    skinColor: 0xdaa075,
    hairColor: 0x4b5563,
    accentColor: 0x16a34a,
    scale: 1.06,
    dialogues: {
      waiting: 'Checking Class 10-B veranda!',
      angry: ['SURPRISE patrol!', 'Get back inside 10-B right now!', 'Quiz time is NOT optional!'],
      hiddenFound: 'Surprise! Found your hiding spot!',
      hit: ['Whoa! My glasses spun!', 'Not the stun blaster!'],
      caught: 'Surprise slip signed!',
      defeated: 'No more chalk... I need a break!',
    },
  },
  {
    id: 'sable',
    name: 'Sable Madam',
    title: 'Head Librarian',
    roomName: 'Library Pavilion',
    roomCenter: { x: -53, y: 0, z: -44 },
    entrancePos: { x: -53, y: 0, z: -32 },
    entranceLabel: 'South Columned Portico',
    entranceFacing: 'south',
    taskDeskPos: { x: -53, y: 0, z: -47 },
    taskTitle: 'Bonus: Stamp Comic Log',
    taskDesc: 'Optional prank inside the Library Pavilion (South columned steps).',
    powerTitle: 'Silent Heavy Slam',
    powerDesc: 'Tanky corridor guard (220 HP) dealing 34 DMG with 5.5m hidden-student detection.',
    maxHp: 220,
    damage: 34,
    speedPatrol: 4.4,
    speedChase: 7.3,
    detectRange: 260,
    detectHiddenRange: 5.5,
    catchRange: 2.15,
    color: '#0d9488',
    coatColor: 0x115e59,
    trouserColor: 0x1e293b,
    skinColor: 0xe0aa80,
    hairColor: 0x292524,
    accentColor: 0xf97316,
    scale: 1.05,
    dialogues: {
      waiting: 'Leaving the Library Pavilion!',
      angry: ['SILENCE on campus!', 'No flying near my bookshelves!', 'Hand over your library card!'],
      hiddenFound: 'You cannot hide from the Librarian!',
      hit: ['Hey! Inside voice and no blasting!', 'My reading glasses!'],
      caught: 'Library fine doubled!',
      defeated: 'Fine... go read on the rooftop!',
    },
  },
  {
    id: 'patil',
    name: 'DoraemonPatil',
    title: 'Principal · Final Boss',
    roomName: "Principal's Main Block",
    roomCenter: { x: 0, y: 0, z: -50 },
    entrancePos: { x: 0, y: 0, z: -36 },
    entranceLabel: 'South Grand Arch Entrance',
    entranceFacing: 'south',
    taskDeskPos: { x: 0, y: 0, z: -53 },
    taskTitle: 'Bonus: Stamp Holiday Notice',
    taskDesc: 'Optional prank inside the Principal’s Main Block (under the clocktower).',
    powerTitle: 'Boss Gadget Aura',
    powerDesc: 'Giant final boss (320 HP, 44 DMG) with wide 2.45m reach and 8.5m stealth sense.',
    maxHp: 320,
    damage: 44,
    speedPatrol: 4.6,
    speedChase: 7.6,
    detectRange: 280,
    detectHiddenRange: 8.5,
    catchRange: 2.45,
    color: '#b91c1c',
    coatColor: 0x7f1d1d,
    trouserColor: 0xfef3c7,
    skinColor: 0xd39567,
    hairColor: 0xe5e7eb,
    accentColor: 0xfacc15,
    scale: 1.32,
    dialogues: {
      waiting: 'Stepping out of the Main Block!',
      angry: ['WHO BUNKED C.K. GOYAL SCHOOL?!', 'All teachers — catch that flying student!', 'Face the Principal’s full power!'],
      hiddenFound: 'Thought you could fool the Principal?!',
      hit: ['Arre! Heavy stun shot!', 'That blaster actually stings!'],
      caught: 'RED INK diary note for you!',
      defeated: 'Alright... you win! Holiday approved!',
    },
  },
];

export const MISSIONS: MissionDef[] = [
  {
    id: 'scout_school',
    title: 'Explore Big C.K. Goyal Campus',
    shortDesc: 'Visit 3 different buildings, fields, or wings across the 240m campus.',
    reward: 50,
    target: 3,
    zoneHint: 'Campus Grounds & Wings',
  },
  {
    id: 'complete_tasks',
    title: 'Pull Off 5 Classroom Pranks',
    shortDesc: 'Optional: enter each classroom’s unique doorway and press [E] / USE inside.',
    reward: 120,
    target: 5,
    zoneHint: 'All 5 Detached Classrooms',
  },
  {
    id: 'defeat_sawant',
    title: 'Knock Out काळ्या सावंत',
    shortDesc: 'Use the Stun Blaster to knock out the pursuing PT Master.',
    reward: 80,
    target: 1,
    zoneHint: 'Chases Immediately',
  },
  {
    id: 'defeat_all_teachers',
    title: 'Knock Out All 5 Teachers',
    shortDesc: 'Use flying, cover, and your Stun Blaster to defeat every chasing teacher.',
    reward: 200,
    target: 5,
    zoneHint: 'Open Campus Chase',
  },
  {
    id: 'defeat_patil',
    title: 'Defeat Principal DoraemonPatil',
    shortDesc: 'Knock out the high-power Final Boss patrolling out of the Main Block.',
    reward: 160,
    target: 1,
    zoneHint: "Main Block & Quad",
  },
  {
    id: 'final_escape',
    title: 'Escape C.K. Goyal School',
    shortDesc: 'After defeating all 5 teachers, escape via the Rooftop Pad or NW Secret Gate.',
    reward: 250,
    target: 1,
    zoneHint: 'Rooftop Pad or NW Secret Gate',
  },
];

export const WORLD_HALF = 120;
export const ROOF_Y = 12.2;
export const FLOOR_HEIGHT = 4.0;
