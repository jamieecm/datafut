export const DEFAULT_TEAM_COLORS = ["#00CFE8", "#090D09"] as const;

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && /^#[\da-f]{6}$/i.test(value);
}

export function getTeamColors(value: unknown): string[] {
  return Array.isArray(value) ? value.filter(isHexColor) : [];
}

export function getReadableTextColor(color: string): "#000000" | "#FFFFFF" {
  if (!isHexColor(color)) return "#000000";
  const channels = color.slice(1).match(/.{2}/g)?.map((channel) => parseInt(channel, 16) / 255) ?? [];
  const linear = channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  return luminance > 0.179 ? "#000000" : "#FFFFFF";
}
