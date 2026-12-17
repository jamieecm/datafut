import Image from "next/image";
import { Crown, Sparkles, Star } from "lucide-react";

import {
  getPlayerPositionName,
  type PlayerPosition,
  type PlayerRarity,
} from "@/src/lib/player/rating";

export type { PlayerPosition } from "@/src/lib/player/rating";
export type CardRarity = PlayerRarity | "MVP";

export type PlayerStats = {
  overall: number;
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
};

type PlayerCardProps = {
  nickname: string;
  position: PlayerPosition;
  avatarUrl: string;
  stats: PlayerStats;
  teamName?: string;
  teamLogoUrl?: string;
  teamPrimaryColor?: string;
  rarity?: CardRarity;
  specialAward?: string;
};

const rarityStyles: Record<
  CardRarity,
  {
    background: string;
    surface: string;
    border: string;
    accent: string;
    label: string;
    subtitle: string;
    glow: string;
  }
> = {
  BRONZE: {
    background: "linear-gradient(145deg, #f2c39e 0%, #8c5639 19%, #3c281f 54%, #181713 100%)",
    surface: "linear-gradient(160deg, #38291f 0%, #171b17 48%, #111611 100%)",
    border: "#d09a70",
    accent: "#ffd6b4",
    label: "BRONCE",
    subtitle: "PROMESA EN ASCENSO",
    glow: "rgba(185, 108, 64, .22)",
  },
  SILVER: {
    background: "linear-gradient(145deg, #ffffff 0%, #aab9c1 17%, #55636a 52%, #202728 100%)",
    surface: "linear-gradient(160deg, #29343a 0%, #151d20 48%, #101615 100%)",
    border: "#d9e4e8",
    accent: "#f3fbff",
    label: "PLATA",
    subtitle: "TALENTO CONSOLIDADO",
    glow: "rgba(180, 209, 221, .2)",
  },
  GOLD: {
    background: "linear-gradient(145deg, #fff4b0 0%, #ddb84e 18%, #71521d 54%, #292016 100%)",
    surface: "linear-gradient(160deg, #342817 0%, #1e1c15 46%, #121713 100%)",
    border: "#f3d575",
    accent: "#fff0b8",
    label: "ORO",
    subtitle: "ELITE DE LA ACADEMIA",
    glow: "rgba(238, 192, 75, .25)",
  },
  MVP: {
    background: "linear-gradient(145deg, #f6ffe0 0%, #85f06e 13%, #168f3b 34%, #07502e 57%, #153b2e 78%, #d5c678 100%)",
    surface: "linear-gradient(160deg, #102a1b 0%, #071710 48%, #111812 100%)",
    border: "#b4f47e",
    accent: "#e5ffb8",
    label: "MVP",
    subtitle: "JUGADOR MÁS VALIOSO",
    glow: "rgba(83, 239, 113, .33)",
  },
};

