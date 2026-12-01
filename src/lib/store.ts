import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type Estado = "borrador" | "publicado";
export type EstructuraTipo = "unico" | "capitulos";
export type ModoTipo = "prosa" | "verso";

/** Cómo se escribe y se presenta una obra. Los tipos del sistema tienen
 *  `codigo`; los que crea cada persona lo dejan en `null`. */
export type TipoObra = {
  id: string;
  user_id: string | null;
  codigo: string | null;
  nombre: string;
  estructura: EstructuraTipo;
  modo: ModoTipo;
  unidad: string;
  icono: string;
  fuente: string;
  meta_palabras: number;
  orden: number;
  archivado: boolean;
  creado?: string;
};

export type Escrito = {
  id: string;
  tipo_id: string;
  titulo: string;
  subtitulo: string;
  contenido: string; // HTML con formato
  sinopsis: string;
  fuente: string;
  etiquetas: string[];
  estado: Estado;
  autor: string;
  creado: string;
  actualizado: string;
  publicado_en: string | null;
  meta_palabras: number;
  palabras: number;
  user_id?: string;
};

export type Obra = Escrito & { tipo: TipoObra };

export const TIPO_ESCRITO_ID = "00000000-0000-0000-0000-000000000001";
export const TIPO_NOVELA_ID = "00000000-0000-0000-0000-000000000002";
export const TIPO_POEMA_ID = "00000000-0000-0000-0000-000000000003";

export const TIPO_SISTEMA_ESCRITO: TipoObra = {
  id: TIPO_ESCRITO_ID,
  user_id: null,
  codigo: "escrito",
  nombre: "Escrito",
  estructura: "unico",
  modo: "prosa",
  unidad: "Sección",
  icono: "FileText",
  fuente: "newsreader",
  meta_palabras: 1500,
  orden: 0,
  archivado: false,
};

export const TIPO_SISTEMA_NOVELA: TipoObra = {
  id: TIPO_NOVELA_ID,
  user_id: null,
  codigo: "novela",
  nombre: "Novela",
  estructura: "capitulos",
  modo: "prosa",
  unidad: "Capítulo",
  icono: "BookOpen",
  fuente: "literata",
  meta_palabras: 40000,
  orden: 1,
  archivado: false,
};

export const TIPO_SISTEMA_POEMA: TipoObra = {
  id: TIPO_POEMA_ID,
  user_id: null,
  codigo: "poema",
  nombre: "Poema",
  estructura: "unico",
  modo: "verso",
  unidad: "Sección",
  icono: "Feather",
  fuente: "lora",
  meta_palabras: 0,
  orden: 2,
  archivado: false,
};

const TIPOS_SISTEMA = [TIPO_SISTEMA_ESCRITO, TIPO_SISTEMA_NOVELA, TIPO_SISTEMA_POEMA];
const TIPOS_LOCAL = "escritos.tipos.v1";

export const esTipoSistema = (t: TipoObra) => t.codigo !== null;

export function normalizarTipo(t: Partial<TipoObra>): TipoObra {
  const meta =
    typeof t.meta_palabras === "number" && Number.isFinite(t.meta_palabras)
      ? Math.max(0, Math.trunc(t.meta_palabras))
      : 0;
  const orden = typeof t.orden === "number" && Number.isFinite(t.orden) ? Math.trunc(t.orden) : 0;
  return {
    id: t.id ?? crypto.randomUUID(),
    user_id: t.user_id ?? null,
    codigo: t.codigo ?? null,
    nombre: (t.nombre ?? "").trim() || "Sin nombre",
    estructura: t.estructura === "capitulos" ? "capitulos" : "unico",
    modo: t.modo === "verso" ? "verso" : "prosa",
    unidad: (t.unidad ?? "").trim() || "Sección",
    icono: t.icono ?? "FileText",
    fuente: t.fuente ?? "newsreader",
    meta_palabras: meta,
    orden,
    archivado: Boolean(t.archivado),
    ...(t.creado ? { creado: t.creado } : {}),
  };
}

