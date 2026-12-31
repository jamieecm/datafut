import { TIERS } from "./rating";
export type PlayerTier = (typeof TIERS)[number];

export function getNextPlayerTier(overall:number): PlayerTier|null {
  return TIERS.find(t=>t.threshold>overall) ?? null;
}

export function getTierProgress(overall:number): number {
  const i=TIERS.findIndex(t=>t.threshold>overall);
  if(i<0)return 100;
  const start=i>0?TIERS[i-1].threshold:0;
  return Math.max(0,Math.round(100*(overall-start)/(TIERS[i].threshold-start)));
}
