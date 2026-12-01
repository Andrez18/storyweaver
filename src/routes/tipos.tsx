import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Archive, ArchiveRestore, Copy, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";

import { IconoTipo } from "@/components/icono-tipo";
import {
  FUENTES,
  guardarTipo,
  listarTipos,
  uidActual,
  usaNube,
  type EstructuraTipo,
  type ModoTipo,
  type TipoObra,
} from "@/lib/store";
import { descripcionTipo, OPCIONES_ICONO } from "@/lib/tipos-ui";

export const Route = createFileRoute("/tipos")({
  head: () => ({
    meta: [
      { title: "Tipos de obra — Escritos" },
      {
        name: "description",
        content: "Crea y organiza los tipos de obra con los que escribes en Escritos.",
      },
      { property: "og:title", content: "Tipos de obra — Escritos" },
      {
        property: "og:description",
        content: "Crea y organiza los tipos de obra con los que escribes en Escritos.",
      },
    ],
  }),
  component: Tipos,
});

type Formulario = {
  nombre: string;
  estructura: EstructuraTipo;
  modo: ModoTipo;
  unidad: string;
  icono: string;
  fuente: string;
  meta: string;
};

const FORM_VACIO: Formulario = {
  nombre: "",
  estructura: "unico",
  modo: "prosa",
  unidad: "Sección",
  icono: "FileText",
  fuente: "newsreader",
  meta: "1500",
};

const fuenteNombre = (id: string) => FUENTES.find((f) => f.id === id)?.nombre ?? id;

/** Tipos del sistema que pueden faltar si aún no se aplicó su migración. */
const SISTEMAS_PENDIENTES = [
  { codigo: "novela", nombre: "Novela", sql: "src/supabase/migracion-02-novela.sql" },
  { codigo: "poema", nombre: "Poema", sql: "src/supabase/migracion-03-poema.sql" },
];

