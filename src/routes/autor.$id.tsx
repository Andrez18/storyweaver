import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Share2 } from "lucide-react";

import { BotonSeguir } from "@/components/acciones-sociales";
import { CompartirAutorModal } from "@/components/compartir-autor";
import { TarjetaObra } from "@/components/tarjeta-obra";
import {
  estadoAutor,
  estadoSocial,
  miPerfil,
  perfil,
  publicadosDe,
  usaNube,
  type EstadoAutor,
  type EstadoSocial,
} from "@/lib/store";

export const Route = createFileRoute("/autor/$id")({
  loader: async ({ params }) => ({
    autor: await perfil(params.id),
    obras: await publicadosDe(params.id),
  }),
  head: ({ loaderData, params }) => {
    const nombre = loaderData?.autor?.nombre?.trim() || "Autor";
    const descripcion = `Obras publicadas de ${nombre} en Escritos.`;
    const sitio = (import.meta.env["VITE_SITE_URL"] as string | undefined)?.replace(/\/+$/, "");
    return {
      meta: [
        { title: `${nombre} — Escritos` },
        { name: "description", content: descripcion },
        { property: "og:title", content: `${nombre} — Escritos` },
        { property: "og:description", content: descripcion },
        { property: "og:image", content: sitio ? `${sitio}/og.png` : "/og.png" },
      ],
      links: [
        {
          rel: "canonical",
          href: sitio ? `${sitio}/autor/${params.id}` : `/autor/${params.id}`,
        },
      ],
    };
  },
  component: Autor,
});

function Autor() {
  const { id } = Route.useParams();
  const inicial = Route.useLoaderData();
  const [datos, setDatos] = useState(inicial);
  const [socialAutor, setSocialAutor] = useState<EstadoAutor | null>(null);
  const [soyYo, setSoyYo] = useState(false);
  const [socialObras, setSocialObras] = useState<Record<string, EstadoSocial>>({});
  const [compartir, setCompartir] = useState(false);

  // En local no hay SSR de localStorage: se vuelve a pedir desde el navegador
  // para que la página del autor muestre sus obras publicadas.
  useEffect(() => {
    setDatos(inicial);
    if (usaNube()) return;
    let vivo = true;
    Promise.all([perfil(id), publicadosDe(id)])
      .then(([autor, obras]) => {
        if (vivo) setDatos({ autor, obras });
      })
      .catch(() => {
        /* se queda con lo que trajo el loader */
      });
    return () => {
      vivo = false;
    };
  }, [id, inicial]);

  const { autor, obras } = datos;
  const nombre = autor?.nombre?.trim() || "Autor";
  const bio = autor?.biografia?.trim() || "";
  const lugar = autor?.ubicacion?.trim() || "";
  const enlace = autor?.enlace?.trim() || "";
  const foto = autor?.avatar_url?.trim() || "";

  useEffect(() => {
    let vivo = true;
    setSocialAutor(null);
    setSoyYo(false);
    miPerfil()
      .then(async (p) => {
        if (!vivo) return;
        setSoyYo(Boolean(p && p.id === id));
        const estado = await estadoAutor(id);
        if (vivo) setSocialAutor(estado);
      })
      .catch(() => {
        if (vivo) setSocialAutor(null);
      });
    return () => {
      vivo = false;
    };
  }, [id]);

  useEffect(() => {
    let vivo = true;
    const ids = obras.map((o) => o.id);
    if (ids.length === 0) {
      setSocialObras({});
      return;
    }
    estadoSocial(ids)
      .then((m) => {
        if (vivo) setSocialObras(m);
      })
      .catch(() => {
        if (vivo) setSocialObras({});
      });
    return () => {
      vivo = false;
    };
  }, [obras]);

  return (
    <div className="min-h-screen pb-24">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 pt-6">
        <Link
          to="/"
          className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
        >
          ← Escritos
        </Link>
        <button
          type="button"
          onClick={() => setCompartir(true)}
          className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
        >
          <Share2 className="h-4 w-4" aria-hidden />
          Compartir perfil
        </button>
      </header>

      <section className="mx-auto max-w-3xl px-5 pt-16 pb-10 text-center">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Autor</p>
        {foto && (
          <img
            src={foto}
            alt=""
            className="mx-auto mt-5 h-24 w-24 rounded-full object-cover shadow-float"
          />
        )}
        <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">{nombre}</h1>
        {lugar && <p className="mt-3 text-sm text-muted-foreground">{lugar}</p>}
        {bio && <p className="mx-auto mt-4 max-w-xl leading-relaxed text-foreground/80">{bio}</p>}
        {enlace && (
          <a
            href={enlace}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block text-sm font-medium underline-offset-4 hover:underline"
          >
            {enlace.replace(/^https?:\/\//, "").replace(/\/$/, "")}
          </a>
        )}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-muted-foreground">
          <span>
            {obras.length === 0
              ? "Todavía no ha publicado obras."
              : obras.length === 1
                ? "1 obra publicada"
                : `${obras.length} obras publicadas`}
          </span>
          {socialAutor && (
            <span>
              {socialAutor.seguidores === 1 ? "1 seguidor" : `${socialAutor.seguidores} seguidores`}
            </span>
          )}
        </div>
        {!soyYo && socialAutor && (
          <div className="mt-4 flex justify-center">
            <BotonSeguir autorId={id} estado={socialAutor} onCambio={setSocialAutor} />
          </div>
        )}
        {!autor && (
          <p className="mt-2 text-sm text-muted-foreground">
            (Este autor todavía no tiene perfil público.)
          </p>
        )}
      </section>

      <main className="mx-auto grid max-w-5xl gap-5 px-5 sm:grid-cols-2">
        {obras.map((e) => (
          <TarjetaObra
            key={e.id}
            escrito={e}
            destino="obra"
            social={socialObras[e.id]}
            onSocialChange={(estado) => setSocialObras((s) => ({ ...s, [e.id]: estado }))}
          />
        ))}
      </main>

      {compartir && (
        <CompartirAutorModal autorId={id} nombre={nombre} onCerrar={() => setCompartir(false)} />
      )}
    </div>
  );
}
