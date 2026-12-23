"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { ArrowLeft, Cake, Camera, Check, ChevronRight, ImagePlus, LockKeyhole, Plus, Search, Trash2 } from "lucide-react";
import { createClient } from "@/src/lib/supabase/client";
import { compress } from "../comunidad/compress";

const poses = {
  portrait: "Retrato oficial",
  arms: "Brazos cruzados",
  celebration: "Celebración",
  action: "En acción",
};
type Slot = keyof typeof poses;
const slots = Object.keys(poses) as Slot[];
type Member = { id: string; name: string; mine: boolean };
type Files = Record<string, string>;
const path = (id: string, slot: Slot) => id + "_" + slot + ".jpg";
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const button = "flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/20 px-3 py-2 text-sm font-bold disabled:opacity-50 cursor-pointer";
const bucket = "team-photo-bank";

function PrivatePhoto({ file, alt }: { file: string; alt: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let active = true;
    let url = "";
    void createClient().storage.from(bucket).download(file).then(({ data }) => {
      if (!active) return;
      if (data) url = URL.createObjectURL(data);
      setSrc(url || "error");
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file]);
  if (!src || src === "error") return <span className="text-xs">{src ? "Sin vista previa" : "…"}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className="h-full w-full object-cover object-top"/>;
}

export default function PhotoBank({ members }: { members: Member[] }) {
  const client = useMemo(() => createClient(), []);
  const [files, setFiles] = useState<Files>({});
  const [choices, setChoices] = useState<Record<string, Slot>>({});
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [member, select] = useState<Member | null>(null);
  const [slot, choose] = useState<Slot>("portrait");
  const [query, search] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const [retry, reload] = useState(0);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLElement>(null);
  const store = client.storage.from(bucket);

  useEffect(() => {
    let active = true;
    async function read() {
      const [photos, prefs] = await Promise.all([
        client.storage.from(bucket).list("", { limit: 1000 }),
        client.from("player_photo_choices").select("player_id,birthday_slot"),
      ]);
      if (!active) return;
      if (photos.error || prefs.error) throw Error();
      setFiles(Object.fromEntries(photos.data.map(p => [p.name, p.updated_at || p.id || p.name])));
      setChoices(Object.fromEntries(prefs.data.map(p => [p.player_id, p.birthday_slot])));
      setLoaded(true);
    }
    void read().catch(() => { if (active) fail("No se pudo abrir el banco de fotos."); });
    return () => { active = false; };
  }, [client, retry]);

  const portraits = members.filter(m => files[path(m.id,"portrait")]).length;
  const file = member ? path(member.id,slot) : "";
  const birthday = member && choices[member.id];
  const selected = member && birthday && files[path(member.id,birthday)] ? birthday : null;
  function navigate(person: Member | null, show = true) {
    select(person);
    setOpen(show);
    choose(person ? choices[person.id] || "portrait" : "portrait");
    fail("");
    requestAnimationFrame(() => top.current?.scrollIntoView({block:"start"}));
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const photo = e.target.files?.[0];
    e.target.value = "";
    if (photo) void save("upload",photo);
  }

  async function save(action: "upload" | "delete" | "birthday", photo?: File) {
    if (!member || busy) return;
    const id = member.id;
    if (action === "delete" && !window.confirm("¿Eliminar «" + poses[slot] + "» de " + member.name + " del banco?")) return;
    if (photo && files[file] && !window.confirm("¿Reemplazar «" + poses[slot] + "» de " + member.name + "?")) return;
    setBusy(true);
    fail("");
    try {
      if (action === "upload" && photo) {
        const jpeg = await compress(photo);
        const blob = await (await fetch(jpeg)).blob();
        const result = await store.upload(file, blob, {
          contentType: "image/jpeg", cacheControl: "0", upsert: !!files[file],
        });
        if (result.error) throw Error();
        setFiles(old => ({ ...old, [file]: String(Date.now()) }));
      } else if (action === "birthday") {
        const result = await client.from("player_photo_choices")
          .upsert({player_id:id, birthday_slot:slot}).select("player_id").single();
        if (result.error) throw Error();
        setChoices(old => ({ ...old, [id]: slot }));
      } else if (action === "delete") {
        const result = await store.remove([file]);
        if (result.error || !result.data.length) throw Error();
        setFiles(old => {
          const next = {...old};
          delete next[file];
          return next;
        });
        if (selected === slot) {
          setChoices(old => {
            const next = {...old};
            delete next[id];
            return next;
          });
          const removed = await client.from("player_photo_choices").delete()
            .eq("player_id",id).eq("birthday_slot",slot);
          if (removed.error) fail("Foto eliminada. No se pudo limpiar la selección de cumpleaños.");
        }
      }
    } catch {
      fail(photo ? "No se pudo guardar. Usa una foto compatible de hasta 24 MB y revisa tu conexión." : "No se pudo guardar el cambio. Vuelve a intentarlo.");
    } finally {
      setBusy(false);
    }
  }

  return <section ref={top} className="scroll-mt-4 rounded-2xl border border-white/10 bg-[#101612] p-4">
    {!member && <button type="button" className="flex w-full cursor-pointer items-center gap-4 text-left" disabled={!loaded}
      aria-expanded={open} onClick={() => navigate(null,!open)}>
      <Camera className="text-[#8af276]" size={32}/>
      <span className="flex-1"><strong className="text-lg">Banco de fotos</strong>
        <span className="my-2 block h-1.5 overflow-hidden rounded-full bg-white/15">
          <span className="block h-full bg-[#8af276]" style={{width:100*portraits/Math.max(1,members.length)+"%"}}/>
        </span>
        <span className="text-sm text-gray-300">{loaded ? portraits+" de "+members.length+" con retrato" : error ? "Sin conexión" : "Cargando…"}</span>
      </span>
      <ChevronRight className={open?"rotate-90":""}/>
    </button>}
    {open && !member && <div className="mt-4">
      <label className="flex items-center gap-2 rounded-xl border border-white/15 p-3">
        <Search size={18}/><input className="w-full min-w-0" type="search" placeholder="Buscar jugador" aria-label="Buscar jugador" value={query} onChange={e=>search(e.target.value)}/>
      </label>
      <div className="mt-2 max-h-[50dvh] overflow-auto">
        {members.filter(m=>normalize(m.name).includes(normalize(query.trim()))).map(m=>{
          const portrait=path(m.id,"portrait");
          return <button type="button" key={m.id} onClick={()=>navigate(m)}
            className="flex w-full cursor-pointer items-center gap-3 border-b border-white/10 py-3 text-left text-sm hover:text-green-300">
            <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-white/10">
              {files[portrait]?<PrivatePhoto file={portrait} alt=""/>:m.name.slice(0,1)}
            </span>
            <span className="flex-1">{m.name}{m.mine?" (tú)":""}</span>
            <Camera size={17}/>{slots.filter(s=>files[path(m.id,s)]).length}<ChevronRight size={16}/>
          </button>;
        })}
        <p className="hidden py-4 text-sm text-gray-400 only:block">Sin coincidencias</p>
      </div>
    </div>}
    {member && <fieldset disabled={busy} className="mx-auto min-w-0 max-w-md space-y-3">
      <button type="button" className="flex cursor-pointer items-center gap-2 text-sm text-green-300" onClick={()=>navigate(null)}>
        <ArrowLeft size={17}/> Banco de fotos
      </button>
      <h2 className="flex items-center gap-2 text-lg font-bold"><LockKeyhole size={17}/>{member.name}</h2>
      <div className="grid grid-cols-2 gap-3">{slots.map(s=>{
        const key=path(member.id,s);
        return <button key={s} type="button" aria-pressed={s===slot} onClick={()=>{choose(s);fail("");}}
          className={"relative flex aspect-[4/5] cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 bg-black/20 aria-pressed:border-[#8af276] "+(files[key]?"border-transparent":"border-dashed border-white/20")}>
          {files[key]?<PrivatePhoto key={key+files[key]} file={key} alt=""/>:<Plus size={28}/>}
          {selected===s && <Check aria-label="Foto de cumpleaños" className="absolute top-2 right-2 rounded-full bg-[#8af276] p-1 text-black"/>}
          <span className="absolute inset-x-0 bottom-0 bg-black/70 px-1 py-2 text-xs font-bold">{poses[s]}</span>
        </button>;
      })}</div>
      <p className="flex items-center justify-center gap-2 text-sm text-green-200"><Cake size={18}/>Para cumpleaños: {selected?poses[selected]:"Sin elegir"}</p>
      <p className="text-center text-sm">{files[file]?"Reemplazar":"Agregar"} · {poses[slot]}</p>
      <input ref={camera} hidden type="file" accept="image/*" capture="environment" onChange={onPick}/>
      <input ref={gallery} hidden type="file" accept="image/*" onChange={onPick}/>
      <button type="button" className={button+" w-full bg-[#8af276] text-black"} onClick={()=>camera.current?.click()}><Camera size={20}/>Tomar foto</button>
      <button type="button" className={button+" w-full"} onClick={()=>gallery.current?.click()}><ImagePlus size={19}/>Elegir de galería</button>
      {files[file] && <div className="flex gap-2">
        <button type="button" className={button+" flex-1"} disabled={selected===slot} onClick={()=>save("birthday")}><Cake size={18}/>Usar para cumpleaños</button>
        <button type="button" className={button+" text-red-300"} aria-label="Eliminar foto" onClick={()=>save("delete")}><Trash2 size={18}/></button>
      </div>}
      <p className="text-center text-xs text-gray-400" role="status">{busy?"Guardando…":"Solo administradores · No cambia la foto de la carta"}</p>
    </fieldset>}
    {error && <p role="alert" className="mt-3 text-sm text-red-300">{error} {!loaded && <button type="button" className="underline" onClick={()=>{fail("");reload(n=>n+1);}}>Reintentar</button>}</p>}
  </section>;
}