function leerTiposLocal(): TipoObra[] {
  if (typeof localStorage === "undefined") return TIPOS_SISTEMA.map((t) => ({ ...t }));
  let guardados: Partial<TipoObra>[] = [];
  try {
    const raw = JSON.parse(localStorage.getItem(TIPOS_LOCAL) || "[]");
    if (Array.isArray(raw)) guardados = raw;
  } catch {
    guardados = [];
  }
  const normalizados = guardados.map(normalizarTipo);
  const propios = normalizados.filter((t) => !TIPOS_SISTEMA.some((s) => s.id === t.id));
  return [...TIPOS_SISTEMA.map((t) => ({ ...t })), ...propios].sort(
    (a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre),
  );
}

function guardarTiposLocal(lista: TipoObra[]) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(TIPOS_LOCAL, JSON.stringify(lista));
}

function upsertTipoLocal(t: TipoObra) {
  guardarTiposLocal([...leerTiposLocal().filter((x) => x.id !== t.id), t]);
}

export function resolverTipo(tipoId: string | null | undefined, tipos: TipoObra[]): TipoObra {
  return tipos.find((t) => t.id === tipoId) ?? TIPO_SISTEMA_ESCRITO;
}

export function normalizarEscrito(e: Escrito): Escrito {
  return {
    ...e,
    tipo_id: e.tipo_id || TIPO_ESCRITO_ID,
    sinopsis: e.sinopsis ?? "",
    meta_palabras: e.meta_palabras ?? 0,
    palabras: e.palabras ?? 0,
  };
}

export function adjuntarTipo(e: Escrito, tipo?: TipoObra | null): Obra {
  return { ...normalizarEscrito(e), tipo: tipo ?? TIPO_SISTEMA_ESCRITO };
}

/** Tipos visibles para quien pregunta. `soloMios` deja fuera los tipos
 *  públicos de otras personas (útil al crear una obra o gestionarlos). */
export async function listarTipos(
  opciones: { incluirArchivados?: boolean; soloMios?: boolean } = {},
): Promise<TipoObra[]> {
  const { incluirArchivados = false, soloMios = false } = opciones;
  const c = sb();
  if (!c) {
    return leerTiposLocal().filter(
      (t) =>
        (incluirArchivados || !t.archivado) &&
        (!soloMios || t.user_id === null || t.user_id === "local"),
    );
  }
  let q = c
    .from("tipos_obra")
    .select("*")
    .order("orden", { ascending: true })
    .order("nombre", { ascending: true });
  if (!incluirArchivados) q = q.eq("archivado", false);
  if (soloMios) {
    const uid = await uidActual();
    q = uid ? q.or(`user_id.is.null,user_id.eq.${uid}`) : q.is("user_id", null);
  }
  const { data, error } = await q;
  if (error) throw error;
  return ((data ?? []) as Partial<TipoObra>[]).map(normalizarTipo);
}

export async function guardarTipo(t: TipoObra): Promise<void> {
  if (t.codigo) throw new Error("Los tipos del sistema no se pueden editar");
  const limpio = normalizarTipo({ ...t, codigo: null });
  const c = sb();
  if (!c) {
    const creado = t.creado ?? new Date().toISOString();
    upsertTipoLocal({ ...limpio, user_id: limpio.user_id ?? "local", creado });
    return;
  }
  const uid = await uidActual();
  if (!uid) throw new Error("Inicia sesión para guardar tipos");
  const { creado: _creado, ...payload } = limpio;
  const { error } = await c.from("tipos_obra").upsert({ ...payload, user_id: uid });
  if (error) throw error;
}

const URL = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
const KEY = (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ??
  import.meta.env["VITE_SUPABASE_ANON_KEY"]) as string | undefined;

let clienteWeb: SupabaseClient | null = null;
let clienteServidor: SupabaseClient | null = null;

