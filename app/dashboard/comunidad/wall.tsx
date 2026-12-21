"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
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
import styles from "./wall.module.css";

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
      className={styles.dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header className={styles.bar}>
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
        className={full ? styles.full : styles.gallery}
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
          className={styles.photo}
          aria-label={full ? "Cambiar zoom" : "Ampliar foto"}
          onClick={() => (full ? magnify(!zoom) : expand(true))}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className={full && zoom ? styles.zoom : ""}
            src={photos[index]}
            alt={title + " · Foto " + (index + 1)}
            loading="lazy"
          />
          {full && (
            <span className={styles.magnify}>
              {zoom ? <ZoomOut /> : <ZoomIn />}
            </span>
          )}
        </button>
        {count > 1 && (
          <>
            <span className={styles.counter}>
              {index + 1}/{count}
            </span>
            <button
              className={styles.prev}
              aria-label="Foto anterior"
              onClick={() => change(index - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              className={styles.next}
              aria-label="Foto siguiente"
              onClick={() => change(index + 1)}
            >
              <ChevronRight />
            </button>
            <div className={styles.dots}>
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

type Edit = Pick<Entry, "title" | "body" | "category" | "pinned" | "id"> & {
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

async function compress(file: File) {
  if (!file.type.startsWith("image/") || file.size > 24 * 1024 * 1024)
    throw Error("Usa fotos de hasta 24 MB.");
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
  canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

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
    if (!data.title.trim()) return fail("Escribe un título.");
    setBusy(true);
    fail("");
    try {
      await save(data, draft);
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
      <div className={styles.editor}>
        <p className={styles.muted}>
          {viewer.name} · Admin · {viewer.team}
        </p>
        {preview ? (
          <article className={styles.card}>
            <Gallery photos={data.photos} title={data.title} />
            <div className={styles.copy}>
              <span className={styles.tag}>{data.category}</span>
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
                onChange={(e) => patch({ category: e.target.value })}
              >
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Título
              <input
                maxLength={110}
                placeholder="¿Qué quieres anunciar?"
                value={data.title}
                onChange={(e) => patch({ title: e.target.value })}
              />
            </label>
            <label>
              Descripción
              <textarea
                maxLength={4000}
                rows={4}
                placeholder="Escribe aquí los detalles…"
                value={data.body}
                onChange={(e) => patch({ body: e.target.value })}
              />
            </label>
            <div className={styles.bar}>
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
                <div className={styles.thumbs}>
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
            <label className={styles.check}>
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
              className={styles.primary}
              onClick={() => submit(false)}
            >
              <Send size={17} />
              {busy ? "Guardando…" : "Publicar"}
            </button>
            <button disabled={busy} onClick={() => show(false)}>
              Volver a editar
            </button>
          </>
        ) : (
          <>
            <button
              className={styles.primary}
              disabled={busy}
              onClick={() => {
                if (!data.title.trim()) return fail("Escribe un título.");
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
      r.status === 403
        ? "No tienes permisos para esta acción."
        : r.status === 401
          ? "Vuelve a iniciar sesión."
          : r.status === 413
            ? "Reduce el tamaño de las fotos."
            : "No se pudo actualizar el mural. Inténtalo nuevamente.",
    );
  return (await r.json()) as Entry[];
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
  edit: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const [busy, block] = useState(false);
  const [removing, remove] = useState(false);
  const admin = viewer.role === "admin";
  const player = viewer.role === "player";
  const [expanded, expand] = useState(false);
  const [error, fail] = useState("");
  const { id, seen, draft } = post;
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
      className={styles.card + " " + (featured ? styles.featured : "")}
    >
      {post.photos.length > 0 ? (
        <Gallery
          key={post.photos.join()}
          title={post.title}
          photos={post.photos}
        />
      ) : featured ? (
        <div className={styles.stadium} />
      ) : null}
      <div className={styles.copy}>
        <div className={styles.bar}>
          <span className={styles.tag} data-type={post.category}>
            {post.pinned && <Pin size={13} />}
            {draft
              ? "Borrador"
              : post.pinned
                ? "Fijado · " + post.category
                : post.category}
          </span>
          {!seen && !draft && <small className={styles.new}>Nuevo</small>}
          {admin && (
            <details className={styles.menu}>
              <summary aria-label="Opciones de publicación">
                <MoreHorizontal size={20} />
              </summary>
              <div
                onClick={(e) =>
                  e.currentTarget.closest("details")?.removeAttribute("open")
                }
              >
                <button onClick={edit}>Editar</button>
                {!draft && (
                  <button disabled={busy} onClick={() => act("pin")}>
                    {post.pinned ? "Desfijar" : "Fijar en el mural"}
                  </button>
                )}
                <button onClick={() => remove(true)}>Eliminar</button>
              </div>
            </details>
          )}
        </div>
        <h2>{post.title}</h2>
        <p className={styles.muted}>
          {post.author} · Admin · {date(post.created)}
        </p>
        <p>
          {expanded ? post.body : post.body.slice(0, 190)}
          {!expanded && post.body.length > 190 ? "…" : ""}
        </p>
        {post.body.length > 190 && (
          <button className={styles.link} onClick={() => expand(!expanded)}>
            {expanded ? "Ver menos" : "Leer más →"}
          </button>
        )}
        {draft ? (
          <button className={styles.link} onClick={edit}>
            Continuar borrador →
          </button>
        ) : (
          <>
            <div className={styles.foot}>
              <b>{player ? "Reacciona" : "Reacciones"}</b>
              {admin && (
                <span title="Lectores únicos">
                  <Eye size={15} />
                  {post.views}
                </span>
              )}
            </div>
            <div className={styles.faces}>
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
          <div className={styles.editor}>
            <p>Se eliminarán «{post.title}», sus fotos y las reacciones.</p>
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
  const lead = filtered.find((p) => p.pinned);
  const render = (p: Entry) => (
    <Publication
      key={p.id}
      viewer={viewer}
      post={p}
      featured={p === lead}
      edit={() => edit(p)}
      onChange={refresh}
    />
  );
  return (
    <main className={styles.wall}>
      <div className={styles.wrap}>
        <header className={styles.head}>
          <div>
            <h1>Vestuario</h1>
            <p>Toda la actualidad de {viewer.team}</p>
          </div>
          {admin && (
            <button className={styles.primary} onClick={() => edit(blank)}>
              <Plus size={19} />
              Nueva publicación
            </button>
          )}
        </header>
        {error && <p role="alert">{error}</p>}
        {lead && render(lead)}
        <nav className={styles.filters} aria-label="Filtrar publicaciones">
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
        {!entries && !error && <p role="status">Cargando publicaciones…</p>}
        {entries && !filtered.length && (
          <section className={styles.empty}>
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
        <div className={styles.grid}>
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
