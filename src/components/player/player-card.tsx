import Image from "next/image";
import { Crown, Sparkles, Star } from "lucide-react";

import { getPlayerPositionName, type PlayerPosition, type PlayerRarity } from "@/src/lib/player/rating";
import CardPresentation from "./card-presentation";
import PlayerCardArt, { type CardColors } from "./player-card-art";
import type { CSSProperties } from "react";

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
  rarity?: CardRarity;
};

const styles: Record<CardRarity, CardColors & { label: string; subtitle: string; glow: string }> = {
  BRONZE: {
    edge: "#bd8055", light: "#ffe0bc", dark: "#17111b", mid: "#493023", facet: "#b66c3a",
    label: "BRONCE", subtitle: "Promesa en ascenso", glow: "rgba(185,108,64,.25)",
  },
  SILVER: {
    edge: "#a6b9c8", light: "#f1faff", dark: "#0b1524", mid: "#304456", facet: "#7eabbf",
    label: "PLATA", subtitle: "Talento consolidado", glow: "rgba(180,209,221,.25)",
  },
  GOLD: {
    edge: "#d8ae4f", light: "#fff0b1", dark: "#151322", mid: "#51401d", facet: "#c59128",
    label: "ORO", subtitle: "Figura de la academia", glow: "rgba(238,192,75,.3)",
  },
  ELITE: {
    edge:"#c579ff",light:"#fff1ff",dark:"#170727",mid:"#521195",facet:"#aa46ed",
    label:"ÉLITE",subtitle:"Talento excepcional",glow:"rgba(186,85,255,.6)",
  },
  DIAMOND: {
    edge:"#7df6ff",light:"#efffff",dark:"#031936",mid:"#095899",facet:"#37d7ef",
    label:"DIAMANTE",subtitle:"Clase mundial",glow:"rgba(67,220,255,.55)",
  },
  LEGEND: {
    edge:"#ffca58",light:"#fff7d1",dark:"#090614",mid:"#631134",facet:"#ff773b",
    label:"LEYENDA",subtitle:"Historia del equipo",glow:"rgba(255,159,47,.6)",
  },
  MVP: {
    edge: "#cb43e6", light: "#e6f8ff", dark: "#06112b", mid: "#173764", facet: "#21c9ec",
    label: "MVP", subtitle: "Jugador más valioso", glow: "rgba(40,154,196,.4)",
  },
};

export default function PlayerCard({ nickname, position, avatarUrl, stats, rarity = "BRONZE" }: PlayerCardProps) {
  const style = styles[rarity];
  const TierIcon = rarity === "MVP" || rarity === "LEGEND" ? Crown : ["GOLD","ELITE","DIAMOND"].includes(rarity) ? Sparkles : Star;
  const attributes = [
    ["RIT", stats.pace], ["TIR", stats.shooting], ["PAS", stats.passing],
    ["REG", stats.dribbling], ["DEF", stats.defending], ["FIS", stats.physical],
  ] as const;

  const layout: Record<string, CSSProperties> = {
    card: {
      position: "relative", containerType: "inline-size", width: "100%", maxWidth: 350,
      aspectRatio: "350 / 560", marginInline: "auto", color: style.light,
      filter: `drop-shadow(0 12px 20px rgba(0,0,0,.45)) drop-shadow(0 0 12px ${style.glow})`,
    },
    content: { position: "absolute", inset: "16% 13% 12%", display: "grid", color: style.light, textShadow: "0 2px 5px rgba(0,0,0,.95)",
      gridTemplateRows: "auto minmax(0, 1fr) auto auto auto", gap: "2cqw" },
    header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "3cqw" },
    rating: { display: "flex", flexDirection: "column", minWidth: 0 },
    overall: { display: "flex", alignItems: "baseline", gap: "1.5cqw", lineHeight: 1 },
    tier: { display: "flex", flexDirection: "column", alignItems: "center", gap: "1.5cqw", flexShrink: 0 },
    crest: { width: "11cqw", height: "11cqw", borderRadius: "50%", background: "white", padding: "0.6cqw" },
    badge: { display: "inline-flex", alignItems: "center", gap: "1cqw", padding: "1cqw 2cqw",
      border: `1px solid ${style.edge}`, borderRadius: 999, background: "rgba(0,0,0,.45)",
      fontSize: "2.8cqw", fontWeight: 900, whiteSpace: "nowrap" },
    portrait: { position: "relative", minHeight: 0, display: "grid", placeItems: "center" },
    image: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain",
      objectPosition: "center bottom", filter: "drop-shadow(0 8px 12px rgba(0,0,0,.6))" },
    name: { textAlign: "center", overflowWrap: "anywhere", fontFamily: "Impact, 'Arial Narrow', sans-serif", textShadow: "0 2px 6px rgba(0,0,0,.85)" },
    attributes: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
      gap: "2.2cqw 4cqw", borderTop: `1px solid ${style.edge}`, paddingTop: "2cqw" },
    attributeLabel: { display: "flex", alignItems: "baseline", justifyContent: "center", gap: "1.5cqw", fontSize: "3.8cqw",
      fontWeight: 900, lineHeight: 1.15, fontFamily: "Impact, 'Arial Narrow', sans-serif", letterSpacing: ".04em" },
  };

  return (
    <CardPresentation filename={nickname}>
    <article style={layout.card}>
      <PlayerCardArt colors={style}/>
      <div style={layout.content}>
        <header style={layout.header}>
          <div style={layout.rating}>
            <div style={layout.overall}>
              <strong data-card-text="" style={{ fontSize: "14cqw", fontWeight: 900, letterSpacing: "-.07em" }}>{stats.overall}</strong>
              <span data-card-text="" style={{ fontSize: "2.8cqw", fontWeight: 900 }}>OVR</span>
            </div>
            <strong data-card-text="" style={{ marginTop: "1cqw", fontSize: "5cqw", lineHeight: 1 }}>{position}</strong>
            <span data-card-text="" style={{ marginTop: ".8cqw", fontSize: "3cqw", lineHeight: 1.2, color: "white" }}>{getPlayerPositionName(position)}</span>
          </div>
          <div style={layout.tier}>
            <Image src="/escudo-academia.png" alt="Escudo de Academia Fútbol" width={36} height={36} style={layout.crest}/>
            <span style={layout.badge}><TierIcon size={12}/><span data-card-text="">{style.label}</span></span>
          </div>
        </header>
        <div style={layout.portrait}>
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={`Fotografía de ${nickname}`} style={layout.image}/>
          ) : (
            <span data-card-text="" style={{ fontSize: "20cqw", fontWeight: 900, opacity: .75 }}>{nickname.charAt(0).toUpperCase()}</span>
          )}
        </div>
        <div style={layout.name}>
          <h2 data-card-text="" style={{ margin: 0, fontSize: "8cqw", lineHeight: 1.1, fontWeight: 900, letterSpacing: ".04em", textTransform: "uppercase" }}>{nickname}</h2>
        </div>
        <div style={layout.attributes}>
          {attributes.map(([label, value]) => (
            <div key={label}>
              <div style={layout.attributeLabel}><span data-card-text="">{label}</span><strong data-card-text="" style={{ color: "white" }}>{value}</strong></div>
            </div>
          ))}
        </div>
        <p data-card-text="" style={{ margin: 0, textAlign: "center", fontSize: "2.4cqw", fontWeight: 900,
          letterSpacing: ".16em", color: style.light }}>ACADEMIA FUTBOL</p>
      </div>
    </article>
    </CardPresentation>
  );
}