/**
 * Cliente de Supabase. En el navegador mantiene la sesión del usuario; en el
 * servidor solo lee (sin sesión), para poder SSR las obras publicadas.
 */
export function sb(): SupabaseClient | null {
  if (!URL || !KEY) return null;
  if (typeof window === "undefined") {
    if (!clienteServidor)
      clienteServidor = createClient(URL, KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
    return clienteServidor;
  }
  if (!clienteWeb) clienteWeb = createClient(URL, KEY);
  return clienteWeb;
}
export const usaNube = () => Boolean(URL && KEY);

const LS = "escritos.v1";
const leerLocal = (): Escrito[] => {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(LS) || "[]");
    return Array.isArray(raw) ? raw.map(normalizarEscrito) : [];
  } catch {
    return [];
  }
};
const guardarLocal = (l: Escrito[]) => localStorage.setItem(LS, JSON.stringify(l));

export function nuevoEscrito(tipo: TipoObra = TIPO_SISTEMA_ESCRITO): Obra {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    tipo_id: tipo.id,
    tipo,
    titulo: "",
    subtitulo: "",
    contenido: "",
    sinopsis: "",
    fuente: tipo.fuente || "newsreader",
    etiquetas: [],
    estado: "borrador",
    autor: typeof localStorage !== "undefined" ? localStorage.getItem("escritos.autor") || "" : "",
    creado: now,
    actualizado: now,
    publicado_en: null,
    meta_palabras: tipo.meta_palabras,
    palabras: 0,
  };
}

export async function listar(soloPublicados: boolean): Promise<Obra[]> {
  const c = sb();
  if (c) {
    let q = c
      .from("escritos")
      .select("*, tipo:tipos_obra(*)")
      .order("actualizado", { ascending: false });
    if (soloPublicados) q = q.eq("estado", "publicado");
    else {
      const { data: u } = await c.auth.getUser();
      if (!u.user) return [];
      q = q.eq("user_id", u.user.id);
    }
    const { data, error } = await q;
    if (error) throw error;
    return ((data ?? []) as (Escrito & { tipo?: TipoObra | null })[]).map((e) =>
      adjuntarTipo(e, e.tipo),
    );
  }
  const tipos = leerTiposLocal();
  const l = leerLocal()
    .sort((a, b) => b.actualizado.localeCompare(a.actualizado))
    .map((e) => adjuntarTipo(e, resolverTipo(e.tipo_id, tipos)));
  return soloPublicados ? l.filter((e) => e.estado === "publicado") : l;
}

export async function obtener(id: string): Promise<Obra | null> {
  const c = sb();
  if (c) {
    const { data } = await c
      .from("escritos")
      .select("*, tipo:tipos_obra(*)")
      .eq("id", id)
      .maybeSingle();
    if (!data) return null;
    const e = data as Escrito & { tipo?: TipoObra | null };
    return adjuntarTipo(e, e.tipo);
  }
  const e = leerLocal().find((x) => x.id === id);
  if (!e) return null;
  return adjuntarTipo(e, resolverTipo(e.tipo_id, leerTiposLocal()));
}

export const TAMANO_PAGINA = 50;

export type Filtro = {
  q?: string;
  tag?: string;
  tipo?: string;
  desde?: number;
  limite?: number;
};

