import { ACHIEVEMENTS, achievement, newlyEarned } from '../src/achievements';

describe('realizările', () => {
  it('are cele 10 realizări din Specificații, cu coduri unice', () => {
    expect(ACHIEVEMENTS).toHaveLength(10);
    expect(new Set(ACHIEVEMENTS.map((a) => a.code)).size).toBe(10);
    expect(achievement('punctual')).toMatchObject({ metric: 'onTimeTasks', goal: 10 });
  });

  it('dă doar realizările atinse și încă necâștigate', () => {
    expect(newlyEarned({ onTimeTasks: 1 }, [])).toEqual(['first-quest']);
    expect(newlyEarned({ onTimeTasks: 10, level: 5 }, ['first-quest'])).toEqual(['punctual', 'level-5']);
    expect(newlyEarned({ streak: 30 }, ['streak-7'])).toEqual(['streak-30']);
    expect(newlyEarned({ onTimeTasks: 9, cleanDayRun: 6, focusSessions: 9 }, [])).toEqual(['first-quest']);
    expect(newlyEarned({}, [])).toEqual([]);
  });
});
