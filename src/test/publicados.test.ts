import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { publicadosDe, type Escrito } from "@/lib/store";

function memoriaLocal(): Storage {
  const datos = new Map<string, string>();
  return {
    get length() {
      return datos.size;
    },
    clear: () => datos.clear(),
    getItem: (clave) => datos.get(clave) ?? null,
    key: (indice) => [...datos.keys()][indice] ?? null,
    removeItem: (clave) => {
      datos.delete(clave);
    },
    setItem: (clave, valor) => {
      datos.set(clave, String(valor));
    },
  };
}

const obra = (s: Partial<Escrito>): Escrito => ({
  id: "id",
  tipo_id: "00000000-0000-0000-0000-000000000001",
  titulo: "",
  subtitulo: "",
  contenido: "",
  sinopsis: "",
  fuente: "newsreader",
  etiquetas: [],
  estado: "publicado",
  autor: "Autora",
  creado: "2026-01-01T00:00:00.000Z",
  actualizado: "2026-01-01T00:00:00.000Z",
  publicado_en: "2026-01-01T00:00:00.000Z",
  meta_palabras: 0,
  palabras: 0,
  ...s,
});

describe("publicadosDe en modo local", () => {
  beforeEach(() => vi.stubGlobal("localStorage", memoriaLocal()));
  afterEach(() => vi.unstubAllGlobals());

  it("devuelve las obras publicadas y deja fuera los borradores", async () => {
    localStorage.setItem(
      "escritos.v1",
      JSON.stringify([
        obra({ id: "borrador", estado: "borrador", actualizado: "2026-02-01T00:00:00.000Z" }),
        obra({ id: "publicada", actualizado: "2026-01-01T00:00:00.000Z" }),
      ]),
    );

    const obras = await publicadosDe("local");

    expect(obras.map((o) => o.id)).toEqual(["publicada"]);
    expect(obras[0]?.tipo.nombre).toBe("Escrito");
  });
});
