import { type FormEvent, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ErrorApi, modificar, useApi } from './api';
import { etiquetaEstado, fechaLima, Historial, type Movimiento } from './seguimiento';

type Documento = {
  requisito: number;
  nombre: string;
  obligatorio: boolean;
  archivo: string | null;
  disponible: boolean;
};
type DatosRevision = {
  revision: number;
  procedimientoCodigo: string;
  procedimientoNombre: string;
  oficina: string;
  solicitante: string;
  correo: string;
  asunto: string;
  descripcion: string;
};
type Constancia = {
  id: string;
  numeroExpediente: string;
  presentadoEn: string;
  procedimientoCodigo: string;
  procedimientoNombre: string;
  solicitante: string;
  asunto: string;
  estado: string;
  cerradoEn: string | null;
};
type Revision =
  | { datos: DatosRevision; documentos: Documento[]; vigente: boolean; constancia: null }
  | { datos: null; documentos: []; vigente: false; constancia: Constancia };

const sinDisponible = (documento: Documento) => !documento.disponible && (documento.obligatorio || documento.archivo !== null);

function ErrorConsulta({ titulo, status }: { titulo: string; status?: number }) {
  return <p role="alert">{status === 404
    ? titulo + ' no disponible.'
    : status === 401 ? 'Tu sesión terminó. Vuelve a iniciar sesión.'
    : 'No se pudo cargar la información. Recarga la página para reintentar.'}</p>;
}

export function RevisionTramite() {
  const { id = '' } = useParams();
  const tramite = encodeURIComponent(id);
  const recurso = useApi<Revision>('/api/borradores/' + tramite + '/revision');
  if (recurso.state === 'loading') return <p role="status">Cargando revisión…</p>;
  if (recurso.state === 'error') return <ErrorConsulta titulo="Revisión" status={recurso.status} />;
  if (recurso.data.constancia) return <Navigate to={'/mis-tramites/' + tramite + '/constancia'} replace />;
  return <FormularioRevision id={tramite} revision={recurso.data} />;
}

function FormularioRevision({ id, revision }: { id: string; revision: Extract<Revision, { constancia: null }> }) {
  const { datos, documentos } = revision;
  const navigate = useNavigate();
  const [confirmada, setConfirmada] = useState(false);
  const [pendiente, setPendiente] = useState(false);
  const [problema, setProblema] = useState<string>();
  const faltan = documentos.some(sinDisponible);
  const volverDocumentos = '/mis-tramites/' + id + '/documentos';

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!confirmada || faltan || !revision.vigente || pendiente) return;
    setPendiente(true);
    setProblema(undefined);
    try {
      const constancia = await modificar<Constancia>('/api/tramites/' + id + '/presentacion', 'POST', {
        revision: datos.revision, confirmada,
      });
      navigate('/mis-tramites/' + constancia.id + '/constancia', { replace: true });
    } catch (fallo) {
      setProblema(fallo instanceof ErrorApi ? fallo.codigo ?? String(fallo.status) : 'conexion');
    } finally {
      setPendiente(false);
    }
  }

  const quedoDesactualizada = problema === 'REVISION_CAMBIO' || problema === 'DOCUMENTOS_PENDIENTES';
  const vigente = revision.vigente && problema !== 'PROCEDIMIENTO_NO_VIGENTE';

  return (
    <>
      <nav className="breadcrumb" aria-label="Ruta de navegación">
        <Link to="/mis-tramites">Mis trámites</Link><span aria-hidden="true">/</span>
        <Link to={volverDocumentos}>Documentos</Link><span aria-hidden="true">/</span>
        <span aria-current="page">Revisión</span>
      </nav>
      <h1>Revisa antes de enviar</h1>
      <p className="intro">{datos.procedimientoNombre}</p>
      <div className="review-grid">
        <section className="card" aria-labelledby="revision-datos">
          <h2 id="revision-datos">Datos de la solicitud</h2>
          <dl className="revision-datos">
            <dt>Solicitante</dt><dd>{datos.solicitante}</dd>
            <dt>Correo</dt><dd>{datos.correo}</dd>
            <dt>Oficina responsable del procedimiento</dt><dd>{datos.oficina}</dd>
            <dt>Asunto</dt><dd>{datos.asunto}</dd>
            {datos.descripcion && <><dt>Descripción</dt><dd className="texto-solicitud">{datos.descripcion}</dd></>}
          </dl>
          <Link to={'/mis-tramites/' + id}>Editar datos</Link>
        </section>
        <section className="card" aria-labelledby="revision-docs">
          <h2 id="revision-docs">Documentos adjuntos</h2>
          {documentos.length === 0 ? <p>Este procedimiento no pide documentos.</p> :
            <ul className="review-list">{documentos.map(documento => (
              <li key={documento.requisito}>
                <strong>{documento.nombre}</strong>
                {documento.disponible
                  ? <a href={'/api/borradores/' + id + '/documentos/' + documento.requisito}>{documento.archivo}</a>
                  : <span>{documento.archivo ? 'Archivo no disponible' : documento.obligatorio ? 'Falta adjuntar el archivo' : 'Opcional sin adjunto'}</span>}
              </li>
            ))}</ul>}
          <Link to={volverDocumentos}>Editar documentos</Link>
        </section>
      </div>
      <form className="card review-submit" onSubmit={enviar}>
        {!vigente && <p role="alert">El procedimiento cambió o dejó de estar vigente. <Link to={'/catalogo/' + encodeURIComponent(datos.procedimientoCodigo)}>Consulta su ficha actual</Link> para iniciar una solicitud con los requisitos vigentes.</p>}
        {faltan && <p role="status">Completa los documentos pendientes antes de enviar.</p>}
        {quedoDesactualizada && <p role="alert">Los datos o adjuntos cambiaron desde que abriste esta pantalla. <button type="button" className="link-button" onClick={() => window.location.reload()}>Volver a cargar la revisión</button></p>}
        {problema && vigente && !quedoDesactualizada && <p role="alert">
          {problema === '401' || problema === '403'
            ? 'Comprueba que tu sesión siga activa antes de enviar.'
            : 'No se pudo confirmar la respuesta del servidor. Puedes volver a intentar.'}
        </p>}
        <label className="confirmacion">
          <input type="checkbox" checked={confirmada} onChange={evento => setConfirmada(evento.target.checked)}
            disabled={pendiente || faltan || !vigente || quedoDesactualizada} />
          Confirmo que revisé los datos y documentos de esta solicitud.
        </label>
        <button className="button" type="submit" disabled={!confirmada || faltan || !vigente || pendiente || quedoDesactualizada}>
          {pendiente ? 'Enviando…' : 'Enviar solicitud'}
        </button>
      </form>
    </>
  );
}

