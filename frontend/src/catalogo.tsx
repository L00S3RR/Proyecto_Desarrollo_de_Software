import { type FormEvent } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useApi } from './api';

interface Procedimiento {
  codigo: string;
  nombre: string;
  categoria: string;
  descripcion: string;
  oficina: string;
  costo: number | null;
  plazoDiasHabiles: number | null;
}

interface Requisito {
  id: number;
  nombre: string;
  descripcion: string;
  obligatorio: boolean;
  formatosPermitidos: string | null;
}

interface Categoria {
  codigo: string;
  nombre: string;
}

interface Resultado {
  elementos: Procedimiento[];
  pagina: number;
  haySiguiente: boolean;
}

interface Detalle {
  procedimiento: Procedimiento;
  requisitos: Requisito[];
}

const soles = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });

function conParametros(ruta: string, params: URLSearchParams) {
  return params.size ? ruta + '?' + params.toString() : ruta;
}

function Breadcrumb({ detalle = false }: { detalle?: boolean }) {
  return (
    <nav className="breadcrumb" aria-label="Ruta de navegación">
      <Link to="/">Inicio</Link><span aria-hidden="true">/</span>
      {detalle
        ? <><Link to="/catalogo">Catálogo TUPA</Link><span aria-hidden="true">/</span><span aria-current="page">Detalle</span></>
        : <span aria-current="page">Catálogo TUPA</span>}
    </nav>
  );
}

export function Catalogo() {
  const [params, setParams] = useSearchParams();
  const termino = params.get('q') ?? '';
  const categoria = params.get('categoria') ?? '';
  const resultado = useApi<Resultado>(conParametros('/api/procedimientos', params));
  const categorias = useApi<Categoria[]>('/api/procedimientos/categorias');

  function buscar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    const consulta = String(datos.get('q') ?? '').trim();
    const filtro = String(datos.get('categoria') ?? '');
    const siguientes = new URLSearchParams();
    if (consulta) siguientes.set('q', consulta);
    if (filtro) siguientes.set('categoria', filtro);
    setParams(siguientes);
  }

  function cambiarPagina(pagina: number) {
    const siguientes = new URLSearchParams(params);
    if (pagina === 0) siguientes.delete('pagina');
    else siguientes.set('pagina', String(pagina));
    setParams(siguientes);
  }

  return (
    <>
      <Breadcrumb />
      <h1>Catálogo de procedimientos</h1>
      <p className="intro">Consulta requisitos, costos y plazos antes de iniciar una solicitud.</p>
      <form className="filters" onSubmit={buscar} key={termino + '|' + categoria}>
        <label>
          Buscar procedimiento
          <input type="search" name="q" placeholder="Nombre o palabra clave" defaultValue={termino} maxLength={120} />
        </label>
        <label>
          Categoría
          <select name="categoria" defaultValue={categoria}>
            <option value="">Todas</option>
            {categoria && (categorias.state !== 'ready' || !categorias.data.some(item => item.codigo === categoria))
              && <option value={categoria}>{categoria}</option>}
            {categorias.state === 'ready' && categorias.data.map(item =>
              <option value={item.codigo} key={item.codigo}>{item.nombre}</option>,
            )}
          </select>
        </label>
        <button className="button" type="submit">Buscar</button>
      </form>
      {categorias.state === 'error' && <p role="status">No se pudieron cargar los filtros por categoría.</p>}
      {resultado.state === 'loading' && <p role="status">Cargando procedimientos…</p>}
      {resultado.state === 'error' && <p role="alert">No se pudo consultar el catálogo. Comprueba que el servidor esté disponible.</p>}
      {resultado.state === 'ready' && (
        <section aria-label="Resultados del catálogo">
          {resultado.data.elementos.length === 0
            ? <p className="card" role="status">No hay procedimientos para esta búsqueda. Prueba con otra palabra o categoría.</p>
            : <ul className="results">{resultado.data.elementos.map(item => (
                <li className="card result" key={item.codigo}>
                  <div>
                    <p className="eyebrow">{item.categoria} · {item.codigo}</p>
                    <h2>{item.nombre}</h2>
                    <p>{item.descripcion}</p>
                  </div>
                  <Link className="button button-outline" to={'/catalogo/' + encodeURIComponent(item.codigo)}
                    state={{ regreso: conParametros('/catalogo', params) }}
                    aria-label={'Ver detalle de ' + item.nombre}>Ver detalle</Link>
                </li>
              ))}</ul>
          }
          {(resultado.data.pagina > 0 || resultado.data.haySiguiente) && (
            <nav className="pagination" aria-label="Páginas de resultados">
              <button className="button button-outline" type="button" disabled={resultado.data.pagina === 0}
                onClick={() => cambiarPagina(resultado.data.pagina - 1)}>Anterior</button>
              <span>Página {resultado.data.pagina + 1}</span>
              <button className="button button-outline" type="button" disabled={!resultado.data.haySiguiente}
                onClick={() => cambiarPagina(resultado.data.pagina + 1)}>Siguiente</button>
            </nav>
          )}
        </section>
      )}
    </>
  );
}

