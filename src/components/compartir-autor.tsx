import { useEffect, useState } from "react";
import { AtSign, Link2, Mail, MessageCircle, Send, Share2, X } from "lucide-react";
import { toast } from "sonner";

import {
  compartirTexto,
  enlacesRedes,
  textoCompartirPerfil,
  textoCortoCompartirPerfil,
} from "@/lib/compartir";
import { acortarAutor, urlCorta } from "@/lib/enlaces";
import { copiarTexto } from "@/lib/portapapeles";

type Props = {
  autorId: string;
  nombre: string;
  onCerrar: () => void;
};

export function CompartirAutorModal({ autorId, nombre, onCerrar }: Props) {
  const [url, setUrl] = useState("");
  const [estadoEnlace, setEstadoEnlace] = useState<"acortando" | "corto" | "completo">("acortando");
  const [nativo, setNativo] = useState(false);

  useEffect(() => {
    let vivo = true;
    const base =
      (import.meta.env["VITE_SITE_URL"] as string | undefined)?.replace(/\/+$/, "") ||
      window.location.origin;
    const completo = `${base}/autor/${encodeURIComponent(autorId)}`;

    // Se deja vacío mientras se acorta para que nadie copie el enlace largo
    // si pulsa justo antes de que termine.
    setUrl("");
    setEstadoEnlace("acortando");
    setNativo(typeof navigator !== "undefined" && typeof navigator.share === "function");

    acortarAutor(autorId)
      .then((codigo) => {
        if (!vivo) return;
        setUrl(urlCorta(codigo, base));
        setEstadoEnlace("corto");
      })
      .catch(() => {
        if (!vivo) return;
        setUrl(completo);
        setEstadoEnlace("completo");
      });

    return () => {
      vivo = false;
    };
  }, [autorId]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [onCerrar]);

  const titulo = `${nombre.trim() || "Autor"} — Escritos`;
  const texto = textoCompartirPerfil(nombre, url);
  const corto = textoCortoCompartirPerfil(nombre);
  const enlaces = enlacesRedes(texto, corto, url, titulo);

  async function copiar(textoACopiar: string, mensaje: string) {
    if (!textoACopiar) return;
    if (await copiarTexto(textoACopiar)) toast.success(mensaje);
    else toast.error("No se pudo copiar. Selecciona el enlace y cópialo manualmente.");
  }

  async function compartir() {
    if (!url) return;
    if (!nativo) {
      await copiar(url, "Enlace copiado");
      return;
    }
    try {
      const resultado = await compartirTexto(titulo, texto);
      if (resultado === "sin-soporte") await copiar(url, "Enlace copiado");
    } catch {
      toast.error("No se pudo compartir el perfil");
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
      aria-label="Compartir perfil de autor"
      onClick={onCerrar}
      className="fixed inset-0 z-50 flex flex-col items-center overflow-y-auto bg-foreground/60 p-4 font-sans"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="my-auto w-full max-w-[26rem] rounded-3xl bg-card p-4 text-card-foreground shadow-float"
      >
        <div className="mb-3 flex items-center justify-between px-1">
          <div>
            <h2 className="font-serif text-lg font-semibold">Compartir perfil</h2>
            <p className="text-xs text-muted-foreground">
              Un enlace corto para que conozcan a este autor.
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

        <div className="rounded-2xl border border-border/70 bg-paper p-5 text-center text-ink">
          <p className="text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
            Autor
          </p>
          <p className="mt-3 font-serif text-2xl font-semibold">{nombre.trim() || "Autor"}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Perfil público con sus obras en Escritos.
          </p>
        </div>

        <div className="mt-3 flex items-center gap-1 rounded-full border border-border bg-secondary/70 py-1 pr-1 pl-3">
          <Link2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <input
            readOnly
            value={url}
            aria-label="Enlace para compartir el perfil"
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
          {nativo ? "Compartir perfil" : "Copiar enlace"}
        </button>

        <button
          type="button"
          onClick={() => void copiar(texto, "Texto copiado")}
          disabled={!url}
          className="mt-2 w-full text-center text-[11px] text-muted-foreground underline underline-offset-2 transition hover:text-foreground disabled:opacity-50"
        >
          Copiar texto con nombre y enlace
        </button>

        <div className="mt-4">
          <p className="mb-2 text-[11px] font-medium tracking-[0.14em] text-muted-foreground uppercase">
            O comparte en
          </p>
          <div className="grid grid-cols-2 gap-2">
            {redes.map(({ nombre: red, icono: Icono, href }) => (
              <a
                key={red}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-disabled={!url}
                className={`flex items-center justify-center gap-2 rounded-full bg-secondary px-3 py-2.5 text-sm font-medium transition hover:bg-secondary/70 ${
                  url ? "" : "pointer-events-none opacity-50"
                }`}
              >
                <Icono className="h-4 w-4" aria-hidden />
                {red}
              </a>
            ))}
          </div>
        </div>

        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          {nativo
            ? "El botón abre el menú de tu dispositivo con el texto y el enlace listos."
            : "Al copiar el enlace puedes pegarlo en Instagram, WhatsApp o donde prefieras."}
        </p>
      </div>
    </div>
  );
}
