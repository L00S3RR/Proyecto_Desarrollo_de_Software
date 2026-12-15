import { type FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ErrorApi, modificar, useApi } from './api';
import { TramitesPresentados } from './presentacion';
import { useSesion } from './sesion';

type Borrador = {
  id: string;
  procedimientoCodigo: string;
  procedimientoNombre: string;
  asunto: string;
  descripcion: string;
  revision: number;
  actualizadoEn: string;
};

const fecha = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' });

export function MisTramites() {
  const resultado = useApi<Borrador[]>('/api/borradores');

  return (
    <section aria-labelledby="mis-tramites">
      <h1 id="mis-tramites">Mis trámites</h1>
      <p className="intro">Continúa tus borradores y consulta las solicitudes que ya enviaste.</p>
      <p className="form-actions"><Link to="/mis-tramites/notificaciones">Ver notificaciones</Link><Link to="/mis-tramites/ayuda">Centro de ayuda</Link></p>
      <h2>Borradores</h2>
      {resultado.state === 'loading' && <p role="status">Cargando borradores…</p>}
      {resultado.state === 'error' && <ErrorCarga status={resultado.status} />}
      {resultado.state === 'ready' && (resultado.data.length === 0
        ? <p className="card">Todavía no tienes borradores. <Link to="/catalogo">Busca un procedimiento</Link> para empezar.</p>
        : <ul className="results">{resultado.data.map(borrador => (
            <li key={borrador.id} className="card result">
              <div>
                <p className="eyebrow">Borrador</p>
                <h2>{borrador.asunto}</h2>
                <p>{borrador.procedimientoNombre} · {fecha.format(new Date(borrador.actualizadoEn))}</p>
              </div>
              <Link className="button button-outline" to={'/mis-tramites/' + borrador.id}
                aria-label={'Continuar borrador: ' + borrador.asunto}>Continuar</Link>
            </li>
          ))}</ul>
      )}
      <TramitesPresentados />
    </section>
  );
}

export function NuevoBorrador() {
  const [params] = useSearchParams();
  const codigo = params.get('procedimiento');
  if (!codigo) return <p>Selecciona un procedimiento en el <Link to="/catalogo">catálogo</Link>.</p>;
  return <DatosProcedimiento codigo={codigo} />;
}

function DatosProcedimiento({ codigo }: { codigo: string }) {
  const resultado = useApi<{ procedimiento: { codigo: string; nombre: string } }>(
    '/api/procedimientos/' + encodeURIComponent(codigo),
  );
  if (resultado.state === 'loading') return <p role="status">Cargando procedimiento…</p>;
  if (resultado.state === 'error') return <ErrorCarga status={resultado.status} />;
  return <Formulario key={codigo} codigo={resultado.data.procedimiento.codigo} nombre={resultado.data.procedimiento.nombre} />;
}

export function EditarBorrador() {
  const { id } = useParams();
  const { state } = useLocation();
  const recurso = useApi<Borrador>('/api/borradores/' + encodeURIComponent(id ?? ''));
  if (recurso.state === 'loading') return <p role="status">Cargando borrador…</p>;
  if (recurso.state === 'error') return <ErrorCarga status={recurso.status} />;
  return <Formulario key={recurso.data.id} codigo={recurso.data.procedimientoCodigo} nombre={recurso.data.procedimientoNombre}
    borrador={recurso.data} guardado={state?.guardado === true} />;
}

function ErrorCarga({ status }: { status?: number }) {
  if (status === 401) return <p role="alert">Tu sesión terminó. <Link to="/acceso">Vuelve a iniciar sesión</Link>.</p>;
  if (status === 404) return <p role="alert">El recurso solicitado no está disponible.</p>;
  return <p role="alert">No se pudieron cargar los datos. Intenta recargar la página.</p>;
}

function Formulario({ codigo, nombre, borrador, guardado }: {
  codigo: string;
  nombre: string;
  borrador?: Borrador;
  guardado?: boolean;
}) {
  const { cuenta } = useSesion();
  const navigate = useNavigate();
  const [revision, setRevision] = useState(borrador?.revision ?? 0);
  const [pendiente, setPendiente] = useState(false);
  const [mensaje, setMensaje] = useState(guardado ? 'Borrador guardado.' : '');
  const [error, setError] = useState('');
  const [conflicto, setConflicto] = useState(false);

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget, (evento.nativeEvent as SubmitEvent).submitter);
    const avanzar = datos.get('accion') === 'documentos';
    const asunto = String(datos.get('asunto') ?? '').trim();
    const descripcion = String(datos.get('descripcion') ?? '').trim();
    setMensaje('');
    setError('');
    if (!asunto) {
      setError('Escribe el asunto de la solicitud.');
      return;
    }

    setPendiente(true);
    try {
      if (borrador) {
        const resultado = await modificar<Borrador>('/api/borradores/' + borrador.id, 'PUT', { asunto, descripcion, revision });
        setRevision(resultado.revision);
        if (avanzar) navigate('/mis-tramites/' + resultado.id + '/documentos');
        else setMensaje('Cambios guardados.');
      } else {
        const resultado = await modificar<Borrador>('/api/borradores', 'POST', { procedimientoCodigo: codigo, asunto, descripcion });
        const ruta = '/mis-tramites/' + resultado.id;
        navigate(avanzar ? ruta + '/documentos' : ruta, { replace: true, state: { guardado: true } });
      }
    } catch (fallo) {
      const status = fallo instanceof ErrorApi ? fallo.status : undefined;
      if (status === 409) {
        setConflicto(true);
        setError('El borrador cambió en otra sesión. Puedes recargar la versión guardada.');
      } else {
        setError(status === 401 || status === 403
          ? 'No se pudo guardar con esta sesión. Comprueba tu acceso antes de volver a intentar.'
          : 'No se pudo guardar el borrador. Revisa los datos o reintenta.');
      }
    } finally {
      setPendiente(false);
    }
  }

  return (
    <section aria-labelledby="datos-tramite">
      <h1 id="datos-tramite">Datos del trámite</h1>
      <p className="intro">Guarda la solicitud para continuar más tarde.</p>
      <div className="detail-grid">
        <form className="card formulario" onSubmit={guardar}>
          <label>Asunto de la solicitud
            <input name="asunto" maxLength={150} defaultValue={borrador?.asunto} required />
          </label>
          <label>Descripción (opcional)
            <textarea name="descripcion" maxLength={2000} rows={6} defaultValue={borrador?.descripcion} />
          </label>
          {mensaje && <p role="status">{mensaje}</p>}
          {error && <p role="alert">{error}</p>}
          <div className="form-actions">
            <button className="button" type="submit" disabled={pendiente || conflicto}>
              {pendiente ? 'Guardando…' : 'Guardar borrador'}
            </button>
            <button className="button button-outline" type="submit" name="accion" value="documentos"
              disabled={pendiente || conflicto}>Guardar y continuar a documentos</button>
            {conflicto && <button className="link-button" type="button" onClick={() => window.location.reload()}>Cargar versión guardada</button>}
            <Link to="/mis-tramites">Ir a Mis trámites</Link>
          </div>
        </form>
        <aside className="card">
          <p className="eyebrow">Procedimiento · {codigo}</p>
          <h2>{nombre}</h2>
          {cuenta && typeof cuenta === 'object' && <p>Solicitante: {cuenta.nombre}</p>}
        </aside>
      </div>
    </section>
  );
}
