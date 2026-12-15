import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ErrorApi, modificar, useApi } from './api';
import { useSesion } from './sesion';
import { etiquetaMovimiento, fechaLima } from './seguimiento';

type Aviso = {
  id: number;
  tramiteId: string;
  numeroExpediente: string;
  asunto: string;
  accion: string;
  ocurridoEn: string;
  leidaEn: string | null;
  mensaje: string | null;
  oficinaDestino: string | null;
};
type Pagina = { elementos: Aviso[]; haySiguiente: boolean };
type Resumen = { noLeidas: number };

const Centro = createContext({ noLeidas: 0, actualizar: () => {} });

export function ProveedorNotificaciones({ children }: { children: ReactNode }) {
  const { cuenta } = useSesion();
  const { pathname } = useLocation();
  const correo = cuenta && typeof cuenta === 'object' && cuenta.rol === 'SOLICITANTE' ? cuenta.correo : null;
  const [revision, setRevision] = useState(0);
  const [conteo, setConteo] = useState<{ correo: string; cantidad: number }>();
  const actualizar = () => setRevision(anterior => anterior + 1);

  useEffect(() => {
    if (!correo) return;
    const controller = new AbortController();
    void fetch('/api/notificaciones/resumen', { signal: controller.signal, cache: 'no-store' })
      .then(async respuesta => {
        if (!respuesta.ok) return;
        const resumen: Resumen = await respuesta.json();
        if (!controller.signal.aborted) setConteo({ correo, cantidad: resumen.noLeidas });
      }).catch(() => {});
    return () => controller.abort();
  }, [correo, pathname, revision]);

  useEffect(() => {
    if (!correo) return;
    const alVolver = () => setRevision(anterior => anterior + 1);
    window.addEventListener('focus', alVolver);
    return () => window.removeEventListener('focus', alVolver);
  }, [correo]);

  const noLeidas = conteo?.correo === correo ? conteo.cantidad : 0;
  return <Centro.Provider value={{ noLeidas, actualizar }}>{children}</Centro.Provider>;
}

export function EnlaceNotificaciones() {
  const { cuenta } = useSesion();
  const { noLeidas } = useContext(Centro);
  if (!cuenta || typeof cuenta !== 'object' || cuenta.rol !== 'SOLICITANTE') return null;
  return <Link className="enlace-notificaciones" to="/mis-tramites/notificaciones"
    aria-label={noLeidas ? 'Notificaciones, sin leer: ' + noLeidas : 'Notificaciones'}>
    Notificaciones {noLeidas > 0 && <span className="aviso-contador" aria-hidden="true">{noLeidas}</span>}
  </Link>;
}