export default function PlayerCard({
  nickname,
  position,
  avatarUrl,
  stats,
  teamName = "Datafut",
  teamLogoUrl = "",
  teamPrimaryColor = "",
  rarity = "BRONZE",
  specialAward,
}: PlayerCardProps) {
  const style = rarityStyles[rarity];
  const brandColor = /^#[\da-f]{6}$/i.test(teamPrimaryColor) ? teamPrimaryColor : style.border;
  const TierIcon = rarity === "MVP" ? Crown : rarity === "GOLD" ? Sparkles : Star;
  const attributes = [
    { label: "RIT", value: stats.pace },
    { label: "TIR", value: stats.shooting },
    { label: "PAS", value: stats.passing },
    { label: "REG", value: stats.dribbling },
    { label: "DEF", value: stats.defending },
    { label: "FIS", value: stats.physical },
  ];

  return (
    <article
      className="relative mx-auto w-full max-w-[350px] overflow-hidden rounded-[24px] p-[5px] shadow-[0_28px_80px_rgba(0,0,0,0.48)]"
      style={{
        background: style.background,
        border: `2px solid ${brandColor}`,
        boxShadow: `0 28px 80px rgba(0,0,0,.48), 0 0 36px ${style.glow}`,
      }}
    >
      <div
        className="relative overflow-hidden rounded-[19px] border p-3 sm:p-4"
        style={{
          borderColor: `${style.border}80`,
          background: style.surface,
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              "linear-gradient(135deg, transparent 48%, rgba(255,255,255,.55) 49%, transparent 50%), radial-gradient(ellipse at 50% 34%, transparent 36%, rgba(255,255,255,.55) 36.5%, transparent 37%), linear-gradient(90deg, transparent 49.7%, rgba(255,255,255,.45) 50%, transparent 50.3%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-3 h-10 rounded-t-[18px] border-t opacity-50"
          style={{ borderColor: style.accent }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 top-20 h-48 w-48 rounded-full blur-3xl"
          style={{ backgroundColor: `${style.accent}20` }}
        />

        <header className="relative z-10 flex items-start justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.2em] text-white/60">
              <TierIcon size={12} style={{ color: style.accent }} />
              <span>{specialAward ?? style.subtitle}</span>
            </div>
            <div className="mt-1 flex items-end gap-2">
              <span
                className="text-[52px] font-black leading-[0.88] tracking-[-0.07em]"
                style={{ color: style.accent }}
              >
                {stats.overall}
              </span>
              <span
                className="mb-1 text-[10px] font-black tracking-[0.22em]"
                style={{ color: style.accent }}
              >
                OVR
              </span>
            </div>
            <p className="mt-2 text-base font-black" style={{ color: style.accent }}>
              {position}
            </p>
            <p className="mt-0.5 max-w-36 text-[10px] font-semibold leading-tight text-white/65">
              {getPlayerPositionName(position)}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            {teamLogoUrl ? <img src={teamLogoUrl} alt={`Escudo de ${teamName}`} className="h-[38px] w-[38px] rounded-full bg-white/90 object-contain p-0.5 shadow-lg"/> : <Image
              src="/datafut-logo.png"
              alt={teamName}
              width={38}
              height={38}
              className="scale-[1.331] rounded-full bg-white/90 p-0.5 shadow-lg"
            />}
            <span
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[9px] font-black tracking-[0.16em] shadow-lg"
              style={{
                borderColor: `${style.accent}70`,
                color: style.accent,
                backgroundColor: "rgba(0,0,0,.38)",
              }}
            >
              {rarity === "MVP" && <Crown size={11} />}
              {style.label}
            </span>
          </div>
        </header>

        <div className="relative z-10 mx-auto -mt-1 aspect-[5/4] w-full max-w-[260px] overflow-hidden">
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(ellipse at 50% 42%, ${style.accent}38, transparent 68%)`,
            }}
          />
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={`Fotografía de ${nickname}`}
              className="relative z-10 h-full w-full object-contain object-bottom drop-shadow-[0_16px_18px_rgba(0,0,0,.45)]"
            />
          ) : (
            <div className="relative z-10 flex h-full items-center justify-center">
              <span className="text-8xl font-black" style={{ color: style.accent }}>
                {nickname.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </div>

        <div className="relative z-10 -mt-1 text-center">
          <h2
            className="truncate text-xl font-black uppercase tracking-[0.12em]"
            style={{ color: style.accent }}
          >
            {nickname}
          </h2>
            <p className="mt-1 text-[9px] font-bold tracking-[0.28em] text-white/55">
            {teamName.toUpperCase()} · PLAYER CARD
          </p>
        </div>

        <div
          className="relative z-10 mt-4 grid grid-cols-2 gap-x-5 gap-y-2 border-t pt-3"
          style={{ borderColor: `${style.accent}45` }}
        >
          {attributes.map((attribute) => (
            <div key={attribute.label}>
              <div className="mb-0.5 flex items-center justify-between">
                <span className="text-[9px] font-black tracking-[0.15em]" style={{ color: style.accent }}>
                  {attribute.label}
                </span>
                <span className="text-xs font-black tabular-nums text-white">
                  {attribute.value}
                </span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-black/35">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${(attribute.value / 99) * 100}%`,
                    backgroundColor: style.accent,
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        <div
          className="relative z-10 mt-3 flex items-center justify-between border-t pt-2.5 text-[8px] font-bold uppercase tracking-[0.2em] text-white/45"
          style={{ borderColor: `${style.accent}30` }}
        >
          <span>Tu juego</span>
          <span>Tu legado</span>
        </div>
      </div>
    </article>
  );
}
