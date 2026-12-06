import { sb } from "./store";

const ALFABETO = "23456789abcdefghjkmnpqrstuvwxyz";
const LARGO_CODIGO = 7;
const ALMACEN_LOCAL = "escritos.enlaces-cortos.v1";

const BASE62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LARGO_UUID_BASE62 = 22;

export type DestinoCorto = { tipo: "obra" | "autor"; id: string };

const PREFIJO: Record<DestinoCorto["tipo"], string> = {
  obra: "d",
  autor: "a",
};

type EnlaceLocal = {
  codigo: string;
  obra_id?: string;
  autor_id?: string;
  creado: string;
};

/** Código aleatorio legible: sin caracteres que se confunden (0/o, 1/l/i). */
export function generarCodigoCorto(largo = LARGO_CODIGO): string {
  const bytes = new Uint8Array(largo);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < largo; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, (b) => ALFABETO[b % ALFABETO.length]!).join("");
}

/**
 * Respaldo sin base de datos: codifica el UUID en base62. No es tan corto como
 * un código aleatorio, pero permite compartir de inmediato incluso si la
 * migración de enlaces todavía no se ha ejecutado.
 */
export function codigoDeUuid(uuid: string, tipo: DestinoCorto["tipo"] = "obra"): string {
  const hex = uuid.replace(/-/g, "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) return "";
  let numero = BigInt(`0x${hex}`);
  let salida = "";
  do {
    salida = BASE62[Number(numero % 62n)]! + salida;
    numero /= 62n;
  } while (numero > 0n);
  return `${PREFIJO[tipo]}${salida.padStart(LARGO_UUID_BASE62, "0")}`;
}

export function uuidDeCodigo(codigo: string, tipo: DestinoCorto["tipo"] = "obra"): string | null {
  const prefijo = PREFIJO[tipo];
  if (!codigo.startsWith(prefijo) || codigo.length !== LARGO_UUID_BASE62 + 1) return null;
  let numero = 0n;
  for (const caracter of codigo.slice(1)) {
    const indice = BASE62.indexOf(caracter);
    if (indice < 0) return null;
    numero = numero * 62n + BigInt(indice);
  }
  if (numero >= 1n << 128n) return null;
  const hex = numero.toString(16).padStart(32, "0");
  if (hex.length !== 32) return null;
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function urlCorta(codigo: string, base: string): string {
  return `${base.replace(/\/+$/, "")}/s/${encodeURIComponent(codigo)}`;
}

function destinoDeFila(fila: unknown): DestinoCorto | null {
  if (!fila || typeof fila !== "object") return null;
  const datos = fila as Record<string, unknown>;
  const obra = datos["obra_id"];
  const autor = datos["autor_id"];
  if (typeof obra === "string" && obra) return { tipo: "obra", id: obra };
  if (typeof autor === "string" && autor) return { tipo: "autor", id: autor };
  return null;
}

function leerLocal(): EnlaceLocal[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(ALMACEN_LOCAL) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const fila = item as Record<string, unknown>;
      const codigo = fila["codigo"];
      const obra_id = fila["obra_id"];
      const autor_id = fila["autor_id"];
      if (typeof codigo !== "string") return [];
      if (typeof obra_id !== "string" && typeof autor_id !== "string") return [];
      return [
        {
          codigo,
          ...(typeof obra_id === "string" ? { obra_id } : {}),
          ...(typeof autor_id === "string" ? { autor_id } : {}),
          creado: typeof fila["creado"] === "string" ? fila["creado"] : "",
        },
      ];
    });
  } catch {
    return [];
  }
}

function guardarLocal(lista: EnlaceLocal[]) {
  if (typeof localStorage === "undefined") return;
  localStorage.setItem(ALMACEN_LOCAL, JSON.stringify(lista));
}

function codigoLibre(usados: Set<string>): string {
  for (let intento = 0; intento < 8; intento++) {
    const codigo = generarCodigoCorto();
    if (!usados.has(codigo)) return codigo;
  }
  throw new Error("No se pudo crear un enlace corto. Inténtalo otra vez.");
}

