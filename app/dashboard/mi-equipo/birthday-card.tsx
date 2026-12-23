import Image from "next/image";
import { Cake, Clock3 } from "lucide-react";
import { calculatePlayerRating } from "@/src/lib/player/rating";
import CardPresentation from "@/src/components/player/card-presentation";
import PlayerCardArt from "@/src/components/player/player-card-art";
import type { Player } from "./season";

const gold = { edge: "#e8b54b", light: "#fff3bd", dark: "#02130f", mid: "#075337", facet: "#10aa65" };

export default function BirthdayCard({ name, player }: { name: string; player?: Player | null }) {
  const label = player?.name || name;
  const rating = player && calculatePlayerRating(player.position, player.attributes);
  const stats = rating?.attributes;
  return (
    <div className="mx-auto w-full max-w-[330px] text-center">
      <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/50 bg-amber-300/10 px-3 py-1 text-xs font-bold text-amber-200">
        <Cake size={16}/> Cumpleañero del día
      </span>
      <CardPresentation filename={label}>
        <article aria-label={"Carta de cumpleaños de " + label}
          style={{position:"relative",containerType:"inline-size",aspectRatio:"350 / 560",width:"100%",maxWidth:350,marginInline:"auto",filter:"drop-shadow(0 0 13px #e6ac3538)",color:gold.light}}>
          <PlayerCardArt colors={gold}/>
          <div className="absolute inset-x-[13%] top-[13%] bottom-[13%] flex flex-col items-center text-center font-black">
            <span data-card-text="" style={{fontSize:"4.5cqw",letterSpacing:".1em"}}>CUMPLEAÑOS</span>
            <Cake size="7cqw" className="text-amber-300"/>
            <div className="relative w-full min-h-0 flex-1">
              {player?.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={player.avatar} alt={label} className="absolute inset-0 h-full w-full object-contain object-bottom"/>
              ) : (
                <Image src="/escudo-academia.png" width={140} height={140} alt="Academia SR"
                  style={{position:"absolute",width:"54%",top:"53%",left:"50%",transform:"translate(-50%,-50%)"}}/>
              )}
              {rating && <div className="absolute top-0 left-0 flex flex-col leading-none drop-shadow-lg">
                <strong data-card-text="" style={{fontSize:"13cqw"}}>{rating.overall}</strong>
                <span data-card-text="" style={{fontSize:"5cqw"}}>{player.position}</span>
              </div>}
              {player?.avatar && <Image src="/escudo-academia.png" alt="Academia SR" width={44} height={44} className="absolute top-0 right-0 w-[18%]"/>}
            </div>
            <strong data-card-text="" className="w-full uppercase text-white leading-tight break-words" style={{fontSize:label.length>16?"5.3cqw":"7cqw"}}>{label}</strong>
            {stats && <div className="mt-[2cqw] grid w-full grid-cols-3 border-t border-amber-200/60 pt-[2cqw]" style={{fontSize:"3.8cqw"}}>
              {[["RIT",stats.pace],["TIR",stats.shooting],["PAS",stats.passing],["REG",stats.dribbling],["DEF",stats.defending],["FIS",stats.physical]].map(([key,value]) =>
                <span key={key} data-card-text="">{value} {key}</span>)}
            </div>}
            <span data-card-text="" style={{fontSize:"3cqw",letterSpacing:".12em",marginTop:"2cqw"}}>★ ACADEMIA SR ★</span>
          </div>
          {[18,27,38,51,61,71,79].map((top,i) => <span key={top} aria-hidden="true" style={{position:"absolute",top:top+"%",left:i%2?"87%":"11%",fontSize:"3cqw",color:"#ffdc79"}}>✦</span>)}
        </article>
      </CardPresentation>
      <small className="mt-2 flex items-center justify-center gap-1 text-xs text-amber-100"><Clock3 size={13}/> Disponible hasta las 23:59</small>
    </div>
  );
}
