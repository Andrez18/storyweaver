import { useEffect, useState } from "react";
import { Link, createFileRoute, redirect, useNavigate } from "@tanstack/react-router";

import { resolverDestinoCorto, type DestinoCorto } from "@/lib/enlaces";

export const Route = createFileRoute("/s/$codigo")({
  head: () => ({
    meta: [{ title: "Abriendo enlace — Escritos" }, { name: "robots", content: "noindex" }],
  }),
  beforeLoad: async ({ params }) => {
    const destino = await resolverDestinoCorto(params.codigo);
    if (destino?.tipo === "obra") {
      throw redirect({
        to: "/obra/$id",
        params: { id: destino.id },
        replace: true,
      });
    }
    if (destino?.tipo === "autor") {
      throw redirect({
        to: "/autor/$id",
        params: { id: destino.id },
        replace: true,
      });
    }
  },
  component: AbrirEnlaceCorto,
});

function navegarADestino(navegar: ReturnType<typeof useNavigate>, destino: DestinoCorto): void {
  if (destino.tipo === "obra") {
    void navegar({ to: "/obra/$id", params: { id: destino.id }, replace: true });
    return;
  }
  void navegar({ to: "/autor/$id", params: { id: destino.id }, replace: true });
}

function AbrirEnlaceCorto() {
  const { codigo } = Route.useParams();
  const navegar = useNavigate();
  const [noExiste, setNoExiste] = useState(false);

  useEffect(() => {
    let vivo = true;
    resolverDestinoCorto(codigo)
      .then((destino) => {
        if (!vivo) return;
        if (destino) {
          navegarADestino(navegar, destino);
          return;
        }
        setNoExiste(true);
      })
      .catch(() => {
        if (vivo) setNoExiste(true);
      });
    return () => {
      vivo = false;
    };
  }, [codigo, navegar]);

  if (noExiste) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md text-center">
          <h1 className="font-serif text-2xl font-semibold">Enlace no encontrado</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Puede que el enlace haya caducado o que la obra o el perfil ya no existan.
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground"
          >
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="text-center">
        <div
          aria-hidden
          className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-border border-t-foreground"
        />
        <p className="mt-3 text-sm text-muted-foreground">Abriendo enlace…</p>
      </div>
    </div>
  );
}
