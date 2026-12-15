import { type FormEvent, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApi } from './api';
import { etiquetaEstado } from './seguimiento';

type Filtros = { desde: string; hasta: string; estado: string | null; oficinaId: number | null };
type Oficina = { id: number; nombre: string };
type Reporte = {
  filtros: Filtros;
  global: boolean;
  oficinasDisponibles: Oficina[];
  estadosDisponibles: string[];
  total: number;
  cerrados: number;
  porEstado: { estado: string; total: number }[];
  porOficina: { id: number; nombre: string; total: number }[];
};

const numero = new Intl.NumberFormat('es-PE');

export function ReportesTramites() {
  const [params, setParams] = useSearchParams();
  const [error, setError] = useState('');
  const consulta = params.toString();
  const recurso = useApi<Reporte>('/api/reportes/tramites' + (consulta ? '?' + consulta : ''));

  function filtrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const desde = String(datos.get('desde') ?? '');
    const hasta = String(datos.get('hasta') ?? '');
    if (desde > hasta) {
      setError('La fecha inicial debe ser anterior o igual a la fecha final.');
      return;
    }
    setError('');
    const siguientes = new URLSearchParams({ desde, hasta });
    for (const campo of ['estado', 'oficinaId']) {
      const valor = datos.get(campo);
      if (typeof valor === 'string' && valor) siguientes.set(campo, valor);
    }
    setParams(siguientes);
  }

  function restablecer() {
    setError('');
    setParams({});
  }

  return <section aria-labelledby="titulo-reportes">
    <h1 id="titulo-reportes">Reportes de trámites</h1>
    <p className="intro">El periodo usa la fecha de presentación en Lima e incluye ambas fechas. El estado y la oficina corresponden a la asignación actual.</p>
    {recurso.state === 'loading' && <p role="status">Cargando reporte…</p>}
    {recurso.state === 'error' && <div className="card">
      <p role="alert">{recurso.status === 400 ? 'El periodo o los filtros indicados no son válidos.'
        : recurso.status === 403 ? 'El filtro de oficina está fuera del alcance de tu cuenta.'
        : 'No se pudo cargar el reporte. Comprueba tu sesión o recarga la página.'}</p>
      {consulta && <button className="button button-outline" type="button" onClick={restablecer}>Restablecer filtros</button>}
    </div>}
    {recurso.state === 'ready' && <>
      {!recurso.data.global && <p>Oficina: <strong>{recurso.data.oficinasDisponibles[0]?.nombre}</strong></p>}
      <form className="card reporte-filtros" onSubmit={filtrar} key={consulta}>
        <div>
          <label htmlFor="reporte-desde">Desde</label>
          <input id="reporte-desde" name="desde" type="date" defaultValue={recurso.data.filtros.desde} required />
        </div>
        <div>
          <label htmlFor="reporte-hasta">Hasta</label>
          <input id="reporte-hasta" name="hasta" type="date" defaultValue={recurso.data.filtros.hasta} required />
        </div>
        <div>
          <label htmlFor="reporte-estado">Estado</label>
          <select id="reporte-estado" name="estado" defaultValue={recurso.data.filtros.estado ?? ''}>
            <option value="">Todos los estados</option>
            {recurso.data.estadosDisponibles.map(estado => <option key={estado} value={estado}>{etiquetaEstado(estado)}</option>)}
          </select>
        </div>
        {recurso.data.global && <div>
          <label htmlFor="reporte-oficina">Oficina</label>
          <select id="reporte-oficina" name="oficinaId" defaultValue={recurso.data.filtros.oficinaId ?? ''}>
            <option value="">Todas las oficinas</option>
            <option value="0">Sin oficina asignada</option>
            {recurso.data.oficinasDisponibles.map(oficina => <option key={oficina.id} value={oficina.id}>{oficina.nombre}</option>)}
          </select>
        </div>}
        {error && <p role="alert">{error}</p>}
        <div className="form-actions reporte-acciones">
          <button className="button" type="submit">Aplicar filtros</button>
          <button className="link-button" type="button" onClick={restablecer}>Restablecer filtros</button>
        </div>
      </form>
      <Indicadores reporte={recurso.data} />
    </>}
  </section>;
}

function Indicadores({ reporte }: { reporte: Reporte }) {
  return <>
    <div className="mesa-indicadores oficina-indicadores reporte-indicadores" aria-label="Totales del reporte">
      <div className="card"><span>Expedientes</span><strong>{numero.format(reporte.total)}</strong></div>
      <div className="card"><span>Activos</span><strong>{numero.format(reporte.total - reporte.cerrados)}</strong></div>
      <div className="card"><span>Cerrados</span><strong>{numero.format(reporte.cerrados)}</strong></div>
    </div>
    {reporte.total === 0 ? <p className="card" role="status">No hay expedientes para los filtros seleccionados.</p> :
      <div className="review-grid">
        <Distribucion titulo="Expedientes por estado" columna="Estado" total={reporte.total}
          filas={reporte.porEstado.map(item => ({ clave: item.estado, nombre: etiquetaEstado(item.estado), cantidad: item.total }))} />
        <Distribucion titulo="Expedientes por oficina" columna="Oficina" total={reporte.total}
          filas={reporte.porOficina.map(item => ({ clave: item.id, nombre: item.nombre, cantidad: item.total }))} />
      </div>}
  </>;
}

function Distribucion({ titulo, columna, total, filas }: {
  titulo: string; columna: string; total: number;
  filas: { clave: string | number; nombre: string; cantidad: number }[];
}) {
  return <div className="card">
    <table className="tabla-reporte">
      <caption>{titulo}</caption>
      <thead><tr><th scope="col">{columna}</th><th scope="col">Total</th></tr></thead>
      <tbody>
        {filas.map(fila => <tr key={fila.clave}>
          <th scope="row">
            {fila.nombre}
            <div className="reporte-barra" aria-hidden="true">
              <span style={{ width: (100 * fila.cantidad / total) + '%' }} />
            </div>
          </th>
          <td>{numero.format(fila.cantidad)}</td>
        </tr>)}
      </tbody>
    </table>
  </div>;
}