export function ConstanciaTramite() {
  const { id = '' } = useParams();
  const { state } = useLocation();
  const recurso = useApi<Constancia>('/api/tramites/' + encodeURIComponent(id) + '/constancia');
  if (recurso.state === 'loading') return <p role="status">Cargando constancia…</p>;
  if (recurso.state === 'error') return <ErrorConsulta titulo="Constancia" status={recurso.status} />;
  const constancia = recurso.data;
  return (
    <>
      {state?.subsanada === true && <p role="status" className="card constancia-seguimiento">Correcciones enviadas a la oficina.</p>}
      <article className="card constancia" aria-labelledby="constancia">
        <p className="eyebrow">Constancia de presentación · UNSAAC</p>
        <h1 id="constancia">Solicitud presentada</h1>
        <p className="intro">Conserva el número de expediente para identificar tu solicitud.</p>
        <dl>
          <dt>Número de expediente</dt><dd className="numero-expediente">{constancia.numeroExpediente}</dd>
          <dt>Fecha de presentación (Lima)</dt><dd>{fechaLima.format(new Date(constancia.presentadoEn))}</dd>
          <dt>Solicitante</dt><dd>{constancia.solicitante}</dd>
          <dt>Procedimiento</dt><dd>{constancia.procedimientoNombre}</dd>
          <dt>Asunto</dt><dd>{constancia.asunto}</dd>
        </dl>
      </article>
      <SeguimientoTramite id={constancia.id} estado={constancia.estado} />
      <div className="form-actions constancia-acciones">
        <button className="button" type="button" onClick={() => window.print()}>Imprimir constancia</button>
        <Link to={constancia.estado === 'CERRADO' ? '/mis-tramites?vista=archivados' : '/mis-tramites'}>Volver a Mis trámites</Link>
      </div>
    </>
  );
}

function SeguimientoTramite({ id, estado }: { id: string; estado: string }) {
  const recurso = useApi<Movimiento[]>('/api/tramites/' + encodeURIComponent(id) + '/movimientos');
  const estadoActual = recurso.state === 'ready' ? recurso.data.at(-1)?.estado ?? estado : estado;
  return (
    <section className="card constancia-seguimiento" aria-labelledby="seguimiento-tramite">
      <h2 id="seguimiento-tramite">Seguimiento del expediente</h2>
      <p>Estado actual: <strong>{etiquetaEstado(estadoActual)}</strong></p>
      {estadoActual === 'OBSERVADO' && <p><Link className="button" to={'/mis-tramites/' + id + '/subsanacion'}>Subsanar observación</Link></p>}
      {recurso.state === 'loading' && <p role="status">Cargando historial…</p>}
      {recurso.state === 'error' && <ErrorConsulta titulo="Historial" status={recurso.status} />}
      {recurso.state === 'ready' && <Historial movimientos={recurso.data} />}
    </section>
  );
}

