/** Copia texto al portapapeles con respaldo para navegadores sin HTTPS. */
export async function copiarTexto(texto: string): Promise<boolean> {
  if (!texto) return false;

  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    // Algunos navegadores sin HTTPS no exponen el portapapeles moderno.
  }

  if (typeof document === "undefined") return false;
  const area = document.createElement("textarea");
  area.value = texto;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  const listo = document.execCommand("copy");
  area.remove();
  return listo;
}
