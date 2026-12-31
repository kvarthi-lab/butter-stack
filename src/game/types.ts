export type GameMode = 'CLASSIC' | 'DAILY';

export type GamePhase =
  | 'TITLE'
  | 'PLAYING'
  | 'FALLING'
  | 'TOPPLE'
  | 'GAME_OVER'
  | 'CUSTOMIZE';

export type SpatulaMood = 'idle' | 'happy' | 'perfect' | 'worried' | 'oops';

export interface BatterSpot {
  x: number; // normalized -0.45..0.45 of width
  y: number; // normalized -0.35..0.35 of thickness
  r: number;
  alpha: number;
}

export interface Pancake {
  id: number;
  x: number; // center x relative to logical canvas
  y: number; // bottom y in world coords (plate top = 0, negative goes UP)
  width: number;
  thickness: number;
  vx: number;
  vy: number;
  rotation: number;
  vRot: number;
  scaleX: number;
  scaleY: number;
  springVx: number;
  springVy: number;
  tint: number; // -1..1 slight browning variation
  perfect: boolean;
  spots: BatterSpot[];
  wobblePhase: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  shape: 'circle' | 'star' | 'crumb';
  rotation: number;
  vRot: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  subtext?: string;
  color: string;
  stroke: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface ToppingsState {
  blueberries: number; // 0..12
  strawberries: number; // 0..8
  whippedCream: boolean;
  mapleSyrup: boolean;
  butterPat: boolean; // bonus unlocked / awarded on daily challenge
}

export interface ToppingAnimState {
  creamProgress: number; // 0..1 bounce/swirl progress
  syrupProgress: number; // 0..1 pour & drip progress
  berryPop: number[]; // per-berry pop-in scale 0..1
  strawPop: number[]; // per-strawberry pop-in scale 0..1
  butterPop: number; // 0..1 golden butter pat drop
}

export type ChallengeModifier =
  | 'WIND'
  | 'SPEED'
  | 'NARROW'
  | 'WOBBLE'
  | 'WIND_SPEED';

export interface DailyChallenge {
  dateKey: string; // YYYY-MM-DD
  title: string;
  description: string;
  modifier: ChallengeModifier;
  speedMultiplier: number;
  windStrength: number; // horizontal acceleration px/s^2
  widthMultiplier: number;
  wobbleMultiplier: number;
  goalType: 'HEIGHT' | 'PERFECTS' | 'SCORE';
  goalTarget: number;
  rewardStars: number;
  rewardLabel: string;
}

export interface ChallengeProgress {
  completedDates: string[];
  stars: number;
  streak: number;
  lastCompletedDate: string | null;
}

export interface GameSnapshot {
  phase: GamePhase;
  mode: GameMode;
  score: number;
  bestScore: number;
  height: number;
  perfectCount: number;
  combo: number;
  leanWarning: number; // 0..1
  toppleReason: 'MISS' | 'TOPPLE' | null;
  isNewBest: boolean;
  windSpeed: number; // signed current wind strength (-1..1) for HUD indicator
  dailyChallenge: DailyChallenge;
  challengeProgress: ChallengeProgress;
  dailyGoalCurrent: number;
  dailyCompletedJustNow: boolean;
  dailyAlreadyDone: boolean;
  toppings: ToppingsState;
  sfxMuted: boolean;
  musicMuted: boolean;
}
