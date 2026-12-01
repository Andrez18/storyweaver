import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import type { TipoObra } from "@/lib/store";
import { descripcionTipo } from "@/lib/tipos-ui";

import { IconoTipo } from "./icono-tipo";

export function SelectorTipo({
  tipos,
  onElegir,
}: {
  tipos: TipoObra[];
  onElegir: (t: TipoObra) => void;
}) {
  return (
    <div className="min-h-screen pb-24">
      <header className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-5 pt-6">
        <Link
          to="/"
          className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
        >
          ← Escritos
        </Link>
        <Link
          to="/tipos"
          className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
        >
          Tipos de obra
        </Link>
      </header>

      <main className="mx-auto max-w-3xl px-5 pt-14">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">¿Qué vas a escribir?</h1>
        <p className="mt-4 max-w-xl text-muted-foreground">
          Elige un tipo de obra. Podrás crear y organizar tus propios tipos desde «Tipos de obra».
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {tipos.map((t) => (
            <button
              key={t.id}
              onClick={() => onElegir(t)}
              className="group flex flex-col items-start gap-3 rounded-3xl bg-card p-6 text-left shadow-float transition hover:-translate-y-0.5"
            >
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-secondary text-foreground">
                <IconoTipo nombre={t.icono} className="h-5 w-5" />
              </span>
              <span className="flex w-full items-center justify-between gap-3">
                <span className="text-2xl font-semibold">{t.nombre}</span>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5" />
              </span>
              <span className="text-sm text-muted-foreground">{descripcionTipo(t)}</span>
              <span className="text-xs text-muted-foreground">
                {t.meta_palabras > 0
                  ? `Meta: ${t.meta_palabras.toLocaleString("es")} palabras`
                  : "Sin meta de palabras"}
              </span>
            </button>
          ))}
        </div>

        {tipos.length === 0 && (
          <p className="mt-8 rounded-3xl bg-card p-8 text-center text-muted-foreground shadow-float">
            No hay tipos disponibles.{" "}
            <Link to="/tipos" className="underline">
              Crea uno
            </Link>
            .
          </p>
        )}
      </main>
    </div>
  );
}
