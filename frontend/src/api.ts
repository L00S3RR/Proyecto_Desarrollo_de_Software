import { useEffect, useState } from 'react';

export class ErrorApi extends Error {
  constructor(readonly status: number, readonly codigo?: string, readonly detalle?: string) {
    super('Error de la API');
  }
}

export async function modificar(url: string, method: 'POST' | 'DELETE', datos?: URLSearchParams): Promise<void>;
export async function modificar<T>(url: string, method: 'POST' | 'PUT', datos: object): Promise<T>;
export async function modificar(url: string, method: 'POST' | 'PUT' | 'DELETE', datos?: object): Promise<unknown> {
  const csrf = await fetch('/api/csrf', { cache: 'no-store' });
  if (!csrf.ok) throw new ErrorApi(csrf.status);
  const token: { cabecera: string; valor: string } = await csrf.json();
  const headers: Record<string, string> = { [token.cabecera]: token.valor };
  let body: BodyInit | undefined;
  if (datos instanceof URLSearchParams || datos instanceof FormData) {
    body = datos;
  } else if (datos) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(datos);
  }
  const respuesta = await fetch(url, { method, headers, body });
  if (!respuesta.ok) {
    const problema = await respuesta.json().catch(() => undefined);
    throw new ErrorApi(respuesta.status, problema?.codigo, problema?.detail);
  }
  const contenido = await respuesta.text();
  return contenido ? JSON.parse(contenido) : undefined;
}

type Resource<T> =
  | { state: 'loading' }
  | { state: 'ready'; data: T }
  | { state: 'error'; status?: number };

export function useApi<T>(url: string, revision = 0): Resource<T> {
  const [result, setResult] = useState<{ url: string; revision: number; value: Resource<T> }>();

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch(url, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        const value: Resource<T> = response.ok
          ? { state: 'ready', data: await response.json() }
          : { state: 'error', status: response.status };
        if (!controller.signal.aborted) setResult({ url, revision, value });
      } catch {
        if (!controller.signal.aborted) setResult({ url, revision, value: { state: 'error' } });
      }
    }

    void load();
    return () => controller.abort();
  }, [url, revision]);

  return result?.url === url && result.revision === revision ? result.value : { state: 'loading' };
}
