import names from "./liga-norte.json";
import type { PlayerAttributes, PlayerPosition } from "@/src/lib/player/rating";

export type Player = { name:string; position:PlayerPosition; avatar:string; attributes:PlayerAttributes };
const templates = [
  ["POR",65,41,76,64,89,84],
  ["LD",88,58,71,78,75,78],
  ["DFC",73,45,70,63,90,89],
  ["DFC",69,55,68,64,83,87],
  ["LI",83,50,70,74,74,75],
  ["MCD",73,69,84,76,85,82],
  ["MC",78,76,89,82,70,80],
  ["MCO",84,81,88,86,55,74],
  ["DC",87,91,72,84,46,85],
  ["EI",91,77,80,85,50,71],
  ["ED",84,75,72,81,44,70],
  ["POR",60,36,63,52,75,77],
  ["MC",72,65,76,74,65,70]
] satisfies [PlayerPosition,number,number,number,number,number,number][];

export function buildSquad(ownName:string|undefined, player:Player|null, squadNames?:string[], cards?:Record<string, Player | null>) {
  const source=squadNames?.length ? squadNames : names;
  const others=source.filter(name=>name!==ownName);
  const members: (Player|null)[] = others.map((name,index) => {
    if (cards && Object.prototype.hasOwnProperty.call(cards, name)) return cards[name];
    if (squadNames?.length) return null;
    const i = !ownName || index < 13 ? index : index + 1;
    const [position,pace,shooting,passing,dribbling,defending,physical] = templates[index % templates.length];
    const color = position==="POR" ? "#7842ad" : "#09523d";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 200">
      <path fill="${color}" stroke="#aff489" stroke-width="3" d="M87 12Q120 38 153 12L195 28 232 84 194 105 181 86 184 190H56L59 86 46 105 8 84 45 28Z"/>
      <path fill="none" stroke="#daffb8" stroke-width="6" d="M87 12Q120 60 153 12M14 76L49 95M191 95L226 76"/>
      <g text-anchor="middle" font-family="Arial" font-weight="bold" fill="white"><text x="120" y="66" font-size="14">ACADEMIA SR</text><text x="120" y="157" font-size="94">${i+1}</text></g></svg>`;
    return { name, position, avatar:"data:image/svg+xml,"+encodeURIComponent(svg),
      attributes:{pace,shooting,passing,dribbling,defending,physical} };
  });
  const memberNames = [...others];
  if(ownName) {
    members.splice(13, 0, player);
    memberNames.splice(13, 0, ownName);
  }
  return { members, memberNames, ownName };
}

// Shirt numbers identify simulated events. Number 14 belongs to the signed-in player.
export const matches: { rival:string; against:number; goals:number[]; assists:number[]; mvp:number; yellow:number }[] = [
  {rival:"Estrella Norte",against:1,goals:[9,14,9,8],assists:[8,7,14],mvp:9,yellow:2},
  {rival:"Los Robles",against:2,goals:[14,9,14],assists:[7,10,8],mvp:14,yellow:6},
  {rival:"Deportivo Sur",against:3,goals:[9],assists:[14],mvp:1,yellow:3},
  {rival:"Unión Central",against:2,goals:[7,14],assists:[8,9],mvp:7,yellow:2},
  {rival:"Atlético Valle",against:0,goals:[9,8,14,9],assists:[14,7,8,10],mvp:9,yellow:4},
  {rival:"Estrella Norte",against:0,goals:[14,9],assists:[7,14],mvp:1,yellow:6},
  {rival:"Los Robles",against:1,goals:[8],assists:[10],mvp:8,yellow:5},
  {rival:"Deportivo Sur",against:1,goals:[9,14,9],assists:[14,8,7],mvp:9,yellow:2}
];

export function nextSaturday(now:Date) {
  const date = new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Santiago"}).format(now);
  const day = new Date(date+"T16:00:00Z");
  day.setUTCDate(day.getUTCDate()+6-day.getUTCDay());
  const hour = Number(new Intl.DateTimeFormat("en-GB",{timeZone:"America/Santiago",hour:"2-digit"}).format(day));
  day.setUTCHours(32-hour);
  if(day <= now) return nextSaturday(new Date(+now+86400000));
  return +day;
}
