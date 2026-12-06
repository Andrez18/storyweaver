import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";

import { routeTree } from "@/routeTree.gen";
import {
  acortarAutor,
  acortarObra,
  codigoDeUuid,
  generarCodigoCorto,
  resolverDestinoCorto,
  resolverEnlaceCorto,
  urlCorta,
  uuidDeCodigo,
} from "@/lib/enlaces";

function memoriaLocal(): Storage {
  const datos = new Map<string, string>();
  return {
    get length() {
      return datos.size;
    },
    clear: () => datos.clear(),
    getItem: (clave) => datos.get(clave) ?? null,
    key: (indice) => [...datos.keys()][indice] ?? null,
    removeItem: (clave) => {
      datos.delete(clave);
    },
    setItem: (clave, valor) => {
      datos.set(clave, String(valor));
    },
  };
}

describe("códigos cortos", () => {
  it("registra la ruta /s/:codigo para redirigir a la obra", () => {
    const router = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
    });
    const matches = router.matchRoutes("/s/abc1234");
    expect(matches.at(-1)?.routeId).toBe("/s/$codigo");
  });

  it("genera códigos legibles y sin caracteres ambiguos", () => {
    const codigo = generarCodigoCorto();
    expect(codigo).toMatch(/^[23456789abcdefghjkmnpqrstuvwxyz]{7}$/);
    expect(generarCodigoCorto(10)).toHaveLength(10);
  });

  it("abrevia un UUID en base62 y lo puede reconstruir", () => {
    const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
    const codigo = codigoDeUuid(id);
    expect(codigo).toMatch(/^d[0-9a-zA-Z]{22}$/);
    expect(uuidDeCodigo(codigo)).toBe(id);
  });

  it("abrevia también el UUID de un autor con su propio prefijo", () => {
    const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
    const codigo = codigoDeUuid(id, "autor");
    expect(codigo).toMatch(/^a[0-9a-zA-Z]{22}$/);
    expect(uuidDeCodigo(codigo, "autor")).toBe(id);
    expect(uuidDeCodigo(codigo)).toBeNull();
  });

  it("rechaza códigos abreviados que no corresponden a un UUID", () => {
    expect(codigoDeUuid("no-es-un-uuid")).toBe("");
    expect(uuidDeCodigo("d123")).toBeNull();
    expect(uuidDeCodigo("x1234567890123456789012")).toBeNull();
  });

  it("compone una URL corta sin duplicar barras", () => {
    expect(urlCorta("abc1234", "https://tinttaaa.vercel.app/")).toBe(
      "https://tinttaaa.vercel.app/s/abc1234",
    );
    expect(urlCorta("abc1234", "https://tinttaaa.vercel.app")).toBe(
      "https://tinttaaa.vercel.app/s/abc1234",
    );
  });
});

describe("acortador en modo local", () => {
  beforeEach(() => vi.stubGlobal("localStorage", memoriaLocal()));
  afterEach(() => vi.unstubAllGlobals());

  it("reutiliza el código de una obra y lo resuelve", async () => {
    const primero = await acortarObra("obra-123");
    const segundo = await acortarObra("obra-123");

    expect(segundo).toBe(primero);
    await expect(resolverEnlaceCorto(primero)).resolves.toBe("obra-123");
  });

  it("crea códigos distintos para obras distintas", async () => {
    const a = await acortarObra("obra-a");
    const b = await acortarObra("obra-b");

    expect(a).not.toBe(b);
    await expect(resolverEnlaceCorto(b)).resolves.toBe("obra-b");
  });

  it("acorta y resuelve perfiles de autor en modo local", async () => {
    const codigo = await acortarAutor("autor-123");
    const repetido = await acortarAutor("autor-123");
    const obra = await acortarObra("obra-123");

    expect(repetido).toBe(codigo);
    expect(codigo).not.toBe(obra);
    await expect(resolverDestinoCorto(codigo)).resolves.toEqual({
      tipo: "autor",
      id: "autor-123",
    });
    await expect(resolverDestinoCorto(obra)).resolves.toEqual({
      tipo: "obra",
      id: "obra-123",
    });
    await expect(resolverEnlaceCorto(codigo)).resolves.toBeNull();
  });

  it("devuelve null para un código que no existe", async () => {
    await expect(resolverEnlaceCorto("zzzzzzz")).resolves.toBeNull();
  });
});
