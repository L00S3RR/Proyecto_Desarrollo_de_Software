import { type FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorApi, modificar, useApi } from './api';
import { etiquetaEstado, Historial } from './seguimiento';
import { DatosExpediente, DocumentosExpediente, ListaExpedientes, type Detalle, type Fila } from './atencion';

type Oficina = { id: number; nombre: string };

export function BandejaMesa() {
  const recurso = useApi<Fila[]>('/api/mesa/tramites');
  const [filtro, setFiltro] = useState('');
  const filas = recurso.state === 'ready' ? recurso.data : [];
  const visibles = filtro ? filas.filter(fila => fila.estado === filtro) : filas;
  return (
    <section aria-labelledby="bandeja">
      <h1 id="bandeja">Bandeja de solicitudes</h1>
      <p className="intro">Recibe los expedientes presentados y deriva los que ya fueron recibidos.</p>
      {recurso.state === 'loading' && <p role="status">Cargando expedientes…</p>}
      {recurso.state === 'error' && <p role="alert">No se pudo cargar la bandeja. Comprueba tu sesión o recarga la página.</p>}
      {recurso.state === 'ready' && <>
        <div className="mesa-indicadores">
          <div className="card"><span>Por recibir</span><strong>{filas.filter(fila => fila.estado === 'PRESENTADO').length}</strong></div>
          <div className="card"><span>Por derivar</span><strong>{filas.filter(fila => fila.estado === 'RECIBIDO').length}</strong></div>
        </div>
        <label className="mesa-filtro">Estado
          <select value={filtro} onChange={evento => setFiltro(evento.target.value)}>
            <option value="">Todos los pendientes</option>
            <option value="PRESENTADO">Presentados</option>
            <option value="RECIBIDO">Recibidos</option>
          </select>
        </label>
        <ListaExpedientes filas={visibles} base="/mesa-de-partes" />
      </>}
    </section>
  );
}

export function DetalleMesa() {
  const { id = '' } = useParams();
  const ruta = '/api/mesa/tramites/' + encodeURIComponent(id);
  const recurso = useApi<Detalle>(ruta);
  return <>
    <nav className="breadcrumb" aria-label="Ruta de navegación">
      <Link to="/mesa-de-partes">Bandeja de solicitudes</Link><span aria-hidden="true">/</span>
      <span aria-current="page">Expediente</span>
    </nav>
    {recurso.state === 'loading' && <p role="status">Cargando expediente…</p>}
    {recurso.state === 'error' && <p role="alert">El expediente no está disponible en mesa de partes.</p>}
    {recurso.state === 'ready' && <ExpedienteMesa key={id} inicial={recurso.data} ruta={ruta} />}
  </>;
}

function ExpedienteMesa({ inicial, ruta }: { inicial: Detalle; ruta: string }) {
  const [detalle, setDetalle] = useState(inicial);
  const [pendiente, setPendiente] = useState(false);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');
  const [desactualizado, setDesactualizado] = useState(false);
  const { expediente, documentos, movimientos } = detalle;

  async function operar(accion: 'recepcion' | 'derivaciones', oficinaId?: number) {
    setPendiente(true);
    setError('');
    setAviso('');
    try {
      const actualizado = await modificar<Detalle>(ruta + '/' + accion, 'POST', { revision: expediente.revision, oficinaId });
      setDetalle(actualizado);
      setAviso(accion === 'recepcion' ? 'Expediente recibido.' : 'Expediente derivado.');
    } catch (fallo) {
      const status = fallo instanceof ErrorApi ? fallo.status : undefined;
      if (status === 409) {
        setDesactualizado(true);
        setError('El expediente cambió. Recarga el detalle para ver su estado actual.');
      } else {
        setError(status === 404 ? 'El expediente o la oficina elegida ya no está disponible.'
          : 'No se pudo completar la acción. Comprueba tu sesión o vuelve a intentarlo.');
      }
    } finally {
      setPendiente(false);
    }
  }

  return (
    <>
      <p className="eyebrow">{expediente.numeroExpediente} · {etiquetaEstado(expediente.estado)}</p>
      <h1>{expediente.asunto}</h1>
      <p className="intro">{expediente.procedimientoNombre}</p>
      <div className="review-grid">
        <DatosExpediente expediente={expediente} mostrarSugerida />
        <DocumentosExpediente documentos={documentos} ruta={ruta} />
        <section className="card" aria-labelledby="mesa-atencion">
          <h2 id="mesa-atencion">Atención del expediente</h2>
          {aviso && <p role="status">{aviso}</p>}
          {error && <p role="alert">{error}</p>}
          {desactualizado && <button className="link-button" type="button" onClick={() => window.location.reload()}>Recargar expediente</button>}
          {expediente.estado === 'PRESENTADO' && <button className="button" type="button"
            disabled={pendiente || desactualizado} onClick={() => void operar('recepcion')}>Recibir expediente</button>}
          {expediente.estado === 'RECIBIDO' && <FormularioDerivacion sugerida={expediente.oficinaSugeridaId}
            bloqueado={pendiente || desactualizado} derivar={id => void operar('derivaciones', id)} />}
          {expediente.estado === 'EN_REVISION' && <p>Oficina asignada: <strong>{expediente.oficinaActual}</strong>.</p>}
        </section>
        <section className="card" aria-labelledby="mesa-historial">
          <h2 id="mesa-historial">Historial</h2>
          <Historial movimientos={movimientos} />
        </section>
      </div>
      <Link className="back" to="/mesa-de-partes">← Volver a la bandeja</Link>
    </>
  );
}

function FormularioDerivacion({ sugerida, bloqueado, derivar }: { sugerida: number; bloqueado: boolean; derivar: (id: number) => void }) {
  const oficinas = useApi<Oficina[]>('/api/mesa/oficinas');

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const oficina = new FormData(evento.currentTarget).get('oficina');
    if (oficina) derivar(Number(oficina));
  }

  if (oficinas.state === 'loading') return <p role="status">Cargando oficinas…</p>;
  if (oficinas.state === 'error') return <p role="alert">No se pudieron cargar las oficinas.</p>;
  return <form className="formulario" onSubmit={enviar}>
    <label>Oficina de destino
      <select name="oficina" defaultValue={oficinas.data.some(oficina => oficina.id === sugerida) ? sugerida : ''} required>
        <option value="">Seleccionar oficina</option>
        {oficinas.data.map(oficina => <option value={oficina.id} key={oficina.id}>{oficina.nombre}</option>)}
      </select>
    </label>
    <div><button className="button" type="submit" disabled={bloqueado}>Derivar expediente</button></div>
  </form>;
}
