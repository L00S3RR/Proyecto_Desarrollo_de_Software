import { useState } from 'react';
import { ErrorApi, useApi } from './api';
import { useSesion } from './sesion';

type TotalEstado = { estado: string; total: number };
type TotalOficina = { id: number; nombre: string; total: number };
type Oficina = { id: number; nombre: string };
type Reporte = {
  filtros: { desde: string; hasta: string; estado: string | null; oficinaId: number | null };
  global: boolean;
  oficinasDisponibles: Oficina[];
  estadosDisponibles: string[];
  total: number;
  cerrados: number;
  porEstado: TotalEstado[];
  porOficina: TotalOficina[];
};

export function Reportes() {
  const { cuenta } = useSesion();
  if (!cuenta || cuenta === 'cargando' || cuenta === 'error' || (cuenta.rol !== 'ADMINISTRADOR' && cuenta.rol !== 'OFICINA')) {
    return <p role="alert">No tienes acceso a los reportes.</p>;
  }
  return <ContenidoReportes />;
}

function ContenidoReportes() {
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [estado, setEstado] = useState('');
  const [oficinaId, setOficinaId] = useState('');
  const params = new URLSearchParams();
  if (desde) params.set('desde', desde);
  if (hasta) params.set('hasta', hasta);
  if (estado) params.set('estado', estado);
  if (oficinaId) params.set('oficinaId', oficinaId);
  const recurso = useApi<Reporte>('/api/reportes/tramites' + (params.size ? '?' + params.toString() : ''));

  return (
    <section aria-labelledby="reportes">
      <h1 id="reportes">Reportes de trámites</h1>
      <p className="intro">Agregados por estado y oficina en un rango de fechas.</p>
      <form className="filters" onSubmit={e => e.preventDefault()}>
        <label>Desde<input type="date" value={desde} onChange={e => setDesde(e.target.value)} /></label>
        <label>Hasta<input type="date" value={hasta} onChange={e => setHasta(e.target.value)} /></label>
        <label>Estado
          <select value={estado} onChange={e => setEstado(e.target.value)}>
            <option value="">Todos</option>
            {(recurso.state === 'ready' ? recurso.data.estadosDisponibles : []).map(e => (
              <option key={e} value={e}>{e}</option>
            ))}
          </select>
        </label>
        <label>Oficina
          <select value={oficinaId} onChange={e => setOficinaId(e.target.value)}>
            <option value="">Todas</option>
            {(recurso.state === 'ready' ? recurso.data.oficinasDisponibles : []).map(o => (
              <option key={o.id} value={o.id}>{o.nombre}</option>
            ))}
          </select>
        </label>
      </form>
      {recurso.state === 'loading' && <p role="status">Cargando reportes…</p>}
      {recurso.state === 'error' && <p role="alert">No se pudieron cargar los reportes.</p>}
      {recurso.state === 'ready' && <>
        <div className="mesa-indicadores">
          <div className="card"><span>Total</span><strong>{recurso.data.total}</strong></div>
          <div className="card"><span>Cerrados</span><strong>{recurso.data.cerrados}</strong></div>
        </div>
        <h2>Por estado</h2>
        <ul className="results">{recurso.data.porEstado.map(t => (
          <li className="card" key={t.estado}><strong>{t.estado}</strong> · {t.total}</li>
        ))}</ul>
        <h2>Por oficina</h2>
        <ul className="results">{recurso.data.porOficina.map(t => (
          <li className="card" key={t.id}><strong>{t.nombre}</strong> · {t.total}</li>
        ))}</ul>
      </>}
    </section>
  );
}
