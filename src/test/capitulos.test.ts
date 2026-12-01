import { describe, expect, it } from "vitest";

import { conAnclas, secciones } from "@/lib/capitulos";

const contenido =
  "<p>Introducción</p><h1>Capítulo 1</h1><p>Texto</p><h2>Una escena</h2><h1>Capítulo 2</h1>";

describe("capítulos dentro del contenido", () => {
  it("detecta los encabezados en orden y con su nivel", () => {
    expect(secciones(contenido).map((s) => [s.nivel, s.titulo])).toEqual([
      [1, "Capítulo 1"],
      [2, "Una escena"],
      [1, "Capítulo 2"],
    ]);
  });

  it("añade anclas únicas a cada encabezado sin tocar el resto", () => {
    const r = conAnclas(contenido);
    expect(r.html).toContain('<h1 id="capitulo-1">Capítulo 1</h1>');
    expect(r.html).toContain('<h2 id="capitulo-2">Una escena</h2>');
    expect(r.html).toContain('<h1 id="capitulo-3">Capítulo 2</h1>');
    expect(r.html).toContain("<p>Introducción</p>");
    expect(r.secciones.map((s) => s.id)).toEqual(["capitulo-1", "capitulo-2", "capitulo-3"]);
  });

  it("limpia etiquetas y entidades del título", () => {
    expect(secciones("<h1>Uno &amp; <em>dos</em></h1>")[0]?.titulo).toBe("Uno & dos");
  });

  it("no duplica el id si el encabezado ya lo traía", () => {
    expect(conAnclas('<h1 id="viejo">Capítulo</h1>').html).toBe(
      '<h1 id="capitulo-1">Capítulo</h1>',
    );
  });
});
