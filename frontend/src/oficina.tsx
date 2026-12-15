import { type FormEvent, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ErrorApi, modificar, useApi } from './api';
import { DatosExpediente, DocumentosExpediente, ListaExpedientes, type Detalle, type Fila } from './atencion';
import { etiquetaEstado, Historial } from './seguimiento';

const estadosOficina = [
  { valor: 'EN_REVISION', nombre: 'En revisión' },
  { valor: 'OBSERVADO', nombre: 'Observados' },
  { valor: 'RESUELTO', nombre: 'Resueltos' },
];

export function BandejaOficina() {
  const recurso = useApi<Fila[]>('/api/oficina/tramites');
  const [params, setParams] = useSearchParams();
  const filtro = params.get('estado') ?? '';
  return (
    <section aria-labelledby="bandeja-oficina">
      <h1 id="bandeja-oficina">Bandeja de la oficina</h1>
      <p className="intro">Revisa los expedientes derivados a tu oficina y comunica el resultado de la atención.</p>
      {recurso.state === 'loading' && <p role="status">Cargando expedientes…</p>}
      {recurso.state === 'error' && <p role="alert">No se pudo cargar la bandeja. Comprueba tu sesión o recarga la página.</p>}
      {recurso.state === 'ready' && <>
        <div className="mesa-indicadores oficina-indicadores">
          {estadosOficina.map(estado => <div className="card" key={estado.valor}>
            <span>{estado.nombre}</span><strong>{recurso.data.filter(fila => fila.estado === estado.valor).length}</strong>
          </div>)}
        </div>
        <div className="mesa-filtro">
          <label htmlFor="estado-bandeja-oficina">Estado</label>
          <select id="estado-bandeja-oficina" value={filtro} onChange={evento => setParams(evento.target.value ? { estado: evento.target.value } : {})}>
            <option value="">Todos los activos</option>
            {estadosOficina.map(estado => <option value={estado.valor} key={estado.valor}>{estado.nombre}</option>)}
            <option value="CERRADO">Archivados</option>
          </select>
        </div>
        <ListaExpedientes filas={recurso.data.filter(fila => filtro ? fila.estado === filtro : fila.estado !== 'CERRADO')} base="/oficina" />
      </>}
    </section>
  );
}

export function DetalleOficina() {
  const { id = '' } = useParams();
  const ruta = '/api/oficina/tramites/' + encodeURIComponent(id);
  const recurso = useApi<Detalle>(ruta);
  return <>
    <nav className="breadcrumb" aria-label="Ruta de navegación">
      <Link to="/oficina">Bandeja de la oficina</Link><span aria-hidden="true">/</span>
      <span aria-current="page">Expediente</span>
    </nav>
    {recurso.state === 'loading' && <p role="status">Cargando expediente…</p>}
    {recurso.state === 'error' && <p role="alert">El expediente no está disponible en esta oficina.</p>}
    {recurso.state === 'ready' && <ExpedienteOficina key={id} inicial={recurso.data} ruta={ruta} />}
  </>;
}

