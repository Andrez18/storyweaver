import { sb } from "./store";

const ALFABETO = "23456789abcdefghjkmnpqrstuvwxyz";
const LARGO_CODIGO = 7;
const ALMACEN_LOCAL = "escritos.enlaces-cortos.v1";

const BASE62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const LARGO_UUID_BASE62 = 22;

type EnlaceLocal = { codigo: string; obra_id: string; creado: string };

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
export function codigoDeUuid(uuid: string): string {
  const hex = uuid.replace(/-/g, "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) return "";
  let numero = BigInt(`0x${hex}`);
  let salida = "";
  do {
    salida = BASE62[Number(numero % 62n)]! + salida;
    numero /= 62n;
  } while (numero > 0n);
  return `d${salida.padStart(LARGO_UUID_BASE62, "0")}`;
}

export function uuidDeCodigo(codigo: string): string | null {
  if (!codigo.startsWith("d") || codigo.length !== LARGO_UUID_BASE62 + 1) return null;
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
      if (typeof codigo !== "string" || typeof obra_id !== "string") return [];
      return [
        {
          codigo,
          obra_id,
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

function acortarLocal(obraId: string): string {
  const lista = leerLocal();
  const existente = lista.find((e) => e.obra_id === obraId);
  if (existente) return existente.codigo;
  const codigo = codigoLibre(new Set(lista.map((e) => e.codigo)));
  guardarLocal([{ codigo, obra_id: obraId, creado: new Date().toISOString() }, ...lista]);
  return codigo;
}

/**
 * Devuelve el código corto de una obra. Reutiliza el que ya exista, así que
 * compartir varias veces no crea enlaces duplicados.
 */
export async function acortarObra(obraId: string): Promise<string> {
  const id = obraId.trim();
  if (!id) throw new Error("Falta la obra para acortar");

  const c = sb();
  if (!c) return acortarLocal(id);

  try {
    const { data, error } = await c
      .from("enlaces_cortos")
      .select("codigo")
      .eq("obra_id", id)
      .maybeSingle();
    if (error) throw error;
    const existente = data as { codigo?: string } | null;
    if (existente?.codigo) return existente.codigo;

    for (let intento = 0; intento < 5; intento++) {
      const codigo = generarCodigoCorto();
      const { error: errorCrear } = await c.from("enlaces_cortos").insert({ codigo, obra_id: id });
      if (!errorCrear) return codigo;

      const codigoError = (errorCrear as { code?: string }).code;
      if (codigoError !== "23505") throw errorCrear;

      // Otra persona pudo crear el enlace de esta misma obra al mismo tiempo.
      const { data: otra } = await c
        .from("enlaces_cortos")
        .select("codigo")
        .eq("obra_id", id)
        .maybeSingle();
      const fila = otra as { codigo?: string } | null;
      if (fila?.codigo) return fila.codigo;
    }
    throw new Error("No se pudo crear un enlace corto. Inténtalo otra vez.");
  } catch (error) {
    const abreviado = codigoDeUuid(id);
    if (abreviado) return abreviado;
    throw error;
  }
}

/** Encuentra la obra de un enlace corto. En local se apoya en localStorage. */
export async function resolverEnlaceCorto(codigo: string): Promise<string | null> {
  const limpio = codigo.trim();
  if (!limpio || limpio.length > 40) return null;

  const directo = uuidDeCodigo(limpio);
  if (directo) return directo;

  const c = sb();
  if (!c) return leerLocal().find((e) => e.codigo === limpio)?.obra_id ?? null;

  if (!/^[a-z0-9]{4,16}$/i.test(limpio)) return null;
  const { data, error } = await c
    .from("enlaces_cortos")
    .select("obra_id")
    .eq("codigo", limpio)
    .maybeSingle();
  if (error) return null;
  const fila = data as { obra_id?: string } | null;
  return fila?.obra_id ?? null;
}
