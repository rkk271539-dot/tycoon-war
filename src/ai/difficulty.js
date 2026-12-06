/**
 * Difficulty Profiles & Fair Play Rules (GDD 5.10).
 * Note: Wives use their own skill ratings independent of difficulty (GDD 5.9).
 */

export const DIFFICULTY_SETTINGS = {
  easy: {
    id: 'easy',
    label: 'Easy',
    temperature: 0.75,
    beliefNoise: 0.35,
    candidateBudget: 6,
    mistakeChance: 0.25,
    catchUpAggression: 0.7
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    temperature: 0.38,
    beliefNoise: 0.18,
    candidateBudget: 12,
    mistakeChance: 0.10,
    catchUpAggression: 1.0
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    temperature: 0.18,
    beliefNoise: 0.08,
    candidateBudget: 18,
    mistakeChance: 0.03,
    catchUpAggression: 1.25
  },
  brutal: {
    id: 'brutal',
    label: 'Brutal',
    temperature: 0.08,
    beliefNoise: 0.03,
    candidateBudget: 24,
    mistakeChance: 0.0,
    catchUpAggression: 1.45
  }
};

export function getAgentDifficulty(state, actorId) {
  if (actorId === 'w' || actorId === 'v') {
    const wife = state.actors[actorId];
    const avgSkill = wife?.skills
      ? (wife.skills.analysis + wife.skills.negotiation + wife.skills.ventureSense + wife.skills.riskManagement) / 4
      : 0.78;
    return {
      temperature: Math.max(0.12, 0.55 - avgSkill * 0.42),
      beliefNoise: 0.12,
      candidateBudget: 16,
      mistakeChance: Math.max(0.02, 0.16 - avgSkill * 0.14),
      catchUpAggression: 1.0
    };
  }
  return DIFFICULTY_SETTINGS[state.config.difficulty] || DIFFICULTY_SETTINGS.normal;
}
