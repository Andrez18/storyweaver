export type Seccion = {
  id: string;
  titulo: string;
  nivel: number;
};

const ENCABEZADO = /<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi;

/** Texto legible de un fragmento HTML (sin etiquetas ni entidades comunes). */
function textoPlano(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** Encabezados del contenido, en el orden en que aparecen. */
export function secciones(html: string): Seccion[] {
  const lista: Seccion[] = [];
  for (const m of html.matchAll(ENCABEZADO)) {
    const nivel = Number(m[1]);
    const titulo = textoPlano(m[2] ?? "");
    const id = `capitulo-${lista.length + 1}`;
    lista.push({ id, titulo: titulo || `Sección ${lista.length + 1}`, nivel });
  }
  return lista;
}

/** Añade un ancla estable a cada encabezado para el índice de lectura. */
export function conAnclas(html: string): { html: string; secciones: Seccion[] } {
  const lista: Seccion[] = [];
  const conIds = html.replace(ENCABEZADO, (original, nivel: string, interior: string) => {
    const titulo = textoPlano(interior);
    const id = `capitulo-${lista.length + 1}`;
    lista.push({ id, titulo: titulo || `Sección ${lista.length + 1}`, nivel: Number(nivel) });
    const atributos = (original.match(/^<h[1-3]([^>]*)>/i)?.[1] ?? "").replace(
      /\sid=("[^"]*"|'[^']*')/gi,
      "",
    );
    return `<h${nivel}${atributos} id="${id}">${interior}</h${nivel}>`;
  });
  return { html: conIds, secciones: lista };
}
