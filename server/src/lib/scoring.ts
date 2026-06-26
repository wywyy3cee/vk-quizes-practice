/**
 * Kahoot-style scoring.
 * Correct answer is always worth at least 50% of max points.
 * Faster answer = more points.
 */
export function calculateScore(
  maxPoints: number,
  responseTimeMs: number,
  durationMs: number
): number {
  if (durationMs <= 0) return maxPoints;
  const speedRatio = Math.max(0, 1 - responseTimeMs / durationMs);
  const rawScore = maxPoints * (0.5 + 0.5 * speedRatio);
  return Math.round(rawScore);
}
