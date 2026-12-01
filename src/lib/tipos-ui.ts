import type { TipoObra } from "./store";

export const OPCIONES_ICONO = [
  { id: "FileText", nombre: "Documento" },
  { id: "BookOpen", nombre: "Libro" },
  { id: "Feather", nombre: "Pluma" },
  { id: "PenLine", nombre: "Lápiz" },
  { id: "ScrollText", nombre: "Pergamino" },
  { id: "NotebookPen", nombre: "Cuaderno" },
] as const;

/** Texto corto que resume cómo se escribe un tipo. */
export function descripcionTipo(t: TipoObra): string {
  const unidad = t.unidad.trim().toLowerCase();
  const estructura =
    t.estructura === "capitulos"
      ? unidad === "capítulo"
        ? "Capítulos"
        : `Capítulos (${unidad})`
      : "Documento único";
  const modo = t.modo === "verso" ? "verso" : "prosa";
  return `${estructura} · ${modo}`;
}
