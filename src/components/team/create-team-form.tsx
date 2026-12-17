"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/src/lib/supabase/client";
import { DEFAULT_TEAM_COLORS } from "@/src/lib/team/colors";
import { ArrowRight, ImagePlus, ShieldCheck } from "lucide-react";

function slugify(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
}

function createTeamSlug(value: string) {
  const candidate = slugify(value);
  const safeCandidate = candidate.length >= 3 ? candidate : `${candidate || "mi"}-fc`;
  const reserved = new Set(["www", "app", "api", "admin", "mail", "support", "help", "status", "auth", "datafut"]);
  return reserved.has(safeCandidate) ? `${safeCandidate}-club` : safeCandidate;
}

async function extractPalette(file: File): Promise<[string, string]> {
  let source: CanvasImageSource;
  let closeSource: (() => void) | undefined;
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);
    source = bitmap;
    closeSource = () => bitmap.close();
  } else {
    const objectUrl = URL.createObjectURL(file);
    const image = new window.Image();
    image.src = objectUrl;
    try { await image.decode(); source = image; }
    finally { URL.revokeObjectURL(objectUrl); }
  }
  const canvas = document.createElement("canvas");
  canvas.width = 64; canvas.height = 64;
  const context = canvas.getContext("2d");
  if (!context) {
    closeSource?.();
    return [...DEFAULT_TEAM_COLORS];
  }
  context.drawImage(source, 0, 0, 64, 64);
  closeSource?.();
  const { data } = context.getImageData(0, 0, 64, 64);
  const buckets = new Map<string, { rgb: number[]; score: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = data.slice(i, i + 4);
    if (a < 90) continue;
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    const brightness = (r + g + b) / 3;
    // Ignore neutral padding and antialiasing so the badge's actual hues lead the palette.
    if (spread < 30 || brightness > 246 || brightness < 16) continue;
    const rgb = [r, g, b].map((v) => Math.min(255, Math.round(v / 24) * 24));
    const key = rgb.join(",");
    const saturationWeight = 0.65 + spread / 255;
    const bucket = buckets.get(key) ?? { rgb, score: 0 };
    bucket.score += saturationWeight;
    buckets.set(key, bucket);
  }
  const ranked = [...buckets.values()].sort((a, b) => b.score - a.score);
  const primary = ranked[0]?.rgb;
  const primaryHex = primary ? `#${primary.map((v) => v.toString(16).padStart(2, "0")).join("")}` : DEFAULT_TEAM_COLORS[0];
  const secondary = ranked.find(({ rgb }) => primary && Math.hypot(rgb[0] - primary[0], rgb[1] - primary[1], rgb[2] - primary[2]) >= 72)?.rgb;
  const secondaryHex = secondary ? `#${secondary.map((v) => v.toString(16).padStart(2, "0")).join("")}` : DEFAULT_TEAM_COLORS[1];
  return [primaryHex, secondaryHex];
}

