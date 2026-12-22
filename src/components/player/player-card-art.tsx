import { useId } from "react";

export type CardColors = {
  edge: string;
  light: string;
  dark: string;
  mid: string;
  facet: string;
};

const outline = "M 29 84 C 70 69 102 31 144 19 Q 159 36 175 12 Q 191 36 206 19 C 248 31 280 69 321 84 L 321 460 Q 321 474 307 480 C 247 499 205 520 175 545 C 145 520 103 499 43 480 Q 29 474 29 460 Z";
const wing = "M 31 77 L 12 87 L 15 134 L 23 128 L 20 426 L 10 446 L 22 454 L 8 458 L 37 482 L 92 504 L 175 552 L 90 518 L 33 495 L 3 466 L 14 465 L 4 449 L 12 450 L 17 111 L 12 95 Z";

export default function PlayerCardArt({ colors }: { colors: CardColors }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ref = (name: string) => `url(#${id}-${name})`;
  return (
    <svg data-card-art="" aria-hidden="true" viewBox="0 0 350 560" preserveAspectRatio="xMidYMid meet"
      style={{ pointerEvents: "none", position: "absolute", inset: 0, height: "100%", width: "100%", overflow: "hidden" }}>
      <defs>
        <clipPath id={`${id}-clip`}><path d={outline}/></clipPath>
        <linearGradient id={`${id}-metal`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop stopColor={colors.light}/><stop offset=".2" stopColor={colors.edge}/>
          <stop offset=".38" stopColor="#fff2b0"/><stop offset=".52" stopColor={colors.edge}/>
          <stop offset=".72" stopColor="#71521e"/><stop offset=".87" stopColor={colors.light}/><stop offset="1" stopColor={colors.edge}/>
        </linearGradient>
        <linearGradient id={`${id}-shade`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop stopColor="#071020" stopOpacity=".38"/>
          <stop offset=".24" stopColor="#071020" stopOpacity=".08"/>
          <stop offset=".48" stopColor="#071020" stopOpacity=".08"/>
          <stop offset=".62" stopColor={colors.dark} stopOpacity=".86"/>
          <stop offset=".76" stopColor={colors.dark} stopOpacity=".98"/>
          <stop offset="1" stopColor={colors.dark}/>
        </linearGradient>
      </defs>
      <path d={wing} fill={ref("metal")} stroke={colors.edge} strokeWidth="1"/>
      <path d={wing} transform="translate(350 0) scale(-1 1)" fill={ref("metal")} stroke={colors.edge} strokeWidth="1"/>
      <g clipPath={ref("clip")}>
        <path d={outline} fill={colors.dark}/>
        <image href="/fondo-estadio.webp" x="0" y="0" width="350" height="560" preserveAspectRatio="xMidYMid slice"/>
        <path d={outline} fill={ref("shade")}/>
      </g>
      <path d={outline} fill="none" stroke={ref("metal")} strokeWidth="6" strokeLinejoin="round"/>
      <path d={outline} fill="none" stroke={colors.light} strokeWidth="1" strokeLinejoin="round"/>
      <path d={outline} transform="translate(7 11) scale(.96 .96)" fill="none" stroke={colors.edge} strokeWidth="1" opacity=".8"/>
    </svg>
  );
}
