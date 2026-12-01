import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Bookmark, Heart, UserCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";

import {
  alternarFavorito,
  alternarMeGusta,
  alternarSuscripcion,
  type EstadoAutor,
  type EstadoSocial,
} from "@/lib/store";

function tratarError(e: unknown, entrar: () => void) {
  const mensaje = e instanceof Error ? e.message : "No se pudo guardar el cambio";
  toast.error(mensaje);
  if (/inicia sesión/i.test(mensaje)) entrar();
}

type PropsObra = {
  obraId: string;
  estado: EstadoSocial;
  onCambio: (estado: EstadoSocial) => void;
  compacto?: boolean;
};

/** Me gusta y guardar en favoritos. El estado lo controla quien lo usa para
 *  poder compartirlo entre la tarjeta, el lector y las listas. */
export function AccionesObra({ obraId, estado, onCambio, compacto = false }: PropsObra) {
  const nav = useNavigate();
  const [ocupado, setOcupado] = useState<"meGusta" | "favorito" | null>(null);

  async function gustar() {
    if (ocupado) return;
    setOcupado("meGusta");
    try {
      const activo = await alternarMeGusta(obraId);
      onCambio({
        ...estado,
        meGusta: activo,
        likes: Math.max(0, estado.likes + (activo ? 1 : -1)),
      });
    } catch (e) {
      tratarError(e, () => nav({ to: "/entrar" }));
    } finally {
      setOcupado(null);
    }
  }

  async function guardar() {
    if (ocupado) return;
    setOcupado("favorito");
    try {
      const activo = await alternarFavorito(obraId);
      onCambio({ ...estado, favorito: activo });
    } catch (e) {
      tratarError(e, () => nav({ to: "/entrar" }));
    } finally {
      setOcupado(null);
    }
  }

  const base = compacto
    ? "inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 py-1 text-xs"
    : "inline-flex min-h-9 items-center gap-2 rounded-full px-4 py-2 text-sm";

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => void gustar()}
        disabled={ocupado !== null}
        aria-pressed={estado.meGusta}
        aria-label={estado.meGusta ? "Quitar me gusta" : "Dar me gusta"}
        title={estado.meGusta ? "Quitar me gusta" : "Me gusta"}
        className={`${base} transition disabled:opacity-60 ${
          estado.meGusta
            ? "bg-highlight text-accent-foreground"
            : "bg-secondary hover:bg-secondary/70"
        }`}
      >
        <Heart className={`h-4 w-4 ${estado.meGusta ? "fill-current" : ""}`} aria-hidden />
        {compacto
          ? estado.likes > 0
            ? estado.likes
            : null
          : estado.likes > 0
            ? `Me gusta · ${estado.likes}`
            : "Me gusta"}
      </button>

      <button
        type="button"
        onClick={() => void guardar()}
        disabled={ocupado !== null}
        aria-pressed={estado.favorito}
        aria-label={estado.favorito ? "Quitar de favoritos" : "Guardar en favoritos"}
        title={estado.favorito ? "Quitar de favoritos" : "Guardar en favoritos"}
        className={`${base} transition disabled:opacity-60 ${
          estado.favorito
            ? "bg-primary text-primary-foreground"
            : "bg-secondary hover:bg-secondary/70"
        }`}
      >
        <Bookmark className={`h-4 w-4 ${estado.favorito ? "fill-current" : ""}`} aria-hidden />
        {compacto ? null : estado.favorito ? "Guardado" : "Guardar"}
      </button>
    </div>
  );
}

type PropsAutor = {
  autorId: string;
  estado: EstadoAutor;
  onCambio: (estado: EstadoAutor) => void;
};

export function BotonSeguir({ autorId, estado, onCambio }: PropsAutor) {
  const nav = useNavigate();
  const [ocupado, setOcupado] = useState(false);

  async function seguir() {
    if (ocupado) return;
    setOcupado(true);
    try {
      const siguiendo = await alternarSuscripcion(autorId);
      onCambio({
        siguiendo,
        seguidores: Math.max(0, estado.seguidores + (siguiendo ? 1 : -1)),
      });
    } catch (e) {
      tratarError(e, () => nav({ to: "/entrar" }));
    } finally {
      setOcupado(false);
    }
  }

  const Icono = estado.siguiendo ? UserCheck : UserPlus;

  return (
    <button
      type="button"
      onClick={() => void seguir()}
      disabled={ocupado}
      aria-pressed={estado.siguiendo}
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition disabled:opacity-60 ${
        estado.siguiendo
          ? "bg-secondary hover:bg-secondary/70"
          : "bg-primary text-primary-foreground hover:bg-primary/90"
      }`}
    >
      <Icono className="h-4 w-4" aria-hidden />
      {estado.siguiendo ? "Siguiendo" : "Seguir"}
    </button>
  );
}