export default function CreateTeamForm({ email }: { email: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const slug = useMemo(() => name.trim() ? createTeamSlug(name) : "", [name]);
  const [logo, setLogo] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [colors, setColors] = useState<[string, string]>([...DEFAULT_TEAM_COLORS]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const previewUrl = useRef("");
  const paletteRequest = useRef(0);
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "datafut.cl";
  const link = useMemo(() => `https://${slug || "tu-equipo"}.${rootDomain}`, [rootDomain, slug]);

  useEffect(() => () => {
    paletteRequest.current++;
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
  }, []);

  async function chooseLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const allowedTypes = ["image/png", "image/jpeg", "image/webp"];
    if (!allowedTypes.includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("El escudo debe ser PNG, JPG o WebP y pesar máximo 5 MB.");
      event.target.value = "";
      return;
    }
    setError("");
    setLogo(file);
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = URL.createObjectURL(file);
    setPreview(previewUrl.current);
    const request = ++paletteRequest.current;
    try {
      const palette = await extractPalette(file);
      if (request === paletteRequest.current) setColors(palette);
    } catch {
      if (request === paletteRequest.current) setColors([...DEFAULT_TEAM_COLORS]);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (!name.trim()) { setError("Escribe el nombre de tu equipo."); return; }
    setBusy(true);
    let uploadedLogoPath: string | null = null;
    try {
      const supabase = createClient();
      let logoUrl = "";
      if (logo) {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) throw new Error("Tu sesión expiró. Inicia sesión otra vez.");
        const extension = logo.name.split(".").pop()?.toLowerCase() || "png";
        const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
        uploadedLogoPath = path;
        const { error: uploadError } = await supabase.storage.from("team-logos").upload(path, logo, { upsert: false, contentType: logo.type });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from("team-logos").getPublicUrl(path);
        logoUrl = data.publicUrl;
      }
      const { error: createError } = await supabase.rpc("create_team_for_current_user", {
        p_name: name.trim(), p_slug: slug, p_logo_url: logoUrl, p_colors: colors,
      });
      if (createError) throw createError;
      router.replace("/gestion-equipo"); router.refresh();
    } catch (cause) {
      if (uploadedLogoPath) {
        try { await createClient().storage.from("team-logos").remove([uploadedLogoPath]); } catch { /* the original creation error is more useful */ }
      }
      const message = cause instanceof Error ? cause.message : "No fue posible crear el equipo.";
      const code = typeof cause === "object" && cause !== null && "code" in cause ? String(cause.code) : "";
      setError(code === "23505" ? "Ese subdominio ya está ocupado. Prueba con otro." : message.includes("team-logos") || message.toLowerCase().includes("bucket")
        ? "Falta aplicar la migración supabase/migrations/20261216_multi_team_foundation.sql en Supabase."
        : message);
    } finally { setBusy(false); }
  }

  return <main className="flex min-h-screen items-center justify-center bg-[#090D09] px-4 py-10 text-white">
    <form onSubmit={submit} className="w-full max-w-xl space-y-6 rounded-3xl border border-white/10 bg-[#0D150D] p-6 sm:p-9">
      <div><p className="text-xs font-bold tracking-[.2em] text-[#55E8F4]">DATAFUT · NUEVO CLUB</p><h1 className="mt-2 text-3xl font-black">Crea el espacio de tu equipo</h1><p className="mt-2 text-sm text-gray-400">La primera cuenta queda como administradora. Luego podrás compartir el enlace para que jugadores y entrenadores se unan.</p></div>
      <label className="block text-sm font-semibold">Nombre del equipo<input required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/20 px-4 outline-none focus:border-[#55E8F4]" placeholder="Academia Fútbol" /></label>
      <div><label htmlFor="team-address" className="block text-sm font-semibold">Dirección asignada en Datafut</label><div className="mt-2 flex h-12 items-center rounded-xl border border-white/10 bg-black/20 px-4"><input id="team-address" value={slug} readOnly aria-readonly="true" className="min-w-0 flex-1 cursor-not-allowed bg-transparent text-gray-300 outline-none" placeholder="Se generará desde el nombre del equipo"/><span className="shrink-0 text-sm text-gray-400">.{rootDomain}</span></div><span className="mt-1 block text-xs text-gray-500">Se genera automáticamente desde el nombre. Enlace: {link}</span></div>
      <div><span className="block text-sm font-semibold">Escudo del equipo <span className="text-gray-500">(opcional)</span></span><label className="mt-2 flex cursor-pointer items-center gap-4 rounded-2xl border border-dashed border-white/20 p-4 hover:border-[#55E8F4]/60"><span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-white/5">{preview ? <img src={preview} alt="Vista previa del escudo" className="h-full w-full object-contain"/> : <ImagePlus className="text-gray-400"/>}</span><span><span className="block text-sm font-bold">Subir escudo</span><span className="mt-1 block text-xs text-gray-500">PNG, JPG o WebP · hasta 5 MB</span></span><input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={chooseLogo}/></label></div>
      <div className="rounded-2xl border border-white/10 p-4"><p className="text-xs font-bold uppercase tracking-wider text-gray-400">Colores de identidad del equipo</p><div className="mt-3 flex items-center gap-3">{colors.map((color) => <span key={color} className="flex items-center gap-2 text-xs text-gray-300"><i className="h-7 w-7 rounded-lg border border-white/15" style={{ backgroundColor: color }}/>{color}</span>)}</div><p className="mt-2 text-xs text-gray-500">Se extraen de los tonos dominantes del escudo y se usarán en la identidad del equipo.</p></div>
      <p className="flex items-center gap-2 text-xs text-gray-500"><ShieldCheck size={15}/> Registrado como {email}</p>
      {error && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}
      <button disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#00CFE8] font-black text-black disabled:opacity-50">{busy ? "Creando equipo…" : "Crear mi equipo"}<ArrowRight size={18}/></button>
    </form>
  </main>;
}