export function Notificaciones() {
  const [params, setParams] = useSearchParams();
  const soloNoLeidas = params.get('vista') === 'no-leidas';
  const solicitada = Number(params.get('pagina'));
  const pagina = Number.isInteger(solicitada) && solicitada > 0 && solicitada < 2_147_483_647 ? solicitada : 0;
  const [revision, setRevision] = useState(0);
  const [pendiente, setPendiente] = useState<number>();
  const [error, setError] = useState('');
  const { actualizar } = useContext(Centro);
  const url = '/api/notificaciones?soloNoLeidas=' + soloNoLeidas + '&pagina=' + pagina;
  const recurso = useApi<Pagina>(url, revision);

  function mostrar(noLeidas: boolean, numero: number) {
    const destino = new URLSearchParams();
    if (noLeidas) destino.set('vista', 'no-leidas');
    if (numero) destino.set('pagina', String(numero));
    setParams(destino);
  }

  async function marcar(id: number) {
    if (pendiente !== undefined) return;
    setPendiente(id);
    setError('');
    try {
      await modificar<void>('/api/notificaciones/' + id + '/lectura', 'PUT', {});
      if (soloNoLeidas && pagina > 0 && recurso.state === 'ready'
        && recurso.data.elementos.length === 1 && !recurso.data.haySiguiente) {
        mostrar(true, pagina - 1);
      }
      setRevision(anterior => anterior + 1);
      actualizar();
    } catch (fallo) {
      const estado = fallo instanceof ErrorApi ? fallo.status : undefined;
      setError(estado === 401 ? 'Tu sesión terminó. Inicia sesión de nuevo para guardar la lectura.'
        : 'No se pudo marcar la notificación como leída. Reintenta.');
    } finally {
      setPendiente(undefined);
    }
  }

  return <>
    <nav className="breadcrumb" aria-label="Ruta de navegación">
      <Link to="/mis-tramites">Mis trámites</Link><span aria-hidden="true">/</span>
      <span aria-current="page">Notificaciones</span>
    </nav>
    <h1>Notificaciones</h1>
    <p className="intro">Consulta las novedades de tus expedientes.</p>
    <div className="form-actions vistas-expedientes" role="group" aria-label="Filtro de notificaciones">
      <button className={soloNoLeidas ? 'button button-outline' : 'button'} type="button" aria-pressed={!soloNoLeidas}
        disabled={pendiente !== undefined} onClick={() => mostrar(false, 0)}>Todas</button>
      <button className={soloNoLeidas ? 'button' : 'button button-outline'} type="button" aria-pressed={soloNoLeidas}
        disabled={pendiente !== undefined} onClick={() => mostrar(true, 0)}>Sin leer</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {recurso.state === 'loading' && <p role="status">Cargando notificaciones…</p>}
    {recurso.state === 'error' && <p role="alert">No se pudieron cargar las notificaciones. Comprueba tu sesión o recarga la página.</p>}
    {recurso.state === 'ready' && <>
      {recurso.data.elementos.length > 0 ? <ul className="results" aria-label="Avisos">
        {recurso.data.elementos.map(aviso => (
          <li className={'card aviso' + (aviso.leidaEn ? '' : ' aviso-sin-leer')} key={aviso.id}>
            <div>
              <p className="eyebrow">{aviso.numeroExpediente} · {aviso.leidaEn ? 'Leída' : 'Sin leer'}</p>
              <h2>{etiquetaMovimiento(aviso.accion)}</h2>
              <p>{aviso.asunto}</p>
              {aviso.mensaje && <p className="texto-solicitud">{aviso.mensaje}</p>}
              {aviso.oficinaDestino && <p>Oficina de destino: {aviso.oficinaDestino}</p>}
              <time dateTime={aviso.ocurridoEn}>{fechaLima.format(new Date(aviso.ocurridoEn))}</time>
            </div>
            <div className="form-actions">
              <Link to={'/mis-tramites/' + aviso.tramiteId + '/constancia'}
                aria-label={'Ver expediente de ' + etiquetaMovimiento(aviso.accion) + ' · ' + aviso.numeroExpediente}>Ver expediente</Link>
              {!aviso.leidaEn && <button className="button button-outline" type="button" disabled={pendiente !== undefined}
                onClick={() => void marcar(aviso.id)} aria-label={'Marcar como leída: ' + etiquetaMovimiento(aviso.accion) + ' · ' + aviso.numeroExpediente}>
                {pendiente === aviso.id ? 'Guardando…' : 'Marcar como leída'}
              </button>}
            </div>
          </li>
        ))}
      </ul> : <p className="card" role="status">{soloNoLeidas ? 'No tienes notificaciones sin leer.' : 'No hay notificaciones en esta página.'}</p>}
      {(pagina > 0 || recurso.data.haySiguiente) && <nav className="pagination" aria-label="Páginas de notificaciones">
        <button className="button button-outline" type="button" disabled={pagina === 0 || pendiente !== undefined}
          onClick={() => mostrar(soloNoLeidas, pagina - 1)}>Anterior</button>
        <span>Página {pagina + 1}</span>
        <button className="button button-outline" type="button" disabled={!recurso.data.haySiguiente || pendiente !== undefined}
          onClick={() => mostrar(soloNoLeidas, pagina + 1)}>Siguiente</button>
      </nav>}
    </>}
  </>;
}
