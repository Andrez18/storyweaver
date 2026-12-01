import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  alternarFavorito,
  alternarMeGusta,
  alternarSuscripcion,
  autorDeObra,
  estadoAutor,
  estadoSocial,
  obrasFavoritas,
  obrasSiguiendo,
  type Escrito,
} from "@/lib/store";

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

const obra = (s: Partial<Escrito> = {}): Escrito => ({
  id: "obra",
  tipo_id: "00000000-0000-0000-0000-000000000001",
  titulo: "Una obra",
  subtitulo: "",
  contenido: "<p>Texto</p>",
  sinopsis: "",
  fuente: "newsreader",
  etiquetas: [],
  estado: "publicado",
  autor: "Autora",
  creado: "2026-01-01T00:00:00.000Z",
  actualizado: "2026-01-01T00:00:00.000Z",
  publicado_en: "2026-01-01T00:00:00.000Z",
  meta_palabras: 0,
  palabras: 1,
  ...s,
});

const guardarObras = (obras: Escrito[]) =>
  localStorage.setItem("escritos.v1", JSON.stringify(obras));

describe("me gustas y favoritos en modo local", () => {
  beforeEach(() => vi.stubGlobal("localStorage", memoriaLocal()));
  afterEach(() => vi.unstubAllGlobals());

  it("empieza sin me gustas ni favoritos", async () => {
    guardarObras([obra({ id: "a" }), obra({ id: "b" })]);

    const estados = await estadoSocial(["a", "b"]);

    expect(estados["a"]).toEqual({ meGusta: false, favorito: false, likes: 0 });
    expect(estados["b"]).toEqual({ meGusta: false, favorito: false, likes: 0 });
  });

  it("alterna el me gusta y su total", async () => {
    guardarObras([obra({ id: "a" }), obra({ id: "b" })]);

    await expect(alternarMeGusta("a")).resolves.toBe(true);
    let estados = await estadoSocial(["a", "b"]);
    expect(estados["a"]).toEqual({ meGusta: true, favorito: false, likes: 1 });
    expect(estados["b"]?.likes).toBe(0);

    await expect(alternarMeGusta("a")).resolves.toBe(false);
    estados = await estadoSocial(["a"]);
    expect(estados["a"]).toEqual({ meGusta: false, favorito: false, likes: 0 });
  });

  it("guarda favoritos en orden y los quita al repetir", async () => {
    guardarObras([obra({ id: "a" }), obra({ id: "b" })]);

    await alternarFavorito("b");
    await alternarFavorito("a");

    expect((await obrasFavoritas()).map((o) => o.id)).toEqual(["a", "b"]);
    expect((await estadoSocial(["a", "b"]))["a"]?.favorito).toBe(true);

    await alternarFavorito("b");
    expect((await obrasFavoritas()).map((o) => o.id)).toEqual(["a"]);
  });

  it("no muestra en favoritos obras borrador ni eliminadas", async () => {
    guardarObras([obra({ id: "publicada" }), obra({ id: "borrador", estado: "borrador" })]);

    await alternarFavorito("borrador");
    await alternarFavorito("publicada");

    expect((await obrasFavoritas()).map((o) => o.id)).toEqual(["publicada"]);
  });
});

describe("escritores seguidos en modo local", () => {
  beforeEach(() => vi.stubGlobal("localStorage", memoriaLocal()));
  afterEach(() => vi.unstubAllGlobals());

  it("alterna la suscripción y cuenta seguidores", async () => {
    expect(await estadoAutor("autor-a")).toEqual({ siguiendo: false, seguidores: 0 });

    await expect(alternarSuscripcion("autor-a")).resolves.toBe(true);
    expect(await estadoAutor("autor-a")).toEqual({ siguiendo: true, seguidores: 1 });

    await expect(alternarSuscripcion("autor-a")).resolves.toBe(false);
    expect(await estadoAutor("autor-a")).toEqual({ siguiendo: false, seguidores: 0 });
  });

  it("reúne solo las obras publicadas de los autores seguidos", async () => {
    guardarObras([
      obra({
        id: "de-a",
        user_id: "autor-a",
        actualizado: "2026-02-01T00:00:00.000Z",
      }),
      obra({
        id: "de-b",
        user_id: "autor-b",
        actualizado: "2026-01-15T00:00:00.000Z",
      }),
      obra({
        id: "borrador-a",
        user_id: "autor-a",
        estado: "borrador",
        actualizado: "2026-03-01T00:00:00.000Z",
      }),
    ]);

    await alternarSuscripcion("autor-a");

    expect((await obrasSiguiendo()).map((o) => o.id)).toEqual(["de-a"]);
  });

  it("usa la identidad local para obras sin user_id", async () => {
    guardarObras([obra({ id: "local-1" }), obra({ id: "local-2", estado: "borrador" })]);

    await alternarSuscripcion("local");

    expect((await obrasSiguiendo()).map((o) => o.id)).toEqual(["local-1"]);
  });
});

describe("autorDeObra", () => {
  it("prefiere el user_id y cae en local cuando falta", () => {
    expect(autorDeObra(obra({ user_id: "autor-1" }))).toBe("autor-1");
    expect(autorDeObra(obra())).toBe("local");
    expect(autorDeObra(obra({ user_id: "   " }))).toBe("local");
  });
});
