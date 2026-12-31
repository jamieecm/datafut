"use client";
import BirthdayCard from "../mi-equipo/birthday-card";
import { useBirthdays } from "../mi-equipo/use-birthdays";
import { useAwardArt } from "./award-art";
import SharePost from "./share-post";
import { compress } from "./compress";
import { MatchFields, MatchCard, matchDefaults } from "./calls";
import { problem } from "./model";
import { LoadingSkeletonContent } from "@/src/components/ui/route-loading-skeleton";
import PageHeading from "@/src/components/dashboard/page-heading";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  MessageCircle,
  Camera,
  ChevronLeft,
  ChevronRight,
  Eye,
  ImagePlus,
  MoreHorizontal,
  Pin,
  Plus,
  Send,
  Shirt,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { categories, faces, type Entry, type Viewer } from "./model";
import "./vestuario.css";

const api = "/dashboard/comunidad/mural";
const labels = ["Aplausos", "Motivación", "Apoyo", "Tristeza"];
const filters = ["Todo", ...categories];
const date = (value: number) =>
  new Date(value).toLocaleString("es-CL", {
    timeZone: "America/Santiago",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

function Modal({
  children,
  close,
  title,
}: {
  children: ReactNode;
  close: () => void;
  title: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className="vestuario-dialog"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header className="vestuario-bar">
        <h2>{title}</h2>
        <button aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}

function Gallery({ photos, title }: { photos: string[]; title: string }) {
  const [index, setIndex] = useState(0);
  const [open, expand] = useState(false);
  const [zoom, magnify] = useState(false);
  const touch = useRef(0);
  const count = photos.length;
  if (!count) return null;
  const change = (n: number) => {
    setIndex((n + count) % count);
    magnify(false);
  };
  function frame(full: boolean) {
    return (
      <div
        className={full ? "vestuario-full" : "vestuario-gallery"}
        onTouchStart={(e) => {
          touch.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touch.current;
          if (!zoom && Math.abs(dx) > 48) change(index + (dx < 0 ? 1 : -1));
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") change(index + 1);
          if (e.key === "ArrowLeft") change(index - 1);
        }}
      >
        <button
          type="button"
          className="vestuario-photo"
          aria-label={full ? "Cambiar zoom" : "Ampliar foto"}
          onClick={() => (full ? magnify(!zoom) : expand(true))}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className={full && zoom ? "vestuario-zoom" : ""}
            src={photos[index]}
            alt={title + " · Foto " + (index + 1)}
            loading="lazy"
          />
          {full && (
            <span className="vestuario-magnify">
              {zoom ? <ZoomOut /> : <ZoomIn />}
            </span>
          )}
        </button>
        {count > 1 && (
          <>
            <span className="vestuario-counter">
              {index + 1}/{count}
            </span>
            <button
              className="vestuario-prev"
              aria-label="Foto anterior"
              onClick={() => change(index - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              className="vestuario-next"
              aria-label="Foto siguiente"
              onClick={() => change(index + 1)}
            >
              <ChevronRight />
            </button>
            <div className="vestuario-dots">
              {photos.map((_, n) => (
                <button
                  key={n}
                  aria-label={"Foto " + (n + 1)}
                  aria-pressed={index === n}
                  onClick={() => change(n)}
                />
              ))}
            </div>
          </>
        )}
      </div>
    );
  }
  return (
    <>
      {frame(false)}
      {open && (
        <Modal
          title={title}
          close={() => {
            expand(false);
            magnify(false);
          }}
        >
          {frame(true)}
        </Modal>
      )}
    </>
  );
}

type Edit = Pick<
  Entry,
  "match" | "title" | "body" | "category" | "pinned" | "id"
> & {
  photos: string[];
};
const blank: Edit = {
  title: "",
  body: "",
  category: "Noticias",
  pinned: false,
  id: "",
  photos: [],
};

function Composer({
  initial,
  viewer,
  close,
  save,
}: {
  initial: Edit;
  viewer: Viewer;
  close: () => void;
  save: (data: Edit, draft: boolean) => Promise<void>;
}) {
  const [data, update] = useState(initial);
  const [preview, show] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const patch = (changes: Partial<Edit>) =>
    update((old) => ({ ...old, ...changes }));
  const roster = viewer.roster ?? [];
  const match = data.match;
  const issue = () =>
    match ? problem(match) : data.title.trim() ? "" : "Escribe un título.";
  async function add(files: File[]) {
    fail("");
    if (files.length + data.photos.length > 10)
      return fail("Puedes agregar hasta 10 fotos.");
    setBusy(true);
    try {
      const photos = [...data.photos];
      for (const file of files) photos.push(await compress(file));
      patch({ photos });
    } catch {
      fail(
        "No pudimos procesar las fotos. Prueba con JPG, PNG o WebP de hasta 24 MB.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function submit(draft: boolean) {
    if (issue()) return fail(issue());
    setBusy(true);
    fail("");
    try {
      await save(
        match
          ? { ...data, title: "Convocatoria vs. " + match.rival, photos: [] }
          : data,
        draft,
      );
    } catch (e) {
      fail(e instanceof Error ? e.message : "Error al guardar.");
    } finally {
      setBusy(false);
    }
  }
  function move(i: number, to: number) {
    const photos = data.photos.slice();
    photos.splice(to, 0, photos.splice(i, 1)[0]);
    patch({ photos });
  }
  return (
    <Modal
      title={
        preview
          ? "Vista previa"
          : data.id
            ? "Editar publicación"
            : "Nueva publicación"
      }
      close={() => {
        if (!busy) close();
      }}
    >
      <div className="vestuario-editor">
        <p className="vestuario-muted">
          {viewer.name} · Admin · {viewer.team}
        </p>
        {preview && match ? (
          <MatchCard m={match} viewer={viewer} body={data.body} />
        ) : preview ? (
          <article className="vestuario-card">
            <Gallery photos={data.photos} title={data.title} />
            <div className="vestuario-copy">
              <span className="vestuario-tag">{data.category}</span>
              <h2>{data.title}</h2>
              <p>{data.body}</p>
            </div>
          </article>
        ) : (
          <fieldset disabled={busy}>
            <label>
              Categoría
              <select
                value={data.category}
                disabled={!!initial.match}
                onChange={(e) => {
                  fail("");
                  const category = e.target.value;
                  patch({
                    category,
                    match:
                      category === "Convocatorias"
                        ? matchDefaults(roster)
                        : undefined,
                  });
                }}
              >
                {categories.map((c) => (
                  <option
                    disabled={
                      c === "Convocatorias" && !!initial.id && !initial.match
                    }
                    key={c}
                  >
                    {c}
                  </option>
                ))}
              </select>
            </label>
            {match ? (
              <MatchFields
                m={match}
                roster={roster}
                change={(value) => patch({ match: value })}
              />
            ) : (
              <label>
                Título
                <input
                  maxLength={110}
                  placeholder="¿Qué quieres anunciar?"
                  value={data.title}
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </label>
            )}
            <label>
              {match ? "Mensaje para el equipo" : "Descripción"}
              <textarea
                maxLength={4000}
                rows={4}
                placeholder="Escribe aquí los detalles…"
                value={data.body}
                onChange={(e) => patch({ body: e.target.value })}
              />
            </label>
            {!match && (
              <>
                <div className="vestuario-bar">
                  <b>Fotos ({data.photos.length}/10)</b>
                  <button onClick={() => camera.current?.click()}>
                    <Camera size={17} />
                    Cámara
                  </button>
                  <button onClick={() => picker.current?.click()}>
                    <ImagePlus size={17} />
                    Galería
                  </button>
                </div>
                <input
                  hidden
                  ref={picker}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    void add(Array.from(e.target.files || []));
                    e.target.value = "";
                  }}
                />
                <input
                  hidden
                  ref={camera}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => {
                    void add(Array.from(e.target.files || []));
                    e.target.value = "";
                  }}
                />
                {!!data.photos.length && (
                  <>
                    <div className="vestuario-thumbs">
                      {data.photos.map((url, i) => (
                        <div key={i}>
                          <button
                            aria-label="Elegir portada"
                            style={{ backgroundImage: "url(" + url + ")" }}
                            onClick={() => move(i, 0)}
                          >
                            {i === 0 && <span>Portada</span>}
                          </button>
                          <button
                            aria-label="Quitar foto"
                            onClick={() =>
                              patch({
                                photos: data.photos.filter((_, n) => n !== i),
                              })
                            }
                          >
                            <X size={15} />
                          </button>
                          {i > 0 && (
                            <button
                              aria-label="Mover antes"
                              onClick={() => move(i, i - 1)}
                            >
                              <ChevronLeft size={16} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    <small>Toca una foto para elegir la portada.</small>
                  </>
                )}
              </>
            )}
            <label className="vestuario-check">
              Fijar en el mural
              <input
                type="checkbox"
                checked={data.pinned}
                onChange={(e) => patch({ pinned: e.target.checked })}
              />
            </label>
          </fieldset>
        )}
        {error && <p role="alert">{error}</p>}
        {preview ? (
          <>
            <small>Visible para todo el equipo</small>
            <button
              disabled={busy}
              className="vestuario-primary"
              onClick={() => submit(false)}
            >
              <Send size={17} />
              {busy
                ? "Guardando…"
                : match
                  ? "Publicar convocatoria"
                  : "Publicar"}
            </button>
            <button disabled={busy} onClick={() => show(false)}>
              Volver a editar
            </button>
          </>
        ) : (
          <>
            <button
              className="vestuario-primary"
              disabled={busy}
              onClick={() => {
                if (issue()) return fail(issue());
                fail("");
                show(true);
              }}
            >
              <Eye size={18} />
              {busy ? "Procesando…" : "Vista previa"}
            </button>
            <button disabled={busy} onClick={() => submit(true)}>
              Guardar borrador
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}

async function request(op?: string, key = "", input?: unknown) {
  const r = await fetch(
    api,
    op
      ? {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-datafut": "vestuario",
          },
          body: JSON.stringify({ op, key, input }),
        }
      : { cache: "no-store" },
  );
  if (!r.ok)
    throw Error(
      r.status === 502
        ? "No pudimos subir las fotos. Revisa tu conexión y vuelve a intentarlo."
        : r.status === 400
          ? "Revisa los datos y recarga la plantilla si ha cambiado."
          : r.status === 403
            ? "No tienes permisos para esta acción."
            : r.status === 401
              ? "Vuelve a iniciar sesión."
              : r.status === 413
                ? "Reduce el tamaño de las fotos."
                : "No se pudo actualizar el mural. Inténtalo nuevamente.",
    );
  return (await r.json()) as Entry[];
}

function ShareCall({ id, busy }: { id: string; busy: boolean }) {
  const [message, setMessage] = useState("");
  const [pending, loading] = useState(false);
  const [error, fail] = useState("");
  const [notice, notify] = useState("");
  async function prepare() {
    loading(true);
    fail("");
    notify("");
    try {
      const response = await fetch(api, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-datafut": "vestuario",
        },
        body: JSON.stringify({ op: "share", key: id }),
        cache: "no-store",
      });
      if (!response.ok) throw Error();
      const text = await response.json();
      if (typeof text !== "string" || !text) throw Error();
      setMessage(text);
    } catch {
      setMessage("");
      fail("No se pudo obtener la nómina actualizada. Vuelve a intentarlo.");
    } finally {
      loading(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      notify("Mensaje copiado.");
    } catch {
      notify("Selecciona el texto y cópialo manualmente.");
    }
  }
  return (
    <>
      <button className="df-share" onClick={prepare} disabled={busy || pending}>
        <MessageCircle size={18} />
        {pending ? "Actualizando nómina…" : "Compartir por WhatsApp"}
      </button>
      {error && <p role="alert">{error}</p>}
      {message && (
        <Modal title="Compartir convocatoria" close={() => setMessage("")}>
          <div className="vestuario-editor">
            <small>
              Revisa la nómina antes de elegir el chat. Los motivos de ausencia
              son privados.
            </small>
            <pre className="df-share-text">{message}</pre>
            <div className="vestuario-bar">
              <button disabled={pending} onClick={prepare}>
                Actualizar nómina
              </button>
              <button disabled={pending} onClick={copy}>
                Copiar texto
              </button>
            </div>
            {notice && <small role="status">{notice}</small>}
            <button
              disabled={pending}
              className="vestuario-primary"
              onClick={() =>
                window.open(
                  "https://wa.me/?text=" + encodeURIComponent(message),
                  "_blank",
                  "noopener,noreferrer",
                )
              }
            >
              <MessageCircle size={18} />
              Abrir WhatsApp
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
function Publication({
  post,
  viewer,
  featured,
  onChange,
  edit,
}: {
  post: Entry;
  viewer: Viewer;
  featured: boolean;
  onChange: (op: string, key: string, input?: unknown) => Promise<void>;
  edit: (value: Entry) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const [busy, block] = useState(false);
  const [removing, remove] = useState(false);
  const admin = viewer.role === "admin";
  const player = viewer.role === "player";
  const [expanded, expand] = useState(false);
  const [error, fail] = useState("");
  const { id, seen, draft } = post;
  const automatic = admin && draft && post.author==="DataFut · Automático";
  const artwork = useAwardArt(automatic && !post.photos.length ? post.award : undefined, viewer.team);
  const ready = !automatic || post.photos.length>0 || (!!artwork && artwork!=="error");
  const prepared = automatic && ready && artwork ? {...post,photos:[artwork]} : post;
  const preview = prepared.photos;
  useEffect(() => {
    const article = ref.current;
    if (!article || seen || draft) return;
    let timer: ReturnType<typeof setTimeout>;
    const observer = new IntersectionObserver(
      ([e]) => {
        clearTimeout(timer);
        if (e.isIntersecting)
          timer = setTimeout(() => {
            if (!document.hidden) void onChange("seen", id).catch(() => {});
          }, 1200);
      },
      { threshold: 0.15 },
    );
    observer.observe(article);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [seen, id, draft, onChange]);
  async function act(op: string, input?: unknown) {
    block(true);
    fail("");
    try {
      await onChange(op, id, input);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      block(false);
    }
  }
  return (
    <article
      ref={ref}
      className={
        "vestuario-card" +
        " " +
        (featured && !post.match ? "vestuario-featured" : "")
      }
    >
      {preview.length > 0 ? (
        <Gallery
          key={preview.join()}
          title={post.title}
          photos={preview}
        />
      ) : featured && !post.match ? (
        <div className="vestuario-stadium" />
      ) : null}
      <div className="vestuario-copy">
        <div className="vestuario-bar">
          <span className="vestuario-tag" data-type={post.category}>
            {post.pinned && <Pin size={13} />}
            {draft
              ? automatic ? "Reconocimiento automático" : "Borrador"
              : post.pinned
                ? "Fijado · " + post.category
                : post.category}
          </span>
          {!seen && !draft && <small className="vestuario-new">Nuevo</small>}
          {admin && (
            <details className="vestuario-menu">
              <summary aria-label="Opciones de publicación">
                <MoreHorizontal size={20} />
              </summary>
              <div
                onClick={(e) =>
                  e.currentTarget.closest("details")?.removeAttribute("open")
                }
              >
                {!post.match?.archive && <button disabled={!ready||busy} onClick={()=>edit(prepared)}>Editar</button>}
                {!draft && (
                  <button disabled={busy} onClick={() => act("pin")}>
                    {post.pinned ? "Desfijar" : "Fijar en el mural"}
                  </button>
                )}
                {post.attendance && !post.match?.archive && !draft && (
                  <button
                    disabled={busy}
                    onClick={() => act("close", !post.attendance?.closed)}
                  >
                    {post.attendance.closed
                      ? "Reabrir convocatoria"
                      : "Cerrar convocatoria"}
                  </button>
                )}
                <button onClick={() => remove(true)}>Eliminar</button>
              </div>
            </details>
          )}
        </div>
        {post.match ? (
          <MatchCard
            m={post.match}
            viewer={viewer}
            body={post.body}
            attendance={draft ? undefined : post.attendance}
            act={draft ? undefined : act}
            busy={busy}
          />
        ) : (
          <>
            <h2>{post.title}</h2>
            <p className="vestuario-muted">
              {post.author}{post.author==="DataFut · Automático"?"":" · Admin"} · {date(post.created)}
            </p>
            <p>
              {expanded ? post.body : post.body.slice(0, 190)}
              {!expanded && post.body.length > 190 ? "…" : ""}
            </p>
            {post.body.length > 190 && (
              <button
                className="vestuario-link"
                onClick={() => expand(!expanded)}
              >
                {expanded ? "Ver menos" : "Leer más →"}
              </button>
            )}
          </>
        )}{" "}
        {automatic ? (
          <div className="mt-3 space-y-3">
            <p className="text-sm text-amber-200">Pendiente de aprobación</p>
            {post.award && <p className="text-sm">{post.award.name}
              {post.award.position && " · "+post.award.position}
              {post.award.overall && " · "+post.award.overall+" OVR"}
              {post.award.week && " · Semana del "+post.award.week.split("-").reverse().join("/")}
            </p>}
            {!ready && <p>{artwork==="error"||!post.award?"No se pudo preparar la imagen. Actualiza el mural.":"Preparando imagen…"}</p>}
            <button disabled={busy||!ready} className="vestuario-primary" onClick={()=>{
              if(window.confirm("¿Publicar este reconocimiento en el mural del equipo?"))
                void act("save",{...prepared,draft:false});
            }}>Aprobar y publicar</button>
            <button disabled={busy||!ready} className="vestuario-link" onClick={()=>edit(prepared)}>Editar</button>
          </div>
        ) : draft ? (
          <button className="vestuario-link" onClick={()=>edit(post)}>
            Continuar borrador →
          </button>
        ) : post.match ? (
          admin && <ShareCall id={id} busy={busy} />
        ) : (
          <>
            {admin && <SharePost key={JSON.stringify([post.title,post.body,post.photos])} post={post} />}
            <div className="vestuario-foot">
              <b>{player ? "Reacciona" : "Reacciones"}</b>
              {admin && (
                <span title="Lectores únicos">
                  <Eye size={15} />
                  {post.views}
                </span>
              )}
            </div>
            <div className="vestuario-faces">
              {faces.map((f, i) =>
                player ? (
                  <button
                    key={f}
                    disabled={busy}
                    aria-label={labels[i] + " · " + post.counts[i]}
                    title={labels[i]}
                    aria-pressed={post.mine === f}
                    onClick={() => act("react", post.mine === f ? "" : f)}
                  >
                    {f} {post.counts[i]}
                  </button>
                ) : (
                  <span key={f} title={labels[i]}>
                    {f} {post.counts[i]}
                  </span>
                ),
              )}
            </div>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      {removing && (
        <Modal close={() => remove(false)} title="¿Eliminar publicación?">
          <div className="vestuario-editor">
            <p>
              Se eliminará «{post.title}» junto con{" "}
              {post.match
                ? "la nómina y las respuestas"
                : "sus fotos y reacciones"}
              .
            </p>
            <button disabled={busy} onClick={() => act("delete")}>
              Eliminar definitivamente
            </button>
            <button onClick={() => remove(false)}>Cancelar</button>
            {error && <p role="alert">{error}</p>}
          </div>
        </Modal>
      )}
    </article>
  );
}

export default function Wall({ viewer }: { viewer: Viewer }) {
  const admin = viewer.role === "admin";
  const [entries, set] = useState<Entry[] | null>(null);
  const birthdays = useBirthdays(true);
  const [filter, choose] = useState("Todo");
  const [editor, edit] = useState<Edit | null>(null);
  const [error, fail] = useState("");
  const serial = useRef(0);
  const refresh = useCallback(
    async (op?: string, key?: string, input?: unknown) => {
      const version = ++serial.current;
      const result = await request(op, key, input);
      if (version !== serial.current) return;
      set(result);
      if(op==="save" && !(input as Entry).draft) choose("Todo");
      fail("");
      window.dispatchEvent(
        new CustomEvent("vestuario:unread", {
          detail: result.filter((p) => !p.draft && !p.seen).length,
        }),
      );
    },
    [],
  );
  useEffect(() => {
    function load() {
      if (!document.hidden) void refresh().catch((e) => fail(e.message));
    }
    load();
    const timer = setInterval(load, 30000);
    window.addEventListener("focus", load);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [refresh]);
  const filtered = (entries || []).filter((p) =>
    filter === "Borradores"
      ? p.draft
      : !p.draft && (filter === "Todo" || p.category === filter),
  );
  const celebrations = filter === "Todo" || filter === "Comunicados" ? birthdays : [];
  const lead = filtered.find((p) => p.pinned);
  const render = (p: Entry) => (
    <Publication
      key={p.id}
      viewer={viewer}
      post={p}
      featured={p === lead}
      edit={edit}
      onChange={refresh}
    />
  );
  return (
    <main className="vestuario-wall">
      <div className="dashboard-page-container vestuario-wrap">
        <PageHeading label="Comunidad del equipo" title="Vestuario" description={`Toda la actualidad de ${viewer.team}`}>
          {admin && (
            <button className="vestuario-primary" onClick={() => edit(blank)}>
              <Plus size={19} />
              Nueva publicación
            </button>
          )}
        </PageHeading>
        {error && <p role="alert">{error}</p>}
        {lead && render(lead)}
        <nav className="vestuario-filters" aria-label="Filtrar publicaciones">
          {(admin ? [...filters, "Borradores"] : filters).map((f) => (
            <button
              key={f}
              aria-pressed={f === filter}
              onClick={() => choose(f)}
            >
              {f}
            </button>
          ))}
        </nav>
        {!entries && !error && (
          <div>
            <LoadingSkeletonContent />
          </div>
        )}
        {entries && !filtered.length && !celebrations.length && (
          <section className="vestuario-empty">
            <Shirt size={34} />
            <h2>
              {filter === "Todo"
                ? "Bienvenido al Vestuario"
                : filter === "Borradores"
                  ? "No hay borradores"
                  : "Sin publicaciones en esta categoría"}
            </h2>
            {filter === "Todo" && (
              <p>
                {admin
                  ? "Comparte la primera noticia, convocatoria o foto del equipo."
                  : "Aquí encontrarás las novedades que publique tu equipo."}
              </p>
            )}
          </section>
        )}
        <div className="vestuario-grid">
          {celebrations.map(person => (
            <section key={person.id} className="vestuario-card p-5">
              <h2 className="mb-4 text-center">¡Feliz cumpleaños, {person.full_name.split(" ")[0]}!</h2>
              <BirthdayCard name={person.full_name} player={person.card}/>
            </section>
          ))}
          {filtered.filter((p) => p !== lead).map(render)}
        </div>
      </div>
      {editor && (
        <Composer
          initial={editor}
          viewer={viewer}
          close={() => edit(null)}
          save={async (data, draft) => {
            await refresh("save", data.id, { ...data, draft });
            choose(draft ? "Borradores" : "Todo");
            edit(null);
          }}
        />
      )}
    </main>
  );
}