function ExpedienteOficina({ inicial, ruta }: { inicial: Detalle; ruta: string }) {
  const [detalle, setDetalle] = useState(inicial);
  const [pendiente, setPendiente] = useState(false);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');
  const [desactualizado, setDesactualizado] = useState(false);
  const [confirmado, setConfirmado] = useState(false);
  const { expediente, documentos, movimientos } = detalle;

  async function decidir(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget, (evento.nativeEvent as SubmitEvent).submitter);
    const accion = datos.get('accion');
    const mensaje = String(datos.get('mensaje') ?? '').trim();
    if (accion !== 'observaciones' && accion !== 'resolucion' && accion !== 'cierre') return;
    if (accion === 'cierre' && !confirmado) return;
    if (accion !== 'cierre' && !mensaje) {
      setError('Escribe el mensaje que recibirá el solicitante.');
      return;
    }
    setPendiente(true);
    setAviso('');
    setError('');
    try {
      const requisitos = accion === 'observaciones' ? datos.getAll('requisito').map(Number) : undefined;
      const cuerpo = accion === 'cierre' ? { revision: expediente.revision, confirmado }
        : { revision: expediente.revision, mensaje, requisitos };
      const nuevo = await modificar<Detalle>(ruta + '/' + accion, 'POST', cuerpo);
      setDetalle(nuevo);
      setAviso(accion === 'cierre' ? 'Expediente cerrado y archivado.'
        : accion === 'observaciones' ? 'Observación registrada.' : 'Resolución registrada.');
    } catch (fallo) {
      const status = fallo instanceof ErrorApi ? fallo.status : 0;
      if (status === 409) {
        setDesactualizado(true);
        setError('El expediente cambió. Recarga el detalle para ver su estado actual.');
      } else if (status === 400) {
        setError(accion === 'cierre' ? 'Confirma el cierre del expediente.'
          : 'Revisa el mensaje y los requisitos seleccionados. Puedes solicitar hasta 40 reemplazos por observación.');
      } else {
        setError('No se pudo registrar la decisión. Comprueba tu sesión o vuelve a intentarlo.');
      }
    } finally {
      setPendiente(false);
    }
  }

  return <>
    <p className="eyebrow">{expediente.numeroExpediente} · {etiquetaEstado(expediente.estado)}</p>
    <h1>{expediente.asunto}</h1>
    <p className="intro">{expediente.procedimientoNombre}</p>
    <div className="review-grid">
      <DatosExpediente expediente={expediente} />
      <DocumentosExpediente documentos={documentos} ruta={ruta} />
      <section className="card" aria-labelledby="decision-oficina">
        <h2 id="decision-oficina">Atención del expediente</h2>
        {aviso && <p role="status">{aviso}</p>}
        {error && <p role="alert">{error}</p>}
        {desactualizado && <button className="link-button" type="button" onClick={() => window.location.reload()}>Recargar expediente</button>}
        {expediente.estado === 'EN_REVISION' && <form className="formulario" onSubmit={decidir}>
          <label>Mensaje para el solicitante
            <textarea name="mensaje" rows={5} maxLength={2000} required />
          </label>
          <p>Si observas el expediente, indica qué se debe corregir. Si lo resuelves, comunica el resultado y su motivo.</p>
          {documentos.length > 0 && <fieldset className="requisitos-observacion">
            <legend>Documentos que debe corregir (solo para observaciones)</legend>
            <p>Marca los archivos requeridos cuando la corrección necesite adjuntos.</p>
            {documentos.map(documento => <label className="confirmacion" key={documento.id}>
              <input type="checkbox" name="requisito" value={documento.id} disabled={pendiente || desactualizado} />
              {documento.nombre}
            </label>)}
          </fieldset>}
          <div className="form-actions">
            <button className="button button-outline" type="submit" name="accion" value="observaciones"
              disabled={pendiente || desactualizado}>Registrar observación</button>
            <button className="button" type="submit" name="accion" value="resolucion"
              disabled={pendiente || desactualizado}>Registrar resolución</button>
          </div>
        </form>}
        {expediente.estado === 'OBSERVADO' && <p>La observación está disponible para el solicitante en su seguimiento.</p>}
        {expediente.estado === 'RESUELTO' && <form className="formulario" onSubmit={decidir}>
          <p>La resolución está disponible en el seguimiento. Al cerrar el expediente, pasará a Archivados.</p>
          <label className="confirmacion">
            <input type="checkbox" checked={confirmado} onChange={evento => setConfirmado(evento.target.checked)}
              disabled={pendiente || desactualizado} />
            Confirmo el cierre del expediente resuelto.
          </label>
          <div><button className="button" type="submit" name="accion" value="cierre"
            disabled={!confirmado || pendiente || desactualizado}>Cerrar expediente</button></div>
        </form>}
        {expediente.estado === 'CERRADO' && <p>El expediente está en Archivados. Su historial y documentos siguen disponibles para consulta.</p>}
      </section>
      <section className="card" aria-labelledby="oficina-historial">
        <h2 id="oficina-historial">Historial</h2>
        <Historial movimientos={movimientos} />
      </section>
    </div>
    <Link className="back" to={expediente.estado === 'CERRADO' ? '/oficina?estado=CERRADO' : '/oficina'}>← Volver a la bandeja</Link>
  </>;
}
