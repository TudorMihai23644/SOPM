/**
 * Realizările (Versiunea 2): se câștigă, nu se cumpără. Fiecare dă o insignă și 20 de monede,
 * o singură dată. Serverul calculează statisticile și decide; clientul doar afișează progresul.
 */
export const ACHIEVEMENT_COINS = 20;

export const ACHIEVEMENT_METRICS = [
  'onTimeTasks',
  'cleanDayRun',
  'streak',
  'level',
  'purchases',
  'validatedQuests',
  'focusSessions',
] as const;
export type AchievementMetric = (typeof ACHIEVEMENT_METRICS)[number];
export type AchievementStats = Record<AchievementMetric, number>;

export interface AchievementDef {
  code: string;
  name: string;
  description: string;
  icon: string;
  metric: AchievementMetric;
  goal: number;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { code: 'first-quest', name: 'Prima misiune', description: 'Finalizează la timp prima activitate.', icon: '🗡️', metric: 'onTimeTasks', goal: 1 },
  { code: 'punctual', name: 'Punctual', description: 'Finalizează la timp 10 activități.', icon: '⏱️', metric: 'onTimeTasks', goal: 10 },
  { code: 'clean-week', name: 'Săptămână curată', description: '7 zile la rând fără nicio activitate nou restantă.', icon: '🧹', metric: 'cleanDayRun', goal: 7 },
  { code: 'streak-7', name: 'Serie de 7 zile', description: 'Ține seria 7 zile de joc.', icon: '🔥', metric: 'streak', goal: 7 },
  { code: 'streak-30', name: 'Serie de 30 de zile', description: 'Ține seria 30 de zile de joc.', icon: '☄️', metric: 'streak', goal: 30 },
  { code: 'level-5', name: 'Nivel 5', description: 'Atinge nivelul 5.', icon: '⭐', metric: 'level', goal: 5 },
  { code: 'level-10', name: 'Nivel 10', description: 'Atinge nivelul 10.', icon: '🌟', metric: 'level', goal: 10 },
  { code: 'shopper', name: 'Cumpărător', description: 'Prima achiziție din magazin.', icon: '🛍️', metric: 'purchases', goal: 1 },
  { code: 'teammate', name: 'Coechipier', description: 'Primul Shared Quest validat.', icon: '🤝', metric: 'validatedQuests', goal: 1 },
  { code: 'monster-hunter', name: 'Vânător de monștri', description: 'Termină 10 sesiuni Focus.', icon: '👹', metric: 'focusSessions', goal: 10 },
];

export function achievement(code: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.code === code);
}

/** Codurile realizărilor îndeplinite de statistici și încă necâștigate. */
export function newlyEarned(stats: Partial<AchievementStats>, earned: Iterable<string>): string[] {
  const have = new Set(earned);
  return ACHIEVEMENTS.filter((a) => !have.has(a.code) && (stats[a.metric] ?? 0) >= a.goal).map((a) => a.code);
}

export interface AchievementDto extends AchievementDef {
  /** Progresul spre obiectiv, plafonat la obiectiv. */
  progress: number;
  earnedAt: string | null;
}