/** Limpia el texto de búsqueda para que no rompa el filtro `.or()` de PostgREST. */
export function normalizarBusqueda(consulta: string): string {
  return consulta
    .replace(/[,%()*\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

/** Filtra en memoria (modo local): obras por texto, etiqueta y tipo. */
export function filtrarLocal<T extends Escrito>(docs: T[], f: Filtro, soloPublicados = true): T[] {
  const q = normalizarBusqueda(f.q ?? "").toLowerCase();
  const tag = (f.tag ?? "").trim().toLowerCase();
  const tipo = (f.tipo ?? "").trim();
  let l = soloPublicados ? docs.filter((e) => e.estado === "publicado") : [...docs];
  if (q) l = l.filter((e) => `${e.titulo} ${e.subtitulo} ${e.contenido}`.toLowerCase().includes(q));
  if (tag) l = l.filter((e) => e.etiquetas.some((t) => t.toLowerCase() === tag));
  if (tipo) l = l.filter((e) => e.tipo_id === tipo);
  l = l.sort((a, b) => b.actualizado.localeCompare(a.actualizado));
  const desde = f.desde ?? 0;
  const limite = f.limite ?? TAMANO_PAGINA;
  return l.slice(desde, desde + limite);
}

/** Obras publicadas con búsqueda, etiqueta, tipo y paginación. */
export async function buscarPublicados(f: Filtro): Promise<Obra[]> {
  const c = sb();
  const desde = f.desde ?? 0;
  const limite = f.limite ?? TAMANO_PAGINA;
  if (c) {
    let q = c.from("escritos").select("*, tipo:tipos_obra(*)").eq("estado", "publicado");
    const texto = normalizarBusqueda(f.q ?? "");
    if (texto) q = q.or(`titulo.ilike.*${texto}*,subtitulo.ilike.*${texto}*`);
    const tag = (f.tag ?? "").trim();
    if (tag) q = q.contains("etiquetas", [tag]);
    if (f.tipo) q = q.eq("tipo_id", f.tipo);
    const { data, error } = await q
      .order("actualizado", { ascending: false })
      .range(desde, desde + limite - 1);
    if (error) throw error;
    return ((data ?? []) as (Escrito & { tipo?: TipoObra | null })[]).map((e) =>
      adjuntarTipo(e, e.tipo),
    );
  }
  const tipos = leerTiposLocal();
  return filtrarLocal(leerLocal(), { ...f, desde, limite }).map((e) =>
    adjuntarTipo(e, resolverTipo(e.tipo_id, tipos)),
  );
}

/** Obras publicadas de un autor. En local no hay varios autores, así que
 *  se devuelven las mismas obras publicadas que muestra la biblioteca. */
export async function publicadosDe(userId: string): Promise<Obra[]> {
  const c = sb();
  if (!c) return listar(true);
  const { data, error } = await c
    .from("escritos")
    .select("*, tipo:tipos_obra(*)")
    .eq("user_id", userId)
    .eq("estado", "publicado")
    .order("actualizado", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as (Escrito & { tipo?: TipoObra | null })[]).map((e) =>
    adjuntarTipo(e, e.tipo),
  );
}

// =====================================================
// Fase 4 — me gustas, favoritos y escritores seguidos
// =====================================================

export type EstadoSocial = {
  meGusta: boolean;
  favorito: boolean;
  likes: number;
};

export type EstadoAutor = {
  siguiendo: boolean;
  seguidores: number;
};

export const SOCIAL_VACIO: EstadoSocial = { meGusta: false, favorito: false, likes: 0 };

const ME_GUSTAS_LOCAL = "escritos.me-gustas.v1";
const FAVORITOS_LOCAL = "escritos.favoritos.v1";
const SIGUIENDO_LOCAL = "escritos.suscripciones.v1";

/** Identificador del autor de una obra. En local, las obras sin `user_id`
 *  comparten la identidad «local». */
export const autorDeObra = (e: Escrito): string => (e.user_id ?? "").trim() || "local";

function leerListaLocal(clave: string): string[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(clave) || "[]");
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function guardarListaLocal(clave: string, ids: string[]) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(clave, JSON.stringify([...new Set(ids)]));
}

/** Añade o quita un id. Lo nuevo queda delante para conservar el orden
 *  de «lo más reciente primero», igual que en la nube. */
function alternarListaLocal(clave: string, id: string): boolean {
  const actual = leerListaLocal(clave);
  const existe = actual.includes(id);
  guardarListaLocal(clave, existe ? actual.filter((x) => x !== id) : [id, ...actual]);
  return !existe;
}

function errorSocial(error: { message?: string } | null): Error {
  const mensaje = error?.message?.trim() || "No se pudo guardar el cambio";
  if (/does not exist|schema cache|relation .* not found/i.test(mensaje))
    return new Error(
      "Las funciones sociales aún no están activadas. Ejecuta src/supabase/migracion-04-social.sql en Supabase.",
    );
  if (/row-level security/i.test(mensaje))
    return new Error(
      "No se pudo guardar el cambio. Puede que la obra ya no esté publicada o que no tengas permiso.",
    );
  return new Error(mensaje);
}

/** Me gusta, favorito y total de me gustas de varias obras a la vez. */
export async function estadoSocial(ids: string[]): Promise<Record<string, EstadoSocial>> {
  const unicos = [...new Set(ids.filter((id) => Boolean(id)))];
  const mapa: Record<string, EstadoSocial> = {};
  for (const id of unicos) mapa[id] = { ...SOCIAL_VACIO };
  if (unicos.length === 0) return mapa;

  const c = sb();
  if (!c) {
    const gustas = new Set(leerListaLocal(ME_GUSTAS_LOCAL));
    const favoritos = new Set(leerListaLocal(FAVORITOS_LOCAL));
    for (const id of unicos) {
      const meGusta = gustas.has(id);
      mapa[id] = { meGusta, favorito: favoritos.has(id), likes: meGusta ? 1 : 0 };
    }
    return mapa;
  }

  // Totales públicos. Si la vista aún no existe, se cuentan las filas.
  const { data: totales, error: errorTotales } = await c
    .from("me_gustas_por_obra")
    .select("obra_id,total")
    .in("obra_id", unicos);
  if (!errorTotales) {
    for (const fila of (totales ?? []) as { obra_id: string; total: number }[]) {
      const actual = mapa[fila.obra_id];
      if (actual) actual.likes = Number(fila.total) || 0;
    }
  } else {
    const { data: filas } = await c.from("me_gustas").select("obra_id").in("obra_id", unicos);
    for (const fila of (filas ?? []) as { obra_id: string }[]) {
      const actual = mapa[fila.obra_id];
      if (actual) actual.likes += 1;
    }
  }

  const uid = await uidActual();
  if (!uid) return mapa;

  const [gustas, favoritos] = await Promise.all([
    c.from("me_gustas").select("obra_id").eq("user_id", uid).in("obra_id", unicos),
    c.from("favoritos").select("obra_id").eq("user_id", uid).in("obra_id", unicos),
  ]);
  for (const fila of (gustas.data ?? []) as { obra_id: string }[]) {
    const actual = mapa[fila.obra_id];
    if (actual) actual.meGusta = true;
  }
  for (const fila of (favoritos.data ?? []) as { obra_id: string }[]) {
    const actual = mapa[fila.obra_id];
    if (actual) actual.favorito = true;
  }
  return mapa;
}

export async function alternarMeGusta(obraId: string): Promise<boolean> {
  const c = sb();
  if (!c) return alternarListaLocal(ME_GUSTAS_LOCAL, obraId);

  const uid = await uidActual();
  if (!uid) throw new Error("Inicia sesión para dar me gusta");

  const { data, error } = await c
    .from("me_gustas")
    .select("id")
    .eq("user_id", uid)
    .eq("obra_id", obraId)
    .maybeSingle();
  if (error) throw errorSocial(error);

  if (data) {
    const { error: errorBorrar } = await c
      .from("me_gustas")
      .delete()
      .eq("user_id", uid)
      .eq("obra_id", obraId);
    if (errorBorrar) throw errorSocial(errorBorrar);
    return false;
  }

  const { error: errorCrear } = await c.from("me_gustas").insert({ user_id: uid, obra_id: obraId });
  if (errorCrear) throw errorSocial(errorCrear);
  return true;
}

export async function alternarFavorito(obraId: string): Promise<boolean> {
  const c = sb();
  if (!c) return alternarListaLocal(FAVORITOS_LOCAL, obraId);

  const uid = await uidActual();
  if (!uid) throw new Error("Inicia sesión para guardar en favoritos");

  const { data, error } = await c
    .from("favoritos")
    .select("id")
    .eq("user_id", uid)
    .eq("obra_id", obraId)
    .maybeSingle();
  if (error) throw errorSocial(error);

  if (data) {
    const { error: errorBorrar } = await c
      .from("favoritos")
      .delete()
      .eq("user_id", uid)
      .eq("obra_id", obraId);
    if (errorBorrar) throw errorSocial(errorBorrar);
    return false;
  }

  const { error: errorCrear } = await c.from("favoritos").insert({ user_id: uid, obra_id: obraId });
  if (errorCrear) throw errorSocial(errorCrear);
  return true;
}

export async function estadoAutor(autorId: string): Promise<EstadoAutor> {
  const c = sb();
  if (!c) {
    const siguiendo = leerListaLocal(SIGUIENDO_LOCAL).includes(autorId);
    return { siguiendo, seguidores: siguiendo ? 1 : 0 };
  }

  let seguidores = 0;
  const { data: total, error } = await c
    .from("seguidores_por_autor")
    .select("total")
    .eq("autor_id", autorId)
    .maybeSingle();
  if (error) {
    const { count } = await c
      .from("suscripciones")
      .select("*", { count: "exact", head: true })
      .eq("autor_id", autorId);
    seguidores = count ?? 0;
  } else {
    seguidores = Number((total as { total?: number } | null)?.total) || 0;
  }

  const uid = await uidActual();
  if (!uid || uid === autorId) return { siguiendo: false, seguidores };

  const { data } = await c
    .from("suscripciones")
    .select("id")
    .eq("seguidor_id", uid)
    .eq("autor_id", autorId)
    .maybeSingle();
  return { siguiendo: Boolean(data), seguidores };
}

export async function alternarSuscripcion(autorId: string): Promise<boolean> {
  const c = sb();
  if (!c) return alternarListaLocal(SIGUIENDO_LOCAL, autorId);

  const uid = await uidActual();
  if (!uid) throw new Error("Inicia sesión para seguir a un escritor");
  if (uid === autorId) throw new Error("No puedes seguirte a ti mismo");

  const { data, error } = await c
    .from("suscripciones")
    .select("id")
    .eq("seguidor_id", uid)
    .eq("autor_id", autorId)
    .maybeSingle();
  if (error) throw errorSocial(error);

  if (data) {
    const { error: errorBorrar } = await c
      .from("suscripciones")
      .delete()
      .eq("seguidor_id", uid)
      .eq("autor_id", autorId);
    if (errorBorrar) throw errorSocial(errorBorrar);
    return false;
  }

  const { error: errorCrear } = await c
    .from("suscripciones")
    .insert({ seguidor_id: uid, autor_id: autorId });
  if (errorCrear) throw errorSocial(errorCrear);
  return true;
}

/** Obras guardadas como favoritas, en el orden en que se guardaron. */
export async function obrasFavoritas(): Promise<Obra[]> {
  const c = sb();
  if (!c) {
    const ids = leerListaLocal(FAVORITOS_LOCAL);
    if (ids.length === 0) return [];
    const tipos = leerTiposLocal();
    const porId = new Map<string, Obra>();
    for (const e of leerLocal()) porId.set(e.id, adjuntarTipo(e, resolverTipo(e.tipo_id, tipos)));
    const favoritas: Obra[] = [];
    for (const id of ids) {
      const obra = porId.get(id);
      if (obra && obra.estado === "publicado") favoritas.push(obra);
    }
    return favoritas;
  }

  const uid = await uidActual();
  if (!uid) return [];
  const { data, error } = await c
    .from("favoritos")
    .select("obra_id")
    .eq("user_id", uid)
    .order("creado", { ascending: false });
  if (error) throw errorSocial(error);

  const ids = ((data ?? []) as { obra_id: string }[]).map((f) => f.obra_id);
  if (ids.length === 0) return [];

  const { data: obras, error: errorObras } = await c
    .from("escritos")
    .select("*, tipo:tipos_obra(*)")
    .in("id", ids)
    .eq("estado", "publicado");
  if (errorObras) throw errorSocial(errorObras);

  const porId = new Map<string, Obra>();
  for (const o of (obras ?? []) as (Escrito & { tipo?: TipoObra | null })[])
    porId.set(o.id, adjuntarTipo(o, o.tipo));

  const favoritas: Obra[] = [];
  for (const id of ids) {
    const obra = porId.get(id);
    if (obra) favoritas.push(obra);
  }
  return favoritas;
}

/** Obras publicadas de los escritores a los que sigue la persona actual. */
export async function obrasSiguiendo(): Promise<Obra[]> {
  const c = sb();
  if (!c) {
    const sigue = new Set(leerListaLocal(SIGUIENDO_LOCAL));
    if (sigue.size === 0) return [];
    const tipos = leerTiposLocal();
    return leerLocal()
      .filter((e) => e.estado === "publicado" && sigue.has(autorDeObra(e)))
      .sort((a, b) => b.actualizado.localeCompare(a.actualizado))
      .map((e) => adjuntarTipo(e, resolverTipo(e.tipo_id, tipos)));
  }

  const uid = await uidActual();
  if (!uid) return [];
  const { data, error } = await c.from("suscripciones").select("autor_id").eq("seguidor_id", uid);
  if (error) throw errorSocial(error);

  const autores = ((data ?? []) as { autor_id: string }[]).map((s) => s.autor_id);
  if (autores.length === 0) return [];

  const { data: obras, error: errorObras } = await c
    .from("escritos")
    .select("*, tipo:tipos_obra(*)")
    .in("user_id", autores)
    .eq("estado", "publicado")
    .order("actualizado", { ascending: false });
  if (errorObras) throw errorSocial(errorObras);

  return ((obras ?? []) as (Escrito & { tipo?: TipoObra | null })[]).map((e) =>
    adjuntarTipo(e, e.tipo),
  );
}

/** Perfil público: lo que se muestra en /autor y nada más. El correo nunca
 *  se guarda aquí ni se consulta para el público. */
export type Perfil = {
  id: string;
  nombre: string;
  biografia: string;
  ubicacion: string;
  enlace: string;
  avatar_url: string;
  actualizado?: string;
};

export const PERFIL_VACIO: Omit<Perfil, "id"> = {
  nombre: "",
  biografia: "",
  ubicacion: "",
  enlace: "",
  avatar_url: "",
};

const PERFIL_LOCAL = "escritos.perfil";

function leerPerfilLocal(): Perfil {
  const base: Perfil = { id: "local", ...PERFIL_VACIO };
  if (typeof localStorage === "undefined") return base;
  let p: Partial<Perfil> = {};
  try {
    p = JSON.parse(localStorage.getItem(PERFIL_LOCAL) || "{}");
  } catch {
    p = {};
  }
  return {
    ...base,
    ...p,
    id: "local",
    nombre: p.nombre || localStorage.getItem("escritos.autor") || "",
  };
}

/** Perfil público de un autor. */
export async function perfil(id: string): Promise<Perfil | null> {
  const c = sb();
  if (!c) return leerPerfilLocal();
  const { data } = await c
    .from("perfiles")
    .select("id, nombre, biografia, ubicacion, enlace, avatar_url, actualizado")
    .eq("id", id)
    .maybeSingle();
  return (data as Perfil) ?? null;
}

export async function guardarPerfil(p: Omit<Perfil, "id">): Promise<void> {
  const limpio = {
    nombre: p.nombre.trim().slice(0, 80),
    biografia: p.biografia.trim().slice(0, 400),
    ubicacion: p.ubicacion.trim().slice(0, 80),
    enlace: p.enlace.trim().slice(0, 200),
    avatar_url: p.avatar_url.trim().slice(0, 400),
    actualizado: new Date().toISOString(),
  };
  const c = sb();
  if (!c) {
    localStorage.setItem(PERFIL_LOCAL, JSON.stringify(limpio));
    return;
  }
  const uid = await uidActual();
  if (!uid) throw new Error("Inicia sesión para editar tu perfil");
  const { error } = await c.from("perfiles").upsert({ id: uid, ...limpio });
  if (error) throw error;
}

export async function uidActual(): Promise<string | null> {
  const c = sb();
  if (!c) return null;
  const { data } = await c.auth.getUser();
  return data.user?.id ?? null;
}

export function puedeEditar(doc: Escrito, uid: string | null): boolean {
  if (!uid || !doc.user_id) return false;
  return doc.user_id === uid;
}

export async function esAutor(doc: Escrito): Promise<boolean> {
  if (!usaNube()) return true;
  return puedeEditar(doc, await uidActual());
}

export async function guardar(e: Escrito): Promise<void> {
  e.actualizado = new Date().toISOString();
  e.tipo_id = e.tipo_id || TIPO_ESCRITO_ID;
  e.sinopsis = e.sinopsis ?? "";
  e.meta_palabras = e.meta_palabras ?? 0;
  e.palabras = palabras(e.contenido);
  localStorage.setItem("escritos.autor", e.autor);
  const { tipo: _tipo, ...limpio } = e as Escrito & { tipo?: TipoObra };
  const c = sb();
  if (c) {
    const { data: u } = await c.auth.getUser();
    if (!u.user) throw new Error("Inicia sesión para guardar en la nube");
    if (limpio.user_id && !puedeEditar(limpio, u.user.id))
      throw new Error("Solo el autor de la obra puede editarla");
    if (!limpio.autor) limpio.autor = (await miPerfil())?.nombre ?? "";
    const { error } = await c.from("escritos").upsert({ ...limpio, user_id: u.user.id });
    if (error) throw error;
    return;
  }
  const l = leerLocal().filter((x) => x.id !== limpio.id);
  guardarLocal([limpio, ...l]);
}

export async function eliminar(id: string): Promise<void> {
  const c = sb();
  if (c) {
    const { error } = await c.from("escritos").delete().eq("id", id);
    if (error) throw error;
    return;
  }
  guardarLocal(leerLocal().filter((x) => x.id !== id));
}

export function palabras(html: string) {
  const t = html.replace(/<[^>]+>/g, " ").trim();
  return t ? t.split(/\s+/).length : 0;
}
export const minutos = (n: number) => Math.max(1, Math.round(n / 220));
export const extracto = (html: string, n = 180) => {
  const t = html
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t.length > n ? t.slice(0, n) + "…" : t;
};

export const FUENTES = [
  { id: "newsreader", nombre: "Newsreader", css: "'Newsreader', Georgia, serif" },
  { id: "garamond", nombre: "EB Garamond", css: "'EB Garamond', Garamond, serif" },
  { id: "lora", nombre: "Lora", css: "'Lora', Georgia, serif" },
  { id: "literata", nombre: "Literata", css: "'Literata', Georgia, serif" },
  { id: "playfair", nombre: "Playfair", css: "'Playfair Display', serif" },
  { id: "figtree", nombre: "Figtree", css: "'Figtree', system-ui, sans-serif" },
  { id: "mono", nombre: "Plex Mono", css: "'IBM Plex Mono', monospace" },
];
export const fuenteCss = (id: string) => (FUENTES.find((f) => f.id === id) ?? FUENTES[0]!).css;

export async function miPerfil(): Promise<Perfil | null> {
  const c = sb();
  if (!c) return leerPerfilLocal();
  const { data: u } = await c.auth.getUser();
  if (!u.user) return null;
  return (await perfil(u.user.id)) ?? { id: u.user.id, ...PERFIL_VACIO };
}
