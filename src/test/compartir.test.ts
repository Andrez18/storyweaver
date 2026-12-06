import { describe, expect, it } from "vitest";

import {
  compartirEnlace,
  enlacesCompartir,
  enlacesRedes,
  FORMATOS,
  nombreArchivo,
  slug,
  textoCompartir,
  textoCompartirPerfil,
  textoCortoCompartirPerfil,
} from "@/lib/compartir";
import type { Escrito } from "@/lib/store";

const doc: Escrito = {
  id: "abc-123",
  tipo_id: "00000000-0000-0000-0000-000000000001",
  titulo: "La calma después de nosotros",
  subtitulo: "",
  contenido: "<p>El amor real no siempre llega cuando estamos listos.</p>",
  sinopsis: "",
  fuente: "newsreader",
  etiquetas: [],
  estado: "publicado",
  autor: "Andrés Gómez",
  creado: "2026-01-01T00:00:00.000Z",
  actualizado: "2026-01-01T00:00:00.000Z",
  publicado_en: "2026-01-01T00:00:00.000Z",
  meta_palabras: 0,
  palabras: 9,
};

describe("compartir", () => {
  it("convierte el título en un slug apto para nombre de archivo", () => {
    expect(slug(doc.titulo)).toBe("la-calma-despues-de-nosotros");
    expect(slug("  ¡Hola,   Mundo!  ")).toBe("hola-mundo");
    expect(slug("")).toBe("");
  });

  it("genera un nombre de archivo por formato", () => {
    expect(nombreArchivo(doc, "vertical")).toBe("la-calma-despues-de-nosotros-vertical.png");
    expect(nombreArchivo({ ...doc, titulo: "" }, "cuadrado")).toBe("escrito-cuadrado.png");
  });

  it("arma el texto de compartir con título, autor y enlace", () => {
    expect(textoCompartir(doc, "https://ejemplo.com/obra/abc-123")).toBe(
      "“La calma después de nosotros” — Andrés Gómez\nhttps://ejemplo.com/obra/abc-123",
    );
    expect(textoCompartir({ ...doc, autor: "" }, "https://x.test")).toBe(
      "“La calma después de nosotros”\nhttps://x.test",
    );
  });

  it("ofrece formatos verticales y cuadrados de 1080 px", () => {
    expect(FORMATOS.vertical).toEqual({ ancho: 1080, alto: 1350, nombre: "4:5" });
    expect(FORMATOS.cuadrado).toEqual({ ancho: 1080, alto: 1080, nombre: "1:1" });
  });

  it("arma enlaces de redes con el texto y la URL sin imagen", () => {
    const url = "https://ejemplo.com/obra/abc-123";
    const enlaces = enlacesCompartir(doc, url);
    const texto = textoCompartir(doc, url);
    const corto = "“La calma después de nosotros” — Andrés Gómez";

    expect(enlaces.whatsapp).toBe(`https://wa.me/?text=${encodeURIComponent(texto)}`);
    expect(enlaces.telegram).toBe(
      `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(corto)}`,
    );
    expect(enlaces.x).toBe(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(corto)}&url=${encodeURIComponent(url)}`,
    );
    expect(enlaces.email).toBe(
      `mailto:?subject=${encodeURIComponent(doc.titulo)}&body=${encodeURIComponent(texto)}`,
    );
  });

  it("prepara el texto y los enlaces para compartir un perfil de autor", () => {
    const url = "https://ejemplo.com/s/autor123";
    const texto = textoCompartirPerfil("Andrés Gómez", url);
    const corto = textoCortoCompartirPerfil("Andrés Gómez");
    const enlaces = enlacesRedes(texto, corto, url, "Andrés Gómez — Escritos");

    expect(texto).toBe("Andrés Gómez en Escritos\nhttps://ejemplo.com/s/autor123");
    expect(corto).toBe("Andrés Gómez en Escritos");
    expect(enlaces.whatsapp).toBe(`https://wa.me/?text=${encodeURIComponent(texto)}`);
    expect(enlaces.x).toBe(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(corto)}&url=${encodeURIComponent(url)}`,
    );
    expect(enlaces.email).toBe(
      `mailto:?subject=${encodeURIComponent("Andrés Gómez — Escritos")}&body=${encodeURIComponent(texto)}`,
    );
  });

  it("comparte solo texto y enlace con el menú nativo", async () => {
    const original = navigator.share;
    const llamadas: ShareData[] = [];
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async (datos: ShareData) => {
        llamadas.push(datos);
      },
    });

    try {
      const url = "https://ejemplo.com/obra/abc-123";
      await expect(compartirEnlace(doc, url)).resolves.toBe("compartido");
      expect(llamadas).toEqual([{ title: doc.titulo, text: textoCompartir(doc, url) }]);
    } finally {
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: original,
      });
    }
  });
});
