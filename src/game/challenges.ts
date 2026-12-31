import { ChallengeProgress, DailyChallenge } from './types';

const STORAGE_KEY = 'butter_stack_daily_progress_v1';

export function getTodayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getPreviousDayKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getTodayKey(dt);
}

// Deterministic simple hash so each date gets a consistent fun challenge
function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const CHALLENGE_TEMPLATES: Omit<DailyChallenge, 'dateKey'>[] = [
  {
    title: 'Breezy Morning',
    description: 'Gentle kitchen wind pushes falling pancakes sideways.',
    modifier: 'WIND',
    speedMultiplier: 1.05,
    windStrength: 130,
    widthMultiplier: 1,
    wobbleMultiplier: 1.1,
    goalType: 'HEIGHT',
    goalTarget: 8,
    rewardStars: 30,
    rewardLabel: '+30 Butter Stars',
  },
  {
    title: 'Speedy Griddle',
    description: 'The spatula glides faster across the sunny counter.',
    modifier: 'SPEED',
    speedMultiplier: 1.48,
    windStrength: 0,
    widthMultiplier: 1,
    wobbleMultiplier: 1.0,
    goalType: 'SCORE',
    goalTarget: 12,
    rewardStars: 35,
    rewardLabel: '+35 Butter Stars',
  },
  {
    title: 'Silver Dollar',
    description: 'Cozy petite pancakes demand crisp center drops.',
    modifier: 'NARROW',
    speedMultiplier: 1.12,
    windStrength: 0,
    widthMultiplier: 0.78,
    wobbleMultiplier: 1.05,
    goalType: 'HEIGHT',
    goalTarget: 7,
    rewardStars: 35,
    rewardLabel: '+35 Butter Stars',
  },
  {
    title: 'Wobbly Stack',
    description: 'Fluffy extra-bouncy pancakes sway more as you climb.',
    modifier: 'WOBBLE',
    speedMultiplier: 1.1,
    windStrength: 0,
    widthMultiplier: 0.96,
    wobbleMultiplier: 1.65,
    goalType: 'PERFECTS',
    goalTarget: 3,
    rewardStars: 40,
    rewardLabel: '+40 Butter Stars',
  },
  {
    title: 'Windy Rush',
    description: 'Brisk spatula speed meets a playful cross-breeze.',
    modifier: 'WIND_SPEED',
    speedMultiplier: 1.32,
    windStrength: 165,
    widthMultiplier: 0.96,
    wobbleMultiplier: 1.15,
    goalType: 'HEIGHT',
    goalTarget: 6,
    rewardStars: 50,
    rewardLabel: '+50 Butter Stars',
  },
];

export function getDailyChallenge(date: Date = new Date()): DailyChallenge {
  const dateKey = getTodayKey(date);
  const idx = hashString(dateKey) % CHALLENGE_TEMPLATES.length;
  return {
    dateKey,
    ...CHALLENGE_TEMPLATES[idx],
  };
}

export function loadChallengeProgress(): ChallengeProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        completedDates: [],
        stars: 0,
        streak: 0,
        lastCompletedDate: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<ChallengeProgress>;
    return {
      completedDates: Array.isArray(parsed.completedDates) ? parsed.completedDates : [],
      stars: typeof parsed.stars === 'number' ? parsed.stars : 0,
      streak: typeof parsed.streak === 'number' ? parsed.streak : 0,
      lastCompletedDate:
        typeof parsed.lastCompletedDate === 'string' ? parsed.lastCompletedDate : null,
    };
  } catch {
    return {
      completedDates: [],
      stars: 0,
      streak: 0,
      lastCompletedDate: null,
    };
  }
}

export function completeDailyChallenge(
  challenge: DailyChallenge,
  current: ChallengeProgress
): { progress: ChallengeProgress; rewarded: boolean } {
  if (current.completedDates.includes(challenge.dateKey)) {
    return { progress: current, rewarded: false };
  }
  const prevKey = getPreviousDayKey(challenge.dateKey);
  const newStreak = current.lastCompletedDate === prevKey ? current.streak + 1 : 1;
  const updated: ChallengeProgress = {
    completedDates: [...current.completedDates.slice(-30), challenge.dateKey],
    stars: current.stars + challenge.rewardStars,
    streak: newStreak,
    lastCompletedDate: challenge.dateKey,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota errors
  }
  return { progress: updated, rewarded: true };
}
