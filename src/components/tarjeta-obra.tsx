import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";

import { AccionesObra } from "@/components/acciones-sociales";
import { IconoTipo } from "@/components/icono-tipo";
import {
  extracto,
  fuenteCss,
  minutos,
  palabras,
  SOCIAL_VACIO,
  type EstadoSocial,
  type Obra,
} from "@/lib/store";

type Props = {
  escrito: Obra;
  destino: "obra" | "escribir";
  social?: EstadoSocial | undefined;
  onSocialChange?: ((estado: EstadoSocial) => void) | undefined;
};

export function TarjetaObra({ escrito, destino, social: inicial, onSocialChange }: Props) {
  const n = palabras(escrito.contenido);
  const [social, setSocial] = useState<EstadoSocial>(inicial ?? { ...SOCIAL_VACIO });

  useEffect(() => {
    if (inicial) setSocial(inicial);
  }, [inicial]);

  function cambiar(estado: EstadoSocial) {
    setSocial(estado);
    onSocialChange?.(estado);
  }

  const mostrarAcciones = escrito.estado === "publicado" && destino === "obra";

  return (
    <article className="group flex flex-col rounded-3xl bg-card p-7 shadow-float transition hover:-translate-y-0.5">
      <Link
        to={destino === "obra" ? "/obra/$id" : "/escribir/$id"}
        params={{ id: escrito.id }}
        className="block"
      >
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {escrito.estado === "borrador" ? (
            <span className="rounded-full bg-secondary px-2 py-0.5">Borrador</span>
          ) : (
            <span className="rounded-full bg-highlight px-2 py-0.5 text-accent-foreground">
              Publicado
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-foreground">
            <IconoTipo nombre={escrito.tipo.icono} className="h-3 w-3" />
            {escrito.tipo.nombre}
          </span>
          <span>
            {minutos(n)} min · {n} palabras
          </span>
        </div>
        <h2
          className="text-2xl font-semibold leading-tight"
          style={{ fontFamily: fuenteCss(escrito.fuente) }}
        >
          {escrito.titulo || "Sin título"}
        </h2>
        {escrito.subtitulo && <p className="mt-1 text-muted-foreground">{escrito.subtitulo}</p>}
        <p
          className="mt-4 line-clamp-3 leading-relaxed text-foreground/80"
          style={{ fontFamily: fuenteCss(escrito.fuente) }}
        >
          {extracto(escrito.contenido)}
        </p>
      </Link>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
        {escrito.autor ? (
          escrito.user_id ? (
            <Link
              to="/autor/$id"
              params={{ id: escrito.user_id }}
              className="min-w-0 truncate text-sm font-medium underline-offset-4 hover:underline"
            >
              {escrito.autor}
            </Link>
          ) : (
            <p className="min-w-0 truncate text-sm font-medium">{escrito.autor}</p>
          )
        ) : (
          <span />
        )}
        {mostrarAcciones && (
          <AccionesObra obraId={escrito.id} estado={social} onCambio={cambiar} compacto />
        )}
      </div>
    </article>
  );
}
