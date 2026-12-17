export interface EloUpdateInput {
  ratingA: number;
  ratingB: number;
  scoreA: 1 | 0.5 | 0; // 1 = A wins, 0.5 = draw, 0 = B wins
  rdA?: number;
  rdB?: number;
}

export interface EloUpdateResult {
  newRatingA: number;
  newRatingB: number;
  deltaA: number;
  deltaB: number;
}

/**
 * Glicko-inspired dynamic K-factor Elo update for competitive 1v1 and rated matches.
 */
export function calculateEloUpdate({
  ratingA,
  ratingB,
  scoreA,
  rdA = 200,
  rdB = 200,
}: EloUpdateInput): EloUpdateResult {
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  const expectedB = 1 - expectedA;

  const kA = rdA > 250 ? 40 : rdA > 120 ? 32 : 24;
  const kB = rdB > 250 ? 40 : rdB > 120 ? 32 : 24;

  const scoreB = 1 - scoreA;
  const deltaA = Math.round(kA * (scoreA - expectedA));
  const deltaB = Math.round(kB * (scoreB - expectedB));

  return {
    newRatingA: Math.max(100, ratingA + deltaA),
    newRatingB: Math.max(100, ratingB + deltaB),
    deltaA,
    deltaB,
  };
}