export function TramitesPresentados() {
  const recurso = useApi<Constancia[]>('/api/tramites');
  const [params, setParams] = useSearchParams();
  const archivados = params.get('vista') === 'archivados';
  const anio = params.get('anio') ?? '';
  const estado = archivados ? '' : params.get('estado') ?? '';
  const expedientes = recurso.state === 'ready' ? recurso.data : [];
  const enVista = expedientes.filter(tramite => (tramite.estado === 'CERRADO') === archivados);
  const anios = [...new Set(enVista.map(tramite => anioLima.format(new Date(tramite.presentadoEn))))].sort().reverse();
  const estados = [...new Set(enVista.map(tramite => tramite.estado))];
  const visibles = enVista.filter(tramite => (!anio || anioLima.format(new Date(tramite.presentadoEn)) === anio)
    && (!estado || tramite.estado === estado));
  if (archivados) {
    visibles.sort((primero, segundo) => Date.parse(segundo.cerradoEn ?? segundo.presentadoEn)
      - Date.parse(primero.cerradoEn ?? primero.presentadoEn));
  }

  function filtrar(campo: 'anio' | 'estado', valor: string) {
    const siguiente = new URLSearchParams(params);
    if (valor) siguiente.set(campo, valor);
    else siguiente.delete(campo);
    setParams(siguiente);
  }

  return (
    <section className="presentados" aria-labelledby="presentados">
      <h2 id="presentados">Solicitudes presentadas</h2>
      <div className="form-actions vistas-expedientes" role="group" aria-label="Vista de expedientes">
        <button type="button" className={archivados ? 'button button-outline' : 'button'}
          aria-pressed={!archivados} onClick={() => { if (archivados) setParams({}); }}>Activos</button>
        <button type="button" className={archivados ? 'button' : 'button button-outline'}
          aria-pressed={archivados} onClick={() => { if (!archivados) setParams({ vista: 'archivados' }); }}>Archivados</button>
      </div>
      {recurso.state === 'loading' && <p role="status">Cargando solicitudes…</p>}
      {recurso.state === 'error' && <ErrorConsulta titulo="Listado" status={recurso.status} />}
      {recurso.state === 'ready' && (enVista.length > 0 || anio || estado) && <div className="filtros-expedientes">
        <div>
          <label htmlFor="anio-expedientes">Año de presentación</label>
          <select id="anio-expedientes" value={anio} onChange={evento => filtrar('anio', evento.target.value)}>
            <option value="">Todos los años</option>
            {anio && !anios.includes(anio) && <option value={anio}>{anio}</option>}
            {anios.map(valor => <option value={valor} key={valor}>{valor}</option>)}
          </select>
        </div>
        {!archivados && <div>
          <label htmlFor="estado-expedientes">Estado del expediente</label>
          <select id="estado-expedientes" value={estado} onChange={evento => filtrar('estado', evento.target.value)}>
            <option value="">Todos los estados</option>
            {estado && !estados.includes(estado) && <option value={estado}>{etiquetaEstado(estado)}</option>}
            {estados.map(valor => <option value={valor} key={valor}>{etiquetaEstado(valor)}</option>)}
          </select>
        </div>}
      </div>}
      {recurso.state === 'ready' && (visibles.length ? <ul className="results">
        {visibles.map(tramite => (
          <li className="card result" key={tramite.id}>
            <div>
              <p className="eyebrow">{tramite.numeroExpediente} · {etiquetaEstado(tramite.estado)}</p>
              <h3>{tramite.asunto}</h3>
              <p>{tramite.procedimientoNombre} · {fechaLima.format(new Date(tramite.presentadoEn))}</p>
              {archivados && tramite.cerradoEn && <p>Cerrado el {fechaLima.format(new Date(tramite.cerradoEn))}</p>}
            </div>
            <Link className="button button-outline" to={'/mis-tramites/' + tramite.id + '/constancia'}
              aria-label={'Ver constancia de ' + tramite.asunto}>Ver constancia</Link>
          </li>
        ))}
      </ul> : <p role="status">{anio || estado ? 'No hay expedientes para los filtros seleccionados.'
        : archivados ? 'Todavía no tienes expedientes archivados.' : 'Todavía no tienes expedientes activos.'}</p>)}
    </section>
  );
}

const anioLima = new Intl.DateTimeFormat('es-PE', { year: 'numeric', timeZone: 'America/Lima' });
