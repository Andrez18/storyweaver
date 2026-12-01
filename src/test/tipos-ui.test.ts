import { describe, expect, it } from "vitest";

import { descripcionTipo } from "@/lib/tipos-ui";
import {
  TIPO_SISTEMA_ESCRITO,
  TIPO_SISTEMA_NOVELA,
  TIPO_SISTEMA_POEMA,
  type TipoObra,
} from "@/lib/store";

const poemaPropio: TipoObra = {
  id: "tipo-poema-propio",
  user_id: "user-1",
  codigo: null,
  nombre: "Haiku",
  estructura: "unico",
  modo: "verso",
  unidad: "Sección",
  icono: "Feather",
  fuente: "lora",
  meta_palabras: 0,
  orden: 3,
  archivado: false,
};

const poemario: TipoObra = {
  ...poemaPropio,
  id: "tipo-poemario",
  nombre: "Poemario",
  estructura: "capitulos",
  unidad: "Sección",
};

describe("descripción de tipos", () => {
  it("resume la estructura y el modo de los tipos del sistema", () => {
    expect(descripcionTipo(TIPO_SISTEMA_ESCRITO)).toBe("Documento único · prosa");
    expect(descripcionTipo(TIPO_SISTEMA_NOVELA)).toBe("Capítulos · prosa");
    expect(descripcionTipo(TIPO_SISTEMA_POEMA)).toBe("Documento único · verso");
  });

  it("nombra la unidad cuando los capítulos no se llaman «capítulo»", () => {
    expect(descripcionTipo(poemario)).toBe("Capítulos (sección) · verso");
  });

  it("describe un poema de usuario como verso", () => {
    expect(descripcionTipo(poemaPropio)).toBe("Documento único · verso");
  });
});