function campoDe(tipo: DestinoCorto["tipo"]): "obra_id" | "autor_id" {
  return tipo === "obra" ? "obra_id" : "autor_id";
}

function acortarLocal(tipo: DestinoCorto["tipo"], id: string): string {
  const campo = campoDe(tipo);
  const lista = leerLocal();
  const existente = lista.find((e) => e[campo] === id);
  if (existente) return existente.codigo;
  const codigo = codigoLibre(new Set(lista.map((e) => e.codigo)));
  guardarLocal([{ codigo, [campo]: id, creado: new Date().toISOString() }, ...lista]);
  return codigo;
}

async function acortarEnNube(tipo: DestinoCorto["tipo"], id: string): Promise<string> {
  const c = sb();
  if (!c) throw new Error("Sin conexión a la nube");
  const campo = campoDe(tipo);

  const { data, error } = await c
    .from("enlaces_cortos")
    .select("codigo")
    .eq(campo, id)
    .maybeSingle();
  if (error) throw error;
  const existente = data as { codigo?: string } | null;
  if (existente?.codigo) return existente.codigo;

  for (let intento = 0; intento < 5; intento++) {
    const codigo = generarCodigoCorto();
    const { error: errorCrear } = await c.from("enlaces_cortos").insert({ codigo, [campo]: id });
    if (!errorCrear) return codigo;

    const codigoError = (errorCrear as { code?: string }).code;
    if (codigoError !== "23505") throw errorCrear;

    // Otra persona pudo crear el enlace de este mismo destino al mismo tiempo.
    const { data: otra } = await c
      .from("enlaces_cortos")
      .select("codigo")
      .eq(campo, id)
      .maybeSingle();
    const fila = otra as { codigo?: string } | null;
    if (fila?.codigo) return fila.codigo;
  }
  throw new Error("No se pudo crear un enlace corto. Inténtalo otra vez.");
}

/**
 * Devuelve el código corto de una obra. Reutiliza el que ya exista, así que
 * compartir varias veces no crea enlaces duplicados.
 */
export async function acortarObra(obraId: string): Promise<string> {
  const id = obraId.trim();
  if (!id) throw new Error("Falta la obra para acortar");

  const c = sb();
  if (!c) return acortarLocal("obra", id);

  try {
    return await acortarEnNube("obra", id);
  } catch (error) {
    const abreviado = codigoDeUuid(id, "obra");
    if (abreviado) return abreviado;
    throw error;
  }
}

/**
 * Devuelve el código corto del perfil de un autor. Igual que con las obras,
 * reutiliza el código existente para no crear enlaces duplicados.
 */
export async function acortarAutor(autorId: string): Promise<string> {
  const id = autorId.trim();
  if (!id) throw new Error("Falta el autor para acortar");

  const c = sb();
  if (!c) return acortarLocal("autor", id);

  try {
    return await acortarEnNube("autor", id);
  } catch (error) {
    const abreviado = codigoDeUuid(id, "autor");
    if (abreviado) return abreviado;
    throw error;
  }
}

/** Encuentra el destino de un enlace corto: una obra o un perfil de autor. */
export async function resolverDestinoCorto(codigo: string): Promise<DestinoCorto | null> {
  const limpio = codigo.trim();
  if (!limpio || limpio.length > 40) return null;

  const obra = uuidDeCodigo(limpio, "obra");
  if (obra) return { tipo: "obra", id: obra };
  const autor = uuidDeCodigo(limpio, "autor");
  if (autor) return { tipo: "autor", id: autor };

  const c = sb();
  if (!c) {
    return destinoDeFila(leerLocal().find((e) => e.codigo === limpio));
  }

  if (!/^[a-z0-9]{4,16}$/i.test(limpio)) return null;
  const { data, error } = await c
    .from("enlaces_cortos")
    .select("*")
    .eq("codigo", limpio)
    .maybeSingle();
  if (error) return null;
  return destinoDeFila(data);
}

/** Encuentra la obra de un enlace corto. En local se apoya en localStorage. */
export async function resolverEnlaceCorto(codigo: string): Promise<string | null> {
  const destino = await resolverDestinoCorto(codigo);
  return destino?.tipo === "obra" ? destino.id : null;
}
