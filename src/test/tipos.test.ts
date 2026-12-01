import { describe, expect, it } from "vitest";

import {
  adjuntarTipo,
  esTipoSistema,
  listarTipos,
  normalizarEscrito,
  normalizarTipo,
  resolverTipo,
  TIPO_ESCRITO_ID,
  TIPO_NOVELA_ID,
  TIPO_POEMA_ID,
  TIPO_SISTEMA_ESCRITO,
  TIPO_SISTEMA_NOVELA,
  TIPO_SISTEMA_POEMA,
  type Escrito,
  type TipoObra,
} from "@/lib/store";

const cuento: TipoObra = {
  id: "tipo-cuento",
  user_id: "user-1",
  codigo: null,
  nombre: "Cuento",
  estructura: "unico",
  modo: "prosa",
  unidad: "Sección",
  icono: "BookOpen",
  fuente: "lora",
  meta_palabras: 1200,
  orden: 2,
  archivado: false,
};

const obra: Escrito = {
  id: "obra-1",
  tipo_id: cuento.id,
  titulo: "Un cuento",
  subtitulo: "",
  contenido: "<p>Había una vez…</p>",
  sinopsis: "",
  fuente: "lora",
  etiquetas: [],
  estado: "borrador",
  autor: "Autora",
  creado: "2026-01-01T00:00:00.000Z",
  actualizado: "2026-01-01T00:00:00.000Z",
  publicado_en: null,
  meta_palabras: 1200,
  palabras: 3,
};

describe("tipos de obra", () => {
  it("normaliza los valores que faltan de un tipo", () => {
    const t = normalizarTipo({});
    expect(t.nombre).toBe("Sin nombre");
    expect(t.estructura).toBe("unico");
    expect(t.modo).toBe("prosa");
    expect(t.unidad).toBe("Sección");
    expect(t.icono).toBe("FileText");
    expect(t.fuente).toBe("newsreader");
    expect(t.meta_palabras).toBe(0);
    expect(t.orden).toBe(0);
    expect(t.archivado).toBe(false);
    expect(t.codigo).toBeNull();
    expect(t.user_id).toBeNull();
  });

  it("redondea la meta y el orden, y descarta combinaciones desconocidas", () => {
    const t = normalizarTipo({
      nombre: "  Poema  ",
      estructura: "capitulos",
      modo: "verso",
      meta_palabras: 12.9,
      orden: 3.7,
      archivado: true,
    });
    expect(t.nombre).toBe("Poema");
    expect(t.estructura).toBe("capitulos");
    expect(t.modo).toBe("verso");
    expect(t.meta_palabras).toBe(12);
    expect(t.orden).toBe(3);
    expect(t.archivado).toBe(true);

    const invalido = normalizarTipo({
      estructura: "otra" as TipoObra["estructura"],
      modo: "otro" as TipoObra["modo"],
      meta_palabras: -4,
    });
    expect(invalido.estructura).toBe("unico");
    expect(invalido.modo).toBe("prosa");
    expect(invalido.meta_palabras).toBe(0);
  });

  it("distingue los tipos del sistema de los propios", () => {
    expect(esTipoSistema(TIPO_SISTEMA_ESCRITO)).toBe(true);
    expect(esTipoSistema(TIPO_SISTEMA_NOVELA)).toBe(true);
    expect(esTipoSistema(TIPO_SISTEMA_POEMA)).toBe(true);
    expect(esTipoSistema(cuento)).toBe(false);
  });

  it("incluye Novela como tipo de sistema con capítulos", () => {
    expect(TIPO_SISTEMA_NOVELA.id).toBe(TIPO_NOVELA_ID);
    expect(TIPO_SISTEMA_NOVELA.nombre).toBe("Novela");
    expect(TIPO_SISTEMA_NOVELA.estructura).toBe("capitulos");
    expect(TIPO_SISTEMA_NOVELA.modo).toBe("prosa");
    expect(TIPO_SISTEMA_NOVELA.unidad).toBe("Capítulo");
    expect(TIPO_SISTEMA_NOVELA.codigo).toBe("novela");
    expect(resolverTipo(TIPO_NOVELA_ID, [TIPO_SISTEMA_ESCRITO, TIPO_SISTEMA_NOVELA]).nombre).toBe(
      "Novela",
    );
  });

  it("incluye Poema como tipo de sistema en verso", () => {
    expect(TIPO_SISTEMA_POEMA.id).toBe(TIPO_POEMA_ID);
    expect(TIPO_SISTEMA_POEMA.nombre).toBe("Poema");
    expect(TIPO_SISTEMA_POEMA.estructura).toBe("unico");
    expect(TIPO_SISTEMA_POEMA.modo).toBe("verso");
    expect(TIPO_SISTEMA_POEMA.unidad).toBe("Sección");
    expect(TIPO_SISTEMA_POEMA.codigo).toBe("poema");
    expect(TIPO_SISTEMA_POEMA.icono).toBe("Feather");
    expect(TIPO_SISTEMA_POEMA.meta_palabras).toBe(0);
    expect(resolverTipo(TIPO_POEMA_ID, [TIPO_SISTEMA_ESCRITO, TIPO_SISTEMA_POEMA]).nombre).toBe(
      "Poema",
    );
  });

  it("lista Escrito, Novela y Poema cuando no hay base de datos", async () => {
    const tipos = await listarTipos();
    expect(tipos.map((t) => t.nombre)).toEqual(["Escrito", "Novela", "Poema"]);
  });

  it("resuelve el tipo de una obra y cae en Escrito si no existe", () => {
    expect(resolverTipo(cuento.id, [TIPO_SISTEMA_ESCRITO, cuento]).nombre).toBe("Cuento");
    expect(resolverTipo("desconocido", [cuento]).id).toBe(TIPO_ESCRITO_ID);
    expect(resolverTipo(undefined, [cuento]).id).toBe(TIPO_ESCRITO_ID);
  });

  it("migra obras antiguas al tipo Escrito sin tocar el resto", () => {
    const antigua = {
      ...obra,
      tipo_id: "",
      sinopsis: undefined,
      meta_palabras: undefined,
      palabras: undefined,
    } as unknown as Escrito;
    const normalizada = normalizarEscrito(antigua);
    expect(normalizada.tipo_id).toBe(TIPO_ESCRITO_ID);
    expect(normalizada.sinopsis).toBe("");
    expect(normalizada.meta_palabras).toBe(0);
    expect(normalizada.palabras).toBe(0);
    expect(normalizada.titulo).toBe(obra.titulo);

    const conTipo = adjuntarTipo(antigua, null);
    expect(conTipo.tipo.id).toBe(TIPO_ESCRITO_ID);
    expect(conTipo.tipo_id).toBe(TIPO_ESCRITO_ID);
  });

  it("adjunta el tipo elegido a la obra", () => {
    const conTipo = adjuntarTipo(obra, cuento);
    expect(conTipo.tipo.nombre).toBe("Cuento");
    expect(conTipo.tipo_id).toBe(cuento.id);
  });
});
