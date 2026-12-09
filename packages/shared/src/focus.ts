import { z } from 'zod';
import { DEFAULT_GAME_CONFIG, type Difficulty, type GameConfig } from './config';
import type { MeDto } from './types';

/**
 * Modul Focus (Pomodoro, Versiunea 2). Cronometrul rulează pe mobil; serverul notează începutul
 * și, la final, verifică durata reală (cel puțin 95% din cea planificată).
 */
export const FOCUS_STATUSES = ['RUNNING', 'COMPLETED', 'INTERRUPTED'] as const;
export type FocusStatus = (typeof FOCUS_STATUSES)[number];

export const startFocusSchema = z.object({
  taskId: z.uuid({ error: 'Activitate invalidă' }).optional(),
  minutes: z
    .number({ error: 'Durata trebuie să fie un număr' })
    .int({ error: 'Durata trebuie să fie în minute întregi' })
    .min(DEFAULT_GAME_CONFIG.focusMinMinutes, { error: `Cel puțin ${DEFAULT_GAME_CONFIG.focusMinMinutes} minute` })
    .max(DEFAULT_GAME_CONFIG.focusMaxMinutes, { error: `Cel mult ${DEFAULT_GAME_CONFIG.focusMaxMinutes} de minute` })
    .default(DEFAULT_GAME_CONFIG.focusDefaultMinutes),
});
export type StartFocusInput = z.input<typeof startFocusSchema>;

/** Sesiunea e completă dacă a trecut cel puțin 95% din durata planificată. */
export function focusOutcome(
  startedAt: Date,
  now: Date,
  plannedSeconds: number,
  config: GameConfig = DEFAULT_GAME_CONFIG,
): 'COMPLETED' | 'INTERRUPTED' {
  return now.getTime() - startedAt.getTime() >= plannedSeconds * 1000 * config.focusMinRatio ? 'COMPLETED' : 'INTERRUPTED';
}

/** XP-ul bonus al unei sesiuni: după dificultatea activității; fără activitate sau peste limita zilei, 0. */
export function focusRewardXp(
  difficulty: Difficulty | null,
  rewardedToday: number,
  config: GameConfig = DEFAULT_GAME_CONFIG,
): number {
  if (!difficulty || rewardedToday >= config.focusRewardedPerDay) return 0;
  return config.focusXp[difficulty];
}

/** Pauza după o sesiune completă: 5 minute, iar după fiecare a 4-a sesiune, 15. */
export function focusBreakMinutes(completedToday: number, config: GameConfig = DEFAULT_GAME_CONFIG): number {
  return completedToday > 0 && completedToday % config.focusLongBreakEvery === 0
    ? config.focusLongBreakMinutes
    : config.focusBreakMinutes;
}

/** Monstrul din ecranul Focus: mai mare la dificultăți mai mari. */
export function focusMonster(difficulty: Difficulty | null): { name: string; icon: string; boss: boolean } {
  if (difficulty === 'HARD') return { name: 'Boss-ul amânării', icon: '🐉', boss: true };
  if (difficulty === 'MEDIUM') return { name: 'Ogrul distragerii', icon: '👹', boss: false };
  return { name: 'Goblinul notificărilor', icon: '👺', boss: false };
}

export interface FocusSessionDto {
  id: string;
  taskId: string | null;
  taskTitle: string | null;
  difficulty: Difficulty | null;
  plannedSeconds: number;
  startedAt: string;
  endedAt: string | null;
  status: FocusStatus;
  rewardXp: number;
}

export interface FocusSummaryDto {
  /** Sesiunea în curs, dacă există (ca aplicația să o poată relua). */
  running: FocusSessionDto | null;
  completedToday: number;
  rewardedToday: number;
  rewardedPerDay: number;
  completedTotal: number;
  /** Pauza recomandată după ultima sesiune completă. */
  breakMinutes: number;
  recent: FocusSessionDto[];
}

export interface FocusActionResponse {
  session: FocusSessionDto;
  summary: FocusSummaryDto;
  user: MeDto;
}