function Tipos() {
  const nav = useNavigate();
  const [tipos, setTipos] = useState<TipoObra[] | null>(null);
  const [uid, setUid] = useState<string | null>(null);
  const [form, setForm] = useState<Formulario | null>(null);
  const [editando, setEditando] = useState<TipoObra | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    const lista = await listarTipos({ soloMios: true, incluirArchivados: true });
    setTipos(lista);
  }

  useEffect(() => {
    let vivo = true;
    (async () => {
      if (usaNube()) {
        const u = await uidActual();
        if (!u) {
          nav({ to: "/entrar" });
          return;
        }
        if (vivo) setUid(u);
      } else if (vivo) {
        setUid("local");
      }
      const lista = await listarTipos({ soloMios: true, incluirArchivados: true });
      if (vivo) setTipos(lista);
    })().catch(() => {
      if (vivo) toast.error("No se pudieron cargar los tipos");
    });
    return () => {
      vivo = false;
    };
  }, [nav]);

  function abrirNuevo() {
    setEditando(null);
    setForm({ ...FORM_VACIO });
  }

  function abrirEditar(t: TipoObra) {
    setEditando(t);
    setForm({
      nombre: t.nombre,
      estructura: t.estructura,
      modo: t.modo,
      unidad: t.unidad,
      icono: t.icono,
      fuente: t.fuente,
      meta: String(t.meta_palabras),
    });
  }

  function cerrar() {
    setForm(null);
    setEditando(null);
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    const nombre = form.nombre.trim();
    if (!nombre) {
      toast.error("Ponle un nombre al tipo");
      return;
    }
    const meta = Number(form.meta);
    if (!Number.isFinite(meta) || meta < 0) {
      toast.error("La meta debe ser un número igual o mayor que cero");
      return;
    }
    setGuardando(true);
    try {
      const ordenNuevo = Math.max(0, ...(tipos ?? []).map((t) => t.orden)) + 1;
      const t: TipoObra = {
        id: editando?.id ?? crypto.randomUUID(),
        user_id: editando?.user_id ?? uid ?? (usaNube() ? null : "local"),
        codigo: null,
        nombre: nombre.slice(0, 40),
        estructura: form.estructura,
        modo: form.modo,
        unidad: form.unidad.trim().slice(0, 24) || "Sección",
        icono: form.icono,
        fuente: form.fuente,
        meta_palabras: Math.trunc(meta),
        orden: editando?.orden ?? ordenNuevo,
        archivado: editando?.archivado ?? false,
        ...(editando?.creado ? { creado: editando.creado } : {}),
      };
      await guardarTipo(t);
      await cargar();
      cerrar();
      toast.success(editando ? "Tipo actualizado" : "Tipo creado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar el tipo");
    } finally {
      setGuardando(false);
    }
  }

  async function duplicar(t: TipoObra) {
    try {
      const ordenNuevo = Math.max(0, ...(tipos ?? []).map((x) => x.orden)) + 1;
      await guardarTipo({
        ...t,
        id: crypto.randomUUID(),
        user_id: usaNube() ? uid : "local",
        codigo: null,
        nombre: `${t.nombre} (copia)`.slice(0, 40),
        orden: ordenNuevo,
        archivado: false,
      });
      await cargar();
      toast.success("Tipo duplicado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo duplicar el tipo");
    }
  }

  async function archivar(t: TipoObra) {
    if (!t.archivado && !confirm(`¿Archivar «${t.nombre}»? Las obras que lo usan no cambian.`))
      return;
    try {
      await guardarTipo({ ...t, archivado: !t.archivado });
      await cargar();
      toast.success(t.archivado ? "Tipo restaurado" : "Tipo archivado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo actualizar el tipo");
    }
  }

  const faltantes =
    usaNube() && tipos
      ? SISTEMAS_PENDIENTES.filter((s) => !tipos.some((t) => t.codigo === s.codigo))
      : [];

  return (
    <div className="min-h-screen pb-24">
      <header className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-5 pt-6">
        <Link
          to="/"
          className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
        >
          ← Escritos
        </Link>
        <button
          onClick={abrirNuevo}
          disabled={!uid}
          className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> Nuevo tipo
        </button>
      </header>

      <main className="mx-auto max-w-4xl px-5 pt-12">
        <h1 className="text-4xl font-bold tracking-tight">Tipos de obra.</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Define cómo se escribe y se presenta cada obra. Los tipos del sistema no se editan, pero
          puedes duplicarlos para personalizarlos.
        </p>

        {!usaNube() && (
          <p className="mt-4 rounded-2xl bg-secondary px-4 py-3 text-sm text-muted-foreground">
            Guardando en este dispositivo. Conecta la base de datos para compartir tus tipos entre
            dispositivos.
          </p>
        )}

        {faltantes.length > 0 && (
          <div className="mt-4 rounded-2xl bg-highlight px-4 py-3 text-sm text-accent-foreground">
            <p className="font-medium">Faltan tipos del sistema en la base de datos</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {faltantes.map((s) => (
                <li key={s.codigo}>
                  «{s.nombre}»: ejecuta <code>{s.sql}</code> en Supabase.
                </li>
              ))}
            </ul>
          </div>
        )}

        {form && (
          <form onSubmit={guardar} className="mt-8 rounded-3xl bg-card p-7 shadow-float">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-2xl font-semibold">{editando ? "Editar tipo" : "Nuevo tipo"}</h2>
              <button
                type="button"
                onClick={cerrar}
                aria-label="Cerrar"
                className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="mt-5 block">
              <span className="text-sm font-medium">Nombre</span>
              <input
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                maxLength={40}
                required
                autoFocus
                placeholder="Cuento, ensayo, microrrelato…"
                className="mt-1.5 w-full rounded-xl bg-secondary px-4 py-3 text-sm outline-none"
              />
            </label>

            <label className="mt-4 block">
              <span className="text-sm font-medium">Estructura</span>
              <select
                value={form.estructura}
                onChange={(e) => {
                  const estructura: EstructuraTipo =
                    e.target.value === "capitulos" ? "capitulos" : "unico";
                  setForm({
                    ...form,
                    estructura,
                    unidad:
                      estructura === "capitulos" && form.unidad === "Sección"
                        ? "Capítulo"
                        : estructura === "unico" && form.unidad === "Capítulo"
                          ? "Sección"
                          : form.unidad,
                  });
                }}
                className="mt-1.5 w-full rounded-xl bg-secondary px-4 py-3 text-sm outline-none"
              >
                <option value="unico">Documento único</option>
                <option value="capitulos">Capítulos</option>
              </select>
              <span className="mt-1 block text-xs text-muted-foreground">
                {form.estructura === "capitulos"
                  ? "Cada capítulo es un título dentro de la misma obra."
                  : "Todo el texto se escribe en un solo documento."}
              </span>
            </label>

            <label className="mt-4 block">
              <span className="text-sm font-medium">Modo</span>
              <select
                value={form.modo}
                onChange={(e) =>
                  setForm({ ...form, modo: e.target.value === "verso" ? "verso" : "prosa" })
                }
                className="mt-1.5 w-full rounded-xl bg-secondary px-4 py-3 text-sm outline-none"
              >
                <option value="prosa">Prosa</option>
                <option value="verso">Verso</option>
              </select>
              <span className="mt-1 block text-xs text-muted-foreground">
                {form.modo === "verso"
                  ? "Cada línea es un verso; una línea en blanco separa estrofas."
                  : "Párrafos con la lectura y la sangría habituales."}
              </span>
            </label>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium">Icono</span>
                <select
                  value={form.icono}
                  onChange={(e) => setForm({ ...form, icono: e.target.value })}
                  className="mt-1.5 w-full rounded-xl bg-secondary px-4 py-3 text-sm outline-none"
                >
                  {OPCIONES_ICONO.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-sm font-medium">Fuente por defecto</span>
                <select
                  value={form.fuente}
                  onChange={(e) => setForm({ ...form, fuente: e.target.value })}
                  className="mt-1.5 w-full rounded-xl bg-secondary px-4 py-3 text-sm outline-none"
                >
                  {FUENTES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nombre}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium">Nombre de las unidades</span>
                <input
                  value={form.unidad}
                  onChange={(e) => setForm({ ...form, unidad: e.target.value })}
                  maxLength={24}
                  placeholder="Sección"
                  className="mt-1.5 w-full rounded-xl bg-secondary px-4 py-3 text-sm outline-none"
                />
                <span className="mt-1 block text-xs text-muted-foreground">
                  Nombre de cada capítulo cuando la estructura es «Capítulos».
                </span>
              </label>
              <label className="block">
                <span className="text-sm font-medium">Meta de palabras</span>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={form.meta}
                  onChange={(e) => setForm({ ...form, meta: e.target.value })}
                  className="mt-1.5 w-full rounded-xl bg-secondary px-4 py-3 text-sm outline-none"
                />
                <span className="mt-1 block text-xs text-muted-foreground">
                  0 significa sin meta.
                </span>
              </label>
            </div>

            <div className="mt-5 rounded-2xl bg-secondary px-4 py-3 text-sm">
              <p className="font-medium">
                {form.estructura === "capitulos" ? "Capítulos" : "Documento único"} ·{" "}
                {form.modo === "verso" ? "verso" : "prosa"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {form.modo === "verso"
                  ? form.estructura === "capitulos"
                    ? "Cada capítulo agrupa versos; una línea en blanco separa estrofas."
                    : "Cada línea es un verso; una línea en blanco separa estrofas."
                  : form.estructura === "capitulos"
                    ? "Los capítulos se crean como títulos dentro de la misma obra."
                    : "Todo el texto se escribe en un solo documento."}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                disabled={guardando}
                className="rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground disabled:opacity-60"
              >
                {guardando ? "Guardando…" : "Guardar tipo"}
              </button>
              <button type="button" onClick={cerrar} className="text-sm text-muted-foreground">
                Cancelar
              </button>
            </div>
          </form>
        )}

        {tipos === null ? (
          <p className="mt-10 text-center text-muted-foreground">Cargando…</p>
        ) : (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {tipos.map((t) => (
              <article
                key={t.id}
                className={`rounded-3xl bg-card p-6 shadow-float ${t.archivado ? "opacity-60" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-secondary text-foreground">
                    <IconoTipo nombre={t.icono} className="h-5 w-5" />
                  </span>
                  <div className="flex flex-wrap justify-end gap-1 text-xs">
                    {t.codigo && (
                      <span className="rounded-full bg-highlight px-2 py-0.5 text-accent-foreground">
                        Predeterminado
                      </span>
                    )}
                    {t.archivado && (
                      <span className="rounded-full bg-secondary px-2 py-0.5">Archivado</span>
                    )}
                  </div>
                </div>

                <h2 className="mt-4 text-2xl font-semibold">{t.nombre}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{descripcionTipo(t)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t.meta_palabras > 0
                    ? `${t.meta_palabras.toLocaleString("es")} palabras`
                    : "Sin meta"}{" "}
                  · {fuenteNombre(t.fuente)}
                </p>

                <div className="mt-5 flex flex-wrap gap-2 text-sm">
                  {t.codigo ? (
                    <button
                      onClick={() => void duplicar(t)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 transition hover:bg-secondary/70"
                    >
                      <Copy className="h-3.5 w-3.5" /> Duplicar
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => abrirEditar(t)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 transition hover:bg-secondary/70"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Editar
                      </button>
                      <button
                        onClick={() => void archivar(t)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 transition hover:bg-secondary/70"
                      >
                        {t.archivado ? (
                          <ArchiveRestore className="h-3.5 w-3.5" />
                        ) : (
                          <Archive className="h-3.5 w-3.5" />
                        )}
                        {t.archivado ? "Restaurar" : "Archivar"}
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
