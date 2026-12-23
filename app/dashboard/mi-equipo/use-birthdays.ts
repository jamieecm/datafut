"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/src/lib/supabase/client";
import { loadPlayerCards } from "./player-cards";
import type { Player } from "./season";

type Member = { id: string; full_name: string; profile_id: string | null };
type Birthday = Member & { card?: Player | null };

// The server chooses the day and the next midnight, including Chilean DST.
export function useBirthdays(withCards = false) {
  const [today, setToday] = useState<Birthday[]>([]);
  useEffect(() => {
    let active = true;
    let timer: number;
    let expires = 0;
    let loading = false;
    async function refresh() {
      if (!active || loading || Date.now() < expires) return;
      window.clearTimeout(timer);
      setToday([]);
      loading = true;
      try {
        const client = createClient();
        const { data, error } = await client.rpc("team_birthdays_today");
        if (error || !data) return;
        const players: Member[] = data.players;
        const until = Date.parse(data.until);
        if (!active || !(until > Date.now())) return;
        expires = until;
        setToday(players);
        timer = window.setTimeout(refresh, until - Date.now());
        if (withCards && players.some(p => p.profile_id)) {
          const cards = await loadPlayerCards(client, players);
          if (active && Date.now() < until)
            setToday(players.map(p => ({ ...p, card: cards[p.full_name] })));
        }
      } catch {
        // A temporary outage must not block the normal wall or roster.
      } finally {
        loading = false;
        if (active && Date.now() >= expires) {
          setToday([]);
          timer = window.setTimeout(refresh, 60000);
        }
      }
    }
    function resume() {
      if (!document.hidden) void refresh();
    }
    resume();
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", resume);
    return () => {
      active = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("pageshow", resume);
    };
  }, [withCards]);
  return today;
}
