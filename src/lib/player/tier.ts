export type PlayerTier = { label: "Plata" | "Oro"; threshold: 65 | 75 };

export function getNextPlayerTier(overall: number): PlayerTier | null {
  if (overall < 65) return { label: "Plata", threshold: 65 };
  if (overall < 75) return { label: "Oro", threshold: 75 };
  return null;
}

export function getTierProgress(overall: number): number {
  const progress = overall < 65
    ? Math.round((overall / 65) * 100)
    : overall < 75
      ? Math.round(((overall - 65) / 10) * 100)
      : 100;
  return Math.min(100, Math.max(0, progress));
}
