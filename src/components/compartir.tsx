import { useEffect, useRef, useState } from "react";
import { AtSign, Download, Link2, Mail, MessageCircle, Send, Share2, X } from "lucide-react";
import { toast } from "sonner";

import {
  compartirEnlace,
  compartirImagen,
  descargarImagen,
  enlacesCompartir,
  generarImagenCompartir,
  nombreArchivo,
  textoCompartir,
} from "@/lib/compartir";
import { acortarObra, urlCorta } from "@/lib/enlaces";
import { extracto, fuenteCss, minutos, palabras, type Obra } from "@/lib/store";

const FORMATO = "vertical" as const;

type Props = { doc: Obra; onCerrar: () => void };

function copiarRespaldo(texto: string): boolean {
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

export function CompartirModal({ doc, onCerrar }: Props) {
  const [url, setUrl] = useState("");
  const [estadoEnlace, setEstadoEnlace] = useState<"acortando" | "corto" | "completo">("acortando");
  const [nativo, setNativo] = useState(false);
  const [generando, setGenerando] = useState(false);
  const blobRef = useRef<Blob | null>(null);

  useEffect(() => {
    let vivo = true;
    const original = window.location.href;
    const base =
      (import.meta.env["VITE_SITE_URL"] as string | undefined)?.replace(/\/+$/, "") ||
      window.location.origin;

    setUrl(original);
    setEstadoEnlace("acortando");
    setNativo(typeof navigator !== "undefined" && typeof navigator.share === "function");

    acortarObra(doc.id)
      .then((codigo) => {
        if (!vivo) return;
        setUrl(urlCorta(codigo, base));
        setEstadoEnlace("corto");
      })
      .catch(() => {
        if (vivo) setEstadoEnlace("completo");
      });

    return () => {
      vivo = false;
    };
  }, [doc.id]);

  useEffect(() => {
    blobRef.current = null;
  }, [doc]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [onCerrar]);

  const titulo = doc.titulo.trim() || "Sin título";
  const autor = doc.autor.trim() || "Anónimo";
  const resumen = extracto(doc.contenido, 170);
  const total = doc.palabras || palabras(doc.contenido);
  const publicado = doc.estado === "publicado";
  const enlaces = enlacesCompartir(doc, url);
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    host = "";
  }

  async function copiar(texto: string, mensaje: string) {
    if (!texto) return;
    try {
      await navigator.clipboard.writeText(texto);
      toast.success(mensaje);
      return;
    } catch {
      // Algunos navegadores sin HTTPS no exponen el portapapeles moderno.
    }
    if (copiarRespaldo(texto)) toast.success(mensaje);
    else toast.error("No se pudo copiar. Selecciona el enlace y cópialo manualmente.");
  }

  async function compartir() {
    if (!url) return;
    if (!nativo) {
      await copiar(url, "Enlace copiado");
      return;
    }
    try {
      const resultado = await compartirEnlace(doc, url);
      if (resultado === "sin-soporte") await copiar(url, "Enlace copiado");
    } catch {
      toast.error("No se pudo compartir el enlace");
    }
  }

  async function obtenerImagen(): Promise<Blob | null> {
    if (blobRef.current) return blobRef.current;
    setGenerando(true);
    try {
      const blob = await generarImagenCompartir(doc, FORMATO);
      blobRef.current = blob;
      return blob;
    } catch {
      toast.error("No se pudo generar la imagen");
      return null;
    } finally {
      setGenerando(false);
    }
  }

  async function descargar() {
    const blob = await obtenerImagen();
    if (!blob) return;
    descargarImagen(blob, nombreArchivo(doc, FORMATO));
    toast.success("Imagen descargada");
  }

  async function compartirComoImagen() {
    const blob = await obtenerImagen();
    if (!blob) return;
    try {
      const resultado = await compartirImagen(blob, doc, url);
      if (resultado === "sin-soporte") {
        descargarImagen(blob, nombreArchivo(doc, FORMATO));
        toast.success("Imagen descargada", {
          description: "Tu navegador no puede compartir archivos directamente.",
        });
      }
    } catch {
      toast.error("No se pudo compartir la imagen");
    }
  }

  const redes = [
    { nombre: "WhatsApp", icono: MessageCircle, href: enlaces.whatsapp },
    { nombre: "Telegram", icono: Send, href: enlaces.telegram },
    { nombre: "X", icono: AtSign, href: enlaces.x },
    { nombre: "Correo", icono: Mail, href: enlaces.email },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Compartir obra"
      onClick={onCerrar}
      className="fixed inset-0 z-50 flex flex-col items-center overflow-y-auto bg-foreground/60 p-4 font-sans"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="my-auto w-full max-w-[26rem] rounded-3xl bg-card p-4 text-card-foreground shadow-float"
      >
        <div className="mb-3 flex items-center justify-between px-1">
          <div>
            <h2 className="font-serif text-lg font-semibold">Compartir</h2>
            <p className="text-xs text-muted-foreground">
              Con el enlace basta, sin descargar nada.
            </p>
          </div>
          <button
            onClick={onCerrar}
            aria-label="Cerrar"
            className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl border border-border/70 bg-paper p-5 text-ink">
          <div className="flex items-center justify-between gap-3 text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
            <span>{doc.tipo.nombre}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[9px] ${
                publicado ? "bg-highlight text-ink" : "bg-secondary text-muted-foreground"
              }`}
            >
              {publicado ? "Publicado" : "Borrador"}
            </span>
          </div>

          <p
            className="mt-4 text-center font-serif text-xl leading-tight font-semibold"
            style={{ fontFamily: fuenteCss(doc.fuente) }}
          >
            {titulo}
          </p>

          {doc.subtitulo.trim() && (
            <p className="mt-1 text-center font-serif text-sm text-muted-foreground italic">
              {doc.subtitulo.trim()}
            </p>
          )}

          <div className="my-3 text-center font-serif text-sm text-muted-foreground">⁂</div>

          {resumen && (
            <p className="line-clamp-5 text-center font-serif text-sm leading-relaxed text-ink/85">
              {resumen}
            </p>
          )}

          <div className="mt-4 border-t border-border/70 pt-3 text-center">
            <p className="text-sm font-semibold">{autor}</p>
            <p className="text-[11px] text-muted-foreground">
              {minutos(total)} min de lectura{host ? ` · ${host}` : ""}
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-1 rounded-full border border-border bg-secondary/70 py-1 pr-1 pl-3">
          <Link2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <input
            readOnly
            value={url}
            aria-label="Enlace para compartir"
            onFocus={(e) => e.currentTarget.select()}
            className="min-w-0 flex-1 bg-transparent text-xs text-muted-foreground outline-none"
          />
          <button
            type="button"
            onClick={() => void copiar(url, "Enlace copiado")}
            disabled={!url}
            className="shrink-0 rounded-full bg-card px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-card/80 disabled:opacity-50"
          >
            Copiar
          </button>
        </div>

        <p className="mt-1.5 px-2 text-[11px] text-muted-foreground" aria-live="polite">
          {estadoEnlace === "acortando"
            ? "Acortando enlace…"
            : estadoEnlace === "corto"
              ? "Enlace abreviado listo para compartir."
              : "No se pudo acortar; se usará el enlace completo."}
        </p>

        <button
          type="button"
          onClick={() => void compartir()}
          disabled={!url}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
        >
          <Share2 className="h-4 w-4" aria-hidden />
          {nativo ? "Compartir enlace" : "Copiar enlace"}
        </button>

        <button
          type="button"
          onClick={() => void copiar(textoCompartir(doc, url), "Texto copiado")}
          disabled={!url}
          className="mt-2 w-full text-center text-[11px] text-muted-foreground underline underline-offset-2 transition hover:text-foreground disabled:opacity-50"
        >
          Copiar texto con título y enlace
        </button>

        <div className="mt-4">
          <p className="mb-2 text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
            O comparte en
          </p>
          <div className="grid grid-cols-2 gap-2">
            {redes.map(({ nombre, icono: Icono, href }) => (
              <a
                key={nombre}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 rounded-full bg-secondary px-3 py-2.5 text-sm font-medium transition hover:bg-secondary/70"
              >
                <Icono className="h-4 w-4" aria-hidden />
                {nombre}
              </a>
            ))}
          </div>
        </div>

        <details className="group mt-4 rounded-2xl border border-border/70 px-3 py-2">
          <summary className="cursor-pointer list-none text-xs font-medium text-muted-foreground select-none">
            Prefiero una imagen (opcional)
          </summary>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            El enlace de arriba ya se comparte sin descargar nada. La imagen es solo un extra para
            redes que prefieren tarjetas.
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void compartirComoImagen()}
              disabled={generando || !url}
              className="flex items-center justify-center gap-2 rounded-full bg-secondary px-3 py-2.5 text-sm font-medium transition hover:bg-secondary/70 disabled:opacity-50"
            >
              <Share2 className="h-4 w-4" aria-hidden />
              {generando ? "Generando…" : "Compartir imagen"}
            </button>
            <button
              type="button"
              onClick={() => void descargar()}
              disabled={generando || !url}
              className="flex items-center justify-center gap-2 rounded-full bg-secondary px-3 py-2.5 text-sm font-medium transition hover:bg-secondary/70 disabled:opacity-50"
            >
              <Download className="h-4 w-4" aria-hidden />
              {generando ? "Generando…" : "Descargar"}
            </button>
          </div>
        </details>

        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          {nativo
            ? "El botón abre el menú de tu dispositivo con el texto y el enlace listos."
            : "Al copiar el enlace puedes pegarlo en Instagram, WhatsApp o donde prefieras."}
        </p>
      </div>
    </div>
  );
}
