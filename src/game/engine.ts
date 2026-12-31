import {
  completeDailyChallenge,
  getDailyChallenge,
  loadChallengeProgress,
} from './challenges';
import {
  exportStackPostcard,
  PLATE_WIDTH,
  PLATE_Y,
  renderFrame,
  WORLD_H,
  WORLD_W,
} from './renderer';
import { SoundEngine } from './sound';
import {
  BatterSpot,
  ChallengeProgress,
  DailyChallenge,
  FloatingText,
  GameMode,
  GamePhase,
  GameSnapshot,
  Pancake,
  Particle,
  SpatulaMood,
  ToppingAnimState,
  ToppingsState,
} from './types';

const BEST_SCORE_KEY = 'butter_stack_best_score_v1';
const SAVED_TOPPINGS_KEY = 'butter_stack_toppings_v1';
const BASE_PANCAKE_THICKNESS = 24;
const GRAVITY = 1580;

function randomSpots(): BatterSpot[] {
  const spots: BatterSpot[] = [];
  const count = 4 + Math.floor(Math.random() * 4);
  for (let i = 0; i < count; i++) {
    spots.push({
      x: (Math.random() - 0.5) * 0.78,
      y: (Math.random() - 0.5) * 0.5,
      r: 1.8 + Math.random() * 2.1,
      alpha: 0.25 + Math.random() * 0.26,
    });
  }
  return spots;
}

function makePancake(
  id: number,
  x: number,
  y: number,
  width: number,
  thickness = BASE_PANCAKE_THICKNESS
): Pancake {
  return {
    id,
    x,
    y,
    width,
    thickness,
    vx: 0,
    vy: 0,
    rotation: 0,
    vRot: 0,
    scaleX: 1,
    scaleY: 1,
    springVx: 0,
    springVy: 0,
    tint: (Math.random() - 0.5) * 2,
    perfect: false,
    spots: randomSpots(),
    wobblePhase: Math.random() * Math.PI * 2,
  };
}