export function FichaProcedimiento() {
  const { codigo = '' } = useParams();
  const { state } = useLocation();
  const regreso = state?.regreso ?? '/catalogo';
  const recurso = useApi<Detalle>('/api/procedimientos/' + encodeURIComponent(codigo));
  return (
    <>
      <Breadcrumb detalle />
      {recurso.state === 'loading' && <p role="status">Cargando ficha…</p>}
      {recurso.state === 'error' && (
        <>
          <h1>{recurso.status === 404 ? 'Procedimiento no disponible' : 'No se pudo cargar la ficha'}</h1>
          <p role="alert">{recurso.status === 404 ? 'Busca otro procedimiento en el catálogo.' : 'Vuelve al catálogo y reintenta la consulta.'}</p>
        </>
      )}
      {recurso.state === 'ready' && <ContenidoFicha detalle={recurso.data} />}
      <Link className="back" to={regreso}>← Volver al catálogo</Link>
    </>
  );
}

function ContenidoFicha({ detalle }: { detalle: Detalle }) {
  const { procedimiento, requisitos } = detalle;
  return (
    <>
      <p className="eyebrow">{procedimiento.categoria} · {procedimiento.codigo}</p>
      <h1>{procedimiento.nombre}</h1>
      <p className="intro">{procedimiento.descripcion}</p>
      <div className="detail-grid">
        <section className="card" aria-labelledby="requisitos">
          <h2 id="requisitos">Requisitos</h2>
          {requisitos.length === 0 ? <p>No hay requisitos publicados para este procedimiento.</p> : (
            <ol className="requirements">{requisitos.map(requisito => (
              <li key={requisito.id}>
                <h3>{requisito.nombre}</h3>
                <p>{requisito.descripcion}</p>
                <small>{requisito.obligatorio ? 'Obligatorio' : 'Opcional'}
                  {requisito.formatosPermitidos && ' · Formatos: ' + requisito.formatosPermitidos}</small>
              </li>
            ))}</ol>
          )}
        </section>
        <aside className="card" aria-labelledby="datos-ficha">
          <h2 id="datos-ficha">Información del procedimiento</h2>
          <dl>
            <dt>Costo</dt>
            <dd>{procedimiento.costo === null ? 'Por confirmar' : soles.format(procedimiento.costo)}</dd>
            <dt>Plazo</dt>
            <dd>{procedimiento.plazoDiasHabiles === null ? 'Por confirmar' : procedimiento.plazoDiasHabiles + (procedimiento.plazoDiasHabiles === 1 ? ' día hábil' : ' días hábiles')}</dd>
            <dt>Oficina responsable</dt>
            <dd>{procedimiento.oficina}</dd>
          </dl>
          <Link className="button" to={'/mis-tramites/nuevo?procedimiento=' + encodeURIComponent(procedimiento.codigo)}>
            Iniciar trámite
          </Link>
        </aside>
      </div>
    </>
  );
}