export class ButterStackEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sound = new SoundEngine();
  private onSnapshot: (snap: GameSnapshot) => void;

  private rafId: number | null = null;
  private lastTs = 0;
  private time = 0;
  private nextId = 1;

  private phase: GamePhase = 'TITLE';
  private mode: GameMode = 'CLASSIC';
  private score = 0;
  private bestScore = 0;
  private perfectCount = 0;
  private combo = 0;
  private isNewBest = false;
  private toppleReason: 'MISS' | 'TOPPLE' | null = null;

  private dailyChallenge: DailyChallenge = getDailyChallenge();
  private challengeProgress: ChallengeProgress = loadChallengeProgress();
  private dailyCompletedJustNow = false;

  private stack: Pancake[] = [];
  private activePancake: Pancake | null = null;
  private fallingMiss: Pancake | null = null;
  private toppledStack: Pancake[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private spatulaX = WORLD_W / 2;
  private spatulaY = 240;
  private spatulaTilt = 0;
  private spatulaMood: SpatulaMood = 'idle';
  private moodTimer = 0;
  private spatulaBounce = 0;
  private slidePhase = 0;

  private cameraY = 0;
  private targetCameraY = 0;
  private cameraScale = 1;
  private targetCameraScale = 1;
  private cameraOffsetY = 0;
  private screenShake = 0;
  private towerLeanAngle = 0;
  private targetLeanAngle = 0;
  private leanWarning = 0;
  private lastWobbleWarnTime = 0;
  private windPhase = 0;
  private currentWind = 0; // normalized -1..1

  private toppleTimer = 0;
  private perfectRing: { x: number; y: number; radius: number; alpha: number } | null = null;

  private toppings: ToppingsState = {
    blueberries: 5,
    strawberries: 2,
    whippedCream: true,
    mapleSyrup: true,
    butterPat: false,
  };
  private toppingAnim: ToppingAnimState = {
    creamProgress: 1,
    syrupProgress: 1,
    berryPop: new Array(12).fill(1),
    strawPop: new Array(8).fill(1),
    butterPop: 1,
  };

  private snapshotDirty = true;

  constructor(canvas: HTMLCanvasElement, onSnapshot: (snap: GameSnapshot) => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.onSnapshot = onSnapshot;

    this.loadPersistence();
    this.setupTitleShowcase();
    this.resize();
    this.emitSnapshot();
    this.startLoop();
  }

  private loadPersistence(): void {
    try {
      const best = Number(localStorage.getItem(BEST_SCORE_KEY) || '0');
      if (Number.isFinite(best) && best > 0) this.bestScore = best;
      const savedToppings = localStorage.getItem(SAVED_TOPPINGS_KEY);
      if (savedToppings) {
        const parsed = JSON.parse(savedToppings) as Partial<ToppingsState>;
        this.toppings = {
          blueberries: Math.max(0, Math.min(12, parsed.blueberries ?? 5)),
          strawberries: Math.max(0, Math.min(8, parsed.strawberries ?? 2)),
          whippedCream: Boolean(parsed.whippedCream ?? true),
          mapleSyrup: Boolean(parsed.mapleSyrup ?? true),
          butterPat: Boolean(parsed.butterPat ?? false),
        };
      }
    } catch {
      // ignore storage issues
    }
  }

  private saveToppings(): void {
    try {
      localStorage.setItem(SAVED_TOPPINGS_KEY, JSON.stringify(this.toppings));
    } catch {
      // ignore
    }
  }

  private setupTitleShowcase(): void {
    this.stack = [];
    const widths = [164, 156, 150, 146];
    for (let i = 0; i < widths.length; i++) {
      const p = makePancake(
        this.nextId++,
        WORLD_W / 2 + (i % 2 === 0 ? -3 : 3),
        PLATE_Y - i * BASE_PANCAKE_THICKNESS,
        widths[i]
      );
      this.stack.push(p);
    }
    this.activePancake = null;
    this.fallingMiss = null;
    this.toppledStack = [];
    this.spatulaX = WORLD_W / 2;
    this.spatulaY = 395;
    this.spatulaTilt = -0.05;
    this.spatulaMood = 'happy';
    this.cameraY = 0;
    this.targetCameraY = 0;
    this.towerLeanAngle = 0;
    this.targetLeanAngle = 0;
    this.toppingAnim = {
      creamProgress: 1,
      syrupProgress: 1,
      berryPop: new Array(12).fill(1),
      strawPop: new Array(8).fill(1),
      butterPop: this.toppings.butterPat ? 1 : 0,
    };
  }

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = WORLD_W * dpr;
    this.canvas.height = WORLD_H * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public unlockAudio(): void {
    this.sound.unlock();
  }

  public toggleSfx(): void {
    this.sound.toggleSfx();
    this.snapshotDirty = true;
  }

  public toggleMusic(): void {
    this.sound.toggleMusic();
    this.snapshotDirty = true;
  }

  public setMode(mode: GameMode): void {
    this.sound.unlock();
    this.sound.playClick();
    this.mode = mode;
    this.dailyChallenge = getDailyChallenge();
    this.snapshotDirty = true;
  }

  public startGame(mode?: GameMode): void {
    this.sound.unlock();
    this.sound.playClick();
    if (mode) this.mode = mode;
    this.dailyChallenge = getDailyChallenge();
    this.challengeProgress = loadChallengeProgress();
    this.dailyCompletedJustNow = false;

    this.phase = 'PLAYING';
    this.score = 0;
    this.perfectCount = 0;
    this.combo = 0;
    this.isNewBest = false;
    this.toppleReason = null;
    this.stack = [];
    this.fallingMiss = null;
    this.toppledStack = [];
    this.particles = [];
    this.floatingTexts = [];
    this.perfectRing = null;

    this.cameraY = 0;
    this.targetCameraY = 0;
    this.cameraScale = 1;
    this.targetCameraScale = 1;
    this.towerLeanAngle = 0;
    this.targetLeanAngle = 0;
    this.leanWarning = 0;
    this.screenShake = 0;
    this.slidePhase = -Math.PI * 0.45;
    this.windPhase = 0;
    this.currentWind = 0;
    this.spatulaMood = 'happy';
    this.moodTimer = 0.6;
    this.spatulaBounce = 0.8;

    this.spawnNextPancake();
    this.snapshotDirty = true;
  }

  public openTitle(): void {
    this.sound.unlock();
    this.sound.playClick();
    this.phase = 'TITLE';
    this.toppleReason = null;
    this.setupTitleShowcase();
    this.snapshotDirty = true;
  }

  public openCustomize(): void {
    this.sound.unlock();
    this.sound.playClick();

    // If player has no stacked pancakes yet (e.g. missed #1 or opened from title), give a cozy 5-pancake stack
    if (this.stack.length < 2) {
      this.stack = [];
      const widths = [166, 158, 152, 146, 142];
      for (let i = 0; i < widths.length; i++) {
        this.stack.push(
          makePancake(
            this.nextId++,
            WORLD_W / 2 + (i % 2 === 0 ? -4 : 4),
            PLATE_Y - i * BASE_PANCAKE_THICKNESS,
            widths[i]
          )
        );
      }
    }

    this.phase = 'CUSTOMIZE';
    this.activePancake = null;
    this.fallingMiss = null;
    this.toppledStack = [];
    this.towerLeanAngle = 0;
    this.targetLeanAngle = 0;

    // Fresh playful replay of syrup pour & cream swirl on opening customize
    this.toppingAnim = {
      creamProgress: this.toppings.whippedCream ? 0.05 : 0,
      syrupProgress: this.toppings.mapleSyrup ? 0.05 : 0,
      berryPop: new Array(12).fill(0.1),
      strawPop: new Array(8).fill(0.1),
      butterPop: this.toppings.butterPat ? 0.05 : 0,
    };

    if (this.toppings.mapleSyrup) {
      this.sound.playDrizzle('syrup');
    } else if (this.toppings.whippedCream) {
      this.sound.playDrizzle('cream');
    }

    this.recomputePreviewCamera();
    this.snapshotDirty = true;
  }

  private recomputePreviewCamera(): void {
    const stackHeightPx = Math.max(this.stack.length * BASE_PANCAKE_THICKNESS + 95, 190);
    // Available upper viewport height above customization sheet (~390px)
    const desiredScreenHeight = this.phase === 'CUSTOMIZE' ? 355 : 400;
    this.targetCameraScale = Math.min(1.18, Math.max(0.45, desiredScreenHeight / stackHeightPx));
  }

  public setBlueberries(count: number): void {
    this.sound.unlock();
    const clamped = Math.max(0, Math.min(12, count));
    if (clamped > this.toppings.blueberries) {
      for (let i = this.toppings.blueberries; i < clamped; i++) {
        this.toppingAnim.berryPop[i] = 0.05;
      }
      this.sound.playToppingPop(clamped % 5);
    } else if (clamped < this.toppings.blueberries) {
      this.sound.playClick();
    }
    this.toppings = { ...this.toppings, blueberries: clamped };
    this.saveToppings();
    this.snapshotDirty = true;
  }

  public setStrawberries(count: number): void {
    this.sound.unlock();
    const clamped = Math.max(0, Math.min(8, count));
    if (clamped > this.toppings.strawberries) {
      for (let i = this.toppings.strawberries; i < clamped; i++) {
        this.toppingAnim.strawPop[i] = 0.05;
      }
      this.sound.playToppingPop(clamped % 4 + 2);
    } else if (clamped < this.toppings.strawberries) {
      this.sound.playClick();
    }
    this.toppings = { ...this.toppings, strawberries: clamped };
    this.saveToppings();
    this.snapshotDirty = true;
  }

  public toggleWhippedCream(): void {
    this.sound.unlock();
    const next = !this.toppings.whippedCream;
    this.toppings = { ...this.toppings, whippedCream: next };
    if (next) {
      this.toppingAnim.creamProgress = 0.01;
      this.sound.playDrizzle('cream');
    } else {
      this.sound.playClick();
    }
    this.saveToppings();
    this.snapshotDirty = true;
  }

  public toggleMapleSyrup(): void {
    this.sound.unlock();
    const next = !this.toppings.mapleSyrup;
    this.toppings = { ...this.toppings, mapleSyrup: next };
    if (next) {
      this.toppingAnim.syrupProgress = 0.01;
      this.sound.playDrizzle('syrup');
    } else {
      this.sound.playClick();
    }
    this.saveToppings();
    this.snapshotDirty = true;
  }

  public toggleButterPat(): void {
    this.sound.unlock();
    const next = !this.toppings.butterPat;
    this.toppings = { ...this.toppings, butterPat: next };
    if (next) {
      this.toppingAnim.butterPop = 0.05;
      this.sound.playToppingPop(4);
    } else {
      this.sound.playClick();
    }
    this.saveToppings();
    this.snapshotDirty = true;
  }

  public savePostcard(): void {
    this.sound.unlock();
    this.sound.playPerfect(1);
    const dataUrl = exportStackPostcard(
      this.stack,
      this.toppings,
      this.score,
      this.stack.length
    );
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `butter-stack-${this.stack.length}-pancakes.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  public handleTap(): void {
    this.sound.unlock();
    if (this.phase !== 'PLAYING' || !this.activePancake) return;

    this.phase = 'FALLING';
    this.activePancake.vy = 110;
    this.activePancake.vx = 0;
    this.activePancake.scaleX = 0.94;
    this.activePancake.scaleY = 1.09;
    this.spatulaBounce = 1.1;
    this.spatulaMood = 'happy';
    this.moodTimer = 0.35;
    this.sound.playDrop();
  }

  private getStackTopWorldY(): number {
    if (this.stack.length === 0) return PLATE_Y;
    return this.stack[this.stack.length - 1].y - this.stack[this.stack.length - 1].thickness;
  }

  private spawnNextPancake(): void {
    const h = this.stack.length;
    const widthMult = this.mode === 'DAILY' ? this.dailyChallenge.widthMultiplier : 1;
    const baseWidth = Math.max(116, 158 - Math.min(h * 1.15, 32));
    const jitter = (Math.random() - 0.5) * 26;
    const width = Math.max(92, (baseWidth + jitter) * widthMult);
    const topY = this.getStackTopWorldY();
    const spawnY = topY - 210;

    this.activePancake = makePancake(this.nextId++, this.spatulaX, spawnY, width);
    this.spatulaY = spawnY - this.activePancake.thickness + 6;
    this.targetCameraY = Math.min(0, topY - (WORLD_H - 220));
  }

  private spawnPuffBurst(x: number, y: number, count: number, isPerfect: boolean): void {
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const spread = 55 + Math.random() * 115;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 44,
        y: y - Math.random() * 6,
        vx: side * spread + (Math.random() - 0.5) * 35,
        vy: -35 - Math.random() * 115,
        size: isPerfect ? 5 + Math.random() * 5 : 4 + Math.random() * 4.5,
        color: isPerfect
          ? i % 3 === 0
            ? '#FFE15D'
            : '#FFFDF5'
          : i % 3 === 0
          ? '#F6C672'
          : '#FFF7E0',
        alpha: 0.95,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.78,
        shape: isPerfect && i % 2 === 0 ? 'star' : i % 3 === 0 ? 'crumb' : 'circle',
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 7,
      });
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    subtext: string | undefined,
    color: string,
    stroke: string
  ): void {
    this.floatingTexts.push({
      x: Math.max(90, Math.min(WORLD_W - 90, x)),
      y,
      text,
      subtext,
      color,
      stroke,
      life: 1.05,
      maxLife: 1.05,
      scale: 0.65,
    });
  }

  private checkDailyGoal(): void {
    if (this.mode !== 'DAILY') return;
    if (this.challengeProgress.completedDates.includes(this.dailyChallenge.dateKey)) return;

    const current = this.getDailyGoalCurrent();
    if (current >= this.dailyChallenge.goalTarget) {
      const result = completeDailyChallenge(this.dailyChallenge, this.challengeProgress);
      if (result.rewarded) {
        this.challengeProgress = result.progress;
        this.dailyCompletedJustNow = true;
        this.toppings = { ...this.toppings, butterPat: true };
        this.saveToppings();
        this.sound.playChallengeComplete();
        const topY = this.getStackTopWorldY();
        this.spawnPuffBurst(WORLD_W / 2, topY, 26, true);
        this.spawnFloatingText(
          WORLD_W / 2,
          topY - 68,
          'Challenge Clear!',
          `+${this.dailyChallenge.rewardStars} Butter Stars`,
          '#FFE45E',
          '#6B3A1E'
        );
      }
    }
  }

  private getDailyGoalCurrent(): number {
    switch (this.dailyChallenge.goalType) {
      case 'HEIGHT':
        return this.stack.length;
      case 'PERFECTS':
        return this.perfectCount;
      case 'SCORE':
        return this.score;
    }
  }

  private computeTowerStability(): number {
    if (this.stack.length <= 2) return 0;
    // Weighted center of mass offset relative to plate center
    let sumX = 0;
    let totalW = 0;
    for (let i = 0; i < this.stack.length; i++) {
      const p = this.stack[i];
      const weight = 1 + i * 0.28;
      sumX += (p.x - WORLD_W / 2) * weight;
      totalW += weight;
    }
    const comOffset = sumX / totalW;

    // Also evaluate last-pancake overhang drift
    const topP = this.stack[this.stack.length - 1];
    const baseP = this.stack[0];
    const driftFromBase = (topP.x - baseP.x) * 0.6;
    const wobbleMult = this.mode === 'DAILY' ? this.dailyChallenge.wobbleMultiplier : 1;
    const combined = (comOffset * 0.72 + driftFromBase * 0.45) * wobbleMult;

    // Normalized lean (-1..1+ where |val| >= 1.08 topples the tower!)
    return combined / 56;
  }

  private triggerTopple(direction: number): void {
    this.phase = 'TOPPLE';
    this.toppleReason = 'TOPPLE';
    this.toppleTimer = 1.25;
    this.spatulaMood = 'oops';
    this.moodTimer = 3;
    this.screenShake = 11;
    this.sound.playGameOver();

    // Keep bottom 1-2 pancakes on the plate if possible; topple upper portion dramatically
    const pivotIndex = Math.max(0, Math.min(2, Math.floor(this.stack.length * 0.25)));
    const falling = this.stack.splice(pivotIndex);
    falling.forEach((p, idx) => {
      p.vx = direction * (95 + idx * 32 + Math.random() * 45);
      p.vy = -120 - idx * 24 - Math.random() * 40;
      p.vRot = direction * (2.4 + idx * 0.45);
      this.toppledStack.push(p);
    });
    this.snapshotDirty = true;
  }

  private triggerMiss(p: Pancake): void {
    this.fallingMiss = p;
    this.activePancake = null;
    this.phase = 'TOPPLE';
    this.toppleReason = 'MISS';
    this.toppleTimer = 0.95;
    this.spatulaMood = 'oops';
    this.moodTimer = 3;
    this.screenShake = 6;
    this.fallingMiss.vx = p.x < WORLD_W / 2 ? -90 : 90;
    this.fallingMiss.vRot = p.x < WORLD_W / 2 ? -3.8 : 3.8;
    this.sound.playGameOver();
    this.snapshotDirty = true;
  }

  private finishGameOver(): void {
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.isNewBest = true;
      try {
        localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      } catch {
        // ignore
      }
    }
    this.phase = 'GAME_OVER';
    this.recomputePreviewCamera();
    this.snapshotDirty = true;
  }

  private handleLanding(p: Pancake): void {
    const height = this.stack.length;
    const targetY = this.getStackTopWorldY();
    const supportX = height === 0 ? WORLD_W / 2 : this.stack[height - 1].x;
    const safeHalf =
      height === 0
        ? PLATE_WIDTH * 0.44
        : Math.max(this.stack[height - 1].width * 0.56, 46);

    const offset = p.x - supportX;
    const absOffset = Math.abs(offset);

    if (absOffset > safeHalf) {
      // Complete miss!
      this.triggerMiss(p);
      return;
    }

    const isPerfect = absOffset <= 12;
    p.y = targetY;
    p.vy = 0;
    p.vx = 0;
    p.rotation = 0;
    p.perfect = isPerfect;

    if (isPerfect) {
      p.x = supportX; // crisp satisfying magnet snap
      this.combo += 1;
      this.perfectCount += 1;
      const bonus = 2 + Math.min(this.combo - 1, 3);
      this.score += bonus;
      this.spatulaMood = 'perfect';
      this.moodTimer = 0.85;
      this.spatulaBounce = 1.3;
      this.screenShake = 4.5;
      this.perfectRing = { x: p.x, y: p.y - p.thickness / 2, radius: p.width * 0.45, alpha: 1 };
      this.sound.playPerfect(this.combo);
      this.spawnPuffBurst(p.x, targetY, 18, true);
      this.spawnFloatingText(
        p.x,
        targetY - 52,
        'Perfect!',
        this.combo > 1 ? `×${this.combo} streak  +${bonus}` : `+${bonus}`,
        '#FFE45E',
        '#6B3A1E'
      );
    } else {
      this.combo = 0;
      this.score += 1;
      this.spatulaMood = 'happy';
      this.moodTimer = 0.45;
      this.sound.playLand(height);
      this.spawnPuffBurst(p.x, targetY, 11, false);
      this.spawnFloatingText(p.x, targetY - 40, '+1', undefined, '#FFF9E2', '#7A4320');
    }

    // Squish & spring compression ripple down top 3 pancakes
    p.scaleX = isPerfect ? 1.18 : 1.13;
    p.scaleY = isPerfect ? 0.78 : 0.84;
    for (let i = Math.max(0, height - 3); i < height; i++) {
      const dist = height - i;
      this.stack[i].scaleX = Math.max(this.stack[i].scaleX, 1 + 0.06 / dist);
      this.stack[i].scaleY = Math.min(this.stack[i].scaleY, 1 - 0.08 / dist);
    }

    this.stack.push(p);
    this.activePancake = null;

    // Check daily challenge goal completion!
    this.checkDailyGoal();

    // Check center-of-mass tower lean / topple
    const lean = this.computeTowerStability();
    this.leanWarning = Math.min(Math.abs(lean), 1);
    const maxSway = (this.mode === 'DAILY' ? this.dailyChallenge.wobbleMultiplier : 1) * 0.065;
    this.targetLeanAngle = Math.max(-maxSway * 2, Math.min(maxSway * 2, lean * maxSway));

    if (Math.abs(lean) >= 1.18 && this.stack.length >= 4) {
      this.triggerTopple(lean >= 0 ? 1 : -1);
      return;
    } else if (Math.abs(lean) >= 0.72) {
      this.spatulaMood = 'worried';
      this.moodTimer = 0.9;
      if (this.time - this.lastWobbleWarnTime > 1.2) {
        this.sound.playWobble();
        this.lastWobbleWarnTime = this.time;
      }
    }

    this.phase = 'PLAYING';
    this.spawnNextPancake();
    this.snapshotDirty = true;
  }

  private startLoop(): void {
    this.lastTs = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTs) / 1000;
      this.lastTs = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.update(dt);
      this.draw();

      if (this.snapshotDirty) {
        this.snapshotDirty = false;
        this.emitSnapshot();
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.time += dt;

    // Update wind oscillation during Daily Challenge
    const hasWind =
      this.mode === 'DAILY' && this.dailyChallenge.windStrength > 0;
    if (hasWind) {
      this.windPhase += dt * 0.72;
      const prevRounded = Math.round(this.currentWind * 10);
      this.currentWind = Math.sin(this.windPhase) * 0.88 + Math.sin(this.windPhase * 2.1) * 0.12;
      if (Math.round(this.currentWind * 10) !== prevRounded && this.phase === 'PLAYING') {
        this.snapshotDirty = true;
      }
    } else {
      this.currentWind = 0;
    }

    // Spatula bounce decay & mood timer
    this.spatulaBounce = Math.max(0, this.spatulaBounce - dt * 4.5);
    if (this.moodTimer > 0) {
      this.moodTimer -= dt;
      if (this.moodTimer <= 0 && this.phase === 'PLAYING') {
        this.spatulaMood = this.leanWarning > 0.7 ? 'worried' : 'idle';
      }
    }

    // Smooth camera tracking
    this.cameraY += (this.targetCameraY - this.cameraY) * Math.min(1, dt * 6.5);
    this.cameraScale += (this.targetCameraScale - this.cameraScale) * Math.min(1, dt * 5.5);
    this.cameraOffsetY = this.phase === 'CUSTOMIZE' ? -25 : 0;

    // Gentle tower sway animation
    const swaySpeed = this.mode === 'DAILY' ? this.dailyChallenge.wobbleMultiplier : 1;
    const ambientSway =
      this.phase === 'PLAYING' || this.phase === 'FALLING'
        ? Math.sin(this.time * 2.4 * swaySpeed) *
          (0.006 + this.leanWarning * 0.032) *
          swaySpeed
        : Math.sin(this.time * 1.4) * 0.004;
    this.towerLeanAngle += (this.targetLeanAngle + ambientSway - this.towerLeanAngle) * Math.min(1, dt * 5);

    // Screen shake decay
    this.screenShake = Math.max(0, this.screenShake - dt * 28);

    // Spring-damper pancake squish recovery
    for (const p of this.stack) {
      const k = 180;
      const damp = 14;
      p.springVx += ((1 - p.scaleX) * k - p.springVx * damp) * dt;
      p.springVy += ((1 - p.scaleY) * k - p.springVy * damp) * dt;
      p.scaleX += p.springVx * dt;
      p.scaleY += p.springVy * dt;
    }

    // Update topping entrance animations
    if (this.toppings.whippedCream && this.toppingAnim.creamProgress < 1) {
      this.toppingAnim.creamProgress = Math.min(1, this.toppingAnim.creamProgress + dt * 1.85);
    }
    if (this.toppings.mapleSyrup && this.toppingAnim.syrupProgress < 1) {
      this.toppingAnim.syrupProgress = Math.min(1, this.toppingAnim.syrupProgress + dt * 0.92);
    }
    if (this.toppings.butterPat && this.toppingAnim.butterPop < 1) {
      this.toppingAnim.butterPop = Math.min(1, this.toppingAnim.butterPop + dt * 3.8);
    }
    for (let i = 0; i < 12; i++) {
      if (this.toppingAnim.berryPop[i] < 1) {
        this.toppingAnim.berryPop[i] = Math.min(1, this.toppingAnim.berryPop[i] + dt * 4.5);
      }
    }
    for (let i = 0; i < 8; i++) {
      if (this.toppingAnim.strawPop[i] < 1) {
        this.toppingAnim.strawPop[i] = Math.min(1, this.toppingAnim.strawPop[i] + dt * 4.2);
      }
    }

    // Update state machine
    if (this.phase === 'TITLE') {
      this.spatulaX = WORLD_W / 2 + Math.sin(this.time * 1.2) * 58;
      this.spatulaTilt = Math.cos(this.time * 1.2) * 0.08;
      this.spatulaY = 395;
    } else if (this.phase === 'PLAYING' && this.activePancake) {
      const h = this.stack.length;
      const baseSpeed = 1.65 + Math.min(h * 0.075, 1.35);
      const speedMult = this.mode === 'DAILY' ? this.dailyChallenge.speedMultiplier : 1;
      this.slidePhase += dt * baseSpeed * speedMult;

      const travelHalf = Math.min(132, WORLD_W * 0.5 - this.activePancake.width * 0.5 - 16);
      const nextX = WORLD_W / 2 + Math.sin(this.slidePhase) * travelHalf;
      const vx = (nextX - this.spatulaX) / dt;
      this.spatulaX = nextX;
      this.spatulaTilt = Math.max(-0.18, Math.min(0.18, vx * 0.00038));
      this.activePancake.x = this.spatulaX;
      this.activePancake.rotation =
        Math.sin(this.time * 4.5 + this.activePancake.wobblePhase) * 0.032 +
        this.spatulaTilt * 0.4;
    } else if (this.phase === 'FALLING' && this.activePancake) {
      const p = this.activePancake;
      // Apply daily breeze wind acceleration in midair
      if (hasWind) {
        p.vx += this.currentWind * this.dailyChallenge.windStrength * dt;
      }
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += (p.vx * 0.0012 - p.rotation) * Math.min(1, dt * 8);

      const targetY = this.getStackTopWorldY();
      if (p.y >= targetY) {
        this.handleLanding(p);
      }
    } else if (this.phase === 'TOPPLE') {
      this.toppleTimer -= dt;
      if (this.fallingMiss) {
        this.fallingMiss.vy += GRAVITY * dt;
        this.fallingMiss.x += this.fallingMiss.vx * dt;
        this.fallingMiss.y += this.fallingMiss.vy * dt;
        this.fallingMiss.rotation += this.fallingMiss.vRot * dt;
      }
      for (const p of this.toppledStack) {
        p.vy += GRAVITY * 0.9 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.vRot * dt;
      }
      if (this.toppleTimer <= 0) {
        this.finishGameOver();
      }
    }

    // Perfect ring animation
    if (this.perfectRing) {
      this.perfectRing.radius += dt * 195;
      this.perfectRing.alpha -= dt * 2.2;
      if (this.perfectRing.alpha <= 0) this.perfectRing = null;
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += 320 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rotation += pt.vRot * dt;
      pt.alpha = Math.max(0, pt.life / pt.maxLife);
    }

    // Floating score texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y -= 52 * dt;
      ft.scale += (1 - ft.scale) * Math.min(1, dt * 14);
    }
  }

  private draw(): void {
    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake * 1.4 : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake * 1.1 : 0;
    const previewBaseY = this.phase === 'CUSTOMIZE' ? 392 : 440;

    renderFrame(this.ctx, {
      phase: this.phase,
      time: this.time,
      cameraY: this.cameraY,
      cameraScale: this.cameraScale,
      cameraOffsetY: this.cameraOffsetY,
      screenShakeX: shakeX,
      screenShakeY: shakeY,
      stack: this.stack,
      activePancake: this.activePancake,
      fallingMiss: this.fallingMiss,
      toppledStack: this.toppledStack,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      spatulaX: this.spatulaX,
      spatulaY: this.spatulaY,
      spatulaTilt: this.spatulaTilt,
      spatulaMood: this.spatulaMood,
      spatulaBounce: this.spatulaBounce,
      towerLeanAngle: this.towerLeanAngle,
      windVelocity: this.currentWind,
      showWind: this.mode === 'DAILY' && this.dailyChallenge.windStrength > 0,
      toppings: this.toppings,
      toppingAnim: this.toppingAnim,
      dropGuideAlpha: this.phase === 'PLAYING' ? 0.9 : 0,
      perfectRing: this.perfectRing,
      previewCenterX: WORLD_W / 2,
      previewBaseY,
    });
  }

  private emitSnapshot(): void {
    this.onSnapshot({
      phase: this.phase,
      mode: this.mode,
      score: this.score,
      bestScore: this.bestScore,
      height: this.stack.length,
      perfectCount: this.perfectCount,
      combo: this.combo,
      leanWarning: this.leanWarning,
      toppleReason: this.toppleReason,
      isNewBest: this.isNewBest,
      windSpeed: this.currentWind,
      dailyChallenge: this.dailyChallenge,
      challengeProgress: this.challengeProgress,
      dailyGoalCurrent: this.getDailyGoalCurrent(),
      dailyCompletedJustNow: this.dailyCompletedJustNow,
      dailyAlreadyDone: this.challengeProgress.completedDates.includes(
        this.dailyChallenge.dateKey
      ),
      toppings: { ...this.toppings },
      sfxMuted: this.sound.isSfxMuted(),
      musicMuted: this.sound.isMusicMuted(),
    });
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.sound.dispose();
  }
}
