import { type FormEvent, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { modificar, useApi } from './api';
import { EstadoOperacion } from './administracion';
import { useOperacion } from './operaciones';

type Opcion = { id: number; nombre: string };
type Resumen = Opcion & { codigo: string; publicado: boolean; version: number };
type Ficha = Resumen & { descripcion: string; categoriaId: number; oficinaId: number; costo: number | null; plazoDiasHabiles: number | null };
type Requisito = { nombre: string; descripcion: string; obligatorio: boolean; formatosPermitidos: string | null };
type Detalle = { ficha: Ficha; requisitos: Requisito[] };
type Fila = Requisito & { clave: number };

export function CatalogoAdmin() {
  const [revision, setRevision] = useState(0);
  const [revisionFicha, setRevisionFicha] = useState(0);
  const [categoriasCreadas, setCategoriasCreadas] = useState<Opcion[]>([]);
  const [seleccion, seleccionar] = useState<number | 'nuevo'>();
  const [aviso, setAviso] = useState('');
  const catalogo = useApi<Resumen[]>('/api/admin/catalogo/procedimientos', revision);
  const categorias = useApi<Opcion[]>('/api/admin/catalogo/categorias');
  const oficinas = useApi<Opcion[]>('/api/admin/oficinas');
  const opciones = categorias.state === 'ready'
    ? [...categorias.data, ...categoriasCreadas.filter(nueva => !categorias.data.some(item => item.id === nueva.id))] : [];

  function guardado(detalle?: Detalle) {
    if (detalle) {
      seleccionar(detalle.ficha.id);
      setAviso('Se guardó la versión ' + detalle.ficha.version + ' del procedimiento.');
      setRevisionFicha(valor => valor + 1);
    }
    setRevision(valor => valor + 1);
  }

  return <>
    <Link to="/administracion">← Administración</Link>
    <h1>Mantenimiento del catálogo</h1>
    <p className="intro">Cada edición crea una ficha nueva. Los expedientes presentados conservan la versión original.</p>
    {aviso && <p role="status">{aviso}</p>}
    <div className="admin-catalogo">
      <section className="card">
        <button type="button" className="button" onClick={() => { seleccionar('nuevo'); setAviso(''); }}>Nuevo procedimiento</button>
        {catalogo.state === 'loading' && <p role="status">Cargando procedimientos…</p>}
        {catalogo.state === 'error' && <p role="alert">No se pudo cargar el catálogo.</p>}
        {catalogo.state === 'ready' && <ul className="review-list">
          {catalogo.data.map(item => <li key={item.id}>
            <button className="link-button" type="button" aria-pressed={seleccion === item.id}
              onClick={() => { seleccionar(item.id); setAviso(''); }}>{item.codigo} · {item.nombre}</button>
            <span>Versión {item.version} · {item.publicado ? 'Publicado' : 'Retirado'}</span>
          </li>)}
        </ul>}
        <NuevaCategoria alCrear={categoria => setCategoriasCreadas(anteriores => [...anteriores, categoria])} />
      </section>
      {seleccion !== undefined && <>
        {categorias.state === 'loading' || oficinas.state === 'loading' ? <p role="status">Cargando categorías y oficinas…</p>
          : categorias.state !== 'ready' || oficinas.state !== 'ready' ? <p role="alert">No se pudieron cargar las opciones.</p>
          : seleccion === 'nuevo' ? <EditorFicha key="nueva" categorias={opciones} oficinas={oficinas.data} guardado={guardado} />
          : <CargaFicha key={seleccion} id={seleccion} revision={revisionFicha} categorias={opciones} oficinas={oficinas.data} guardado={guardado} />}
      </>}
    </div>
  </>;
}

function NuevaCategoria({ alCrear }: { alCrear: (categoria: Opcion) => void }) {
  const operacion = useOperacion();
  function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    void operacion.ejecutar(async () => {
      const categoria = await modificar<Opcion>('/api/admin/catalogo/categorias', 'POST', {
        codigo: String(datos.get('codigo') ?? '').trim(), nombre: String(datos.get('nombre') ?? '').trim(),
      });
      formulario.reset();
      alCrear(categoria);
    }, 'Categoría guardada.');
  }
  return <details className="ayuda-formulario">
    <summary>Nueva categoría</summary>
    <form className="formulario" onSubmit={guardar}>
      <label>Código de categoría<input name="codigo" pattern="[A-Za-z0-9\-]+" maxLength={40} required /></label>
      <label>Nombre de categoría<input name="nombre" maxLength={100} required /></label>
      <EstadoOperacion {...operacion} />
      <div><button className="button button-outline" disabled={operacion.pendiente}>Guardar categoría</button></div>
    </form>
  </details>;
}

type OpcionesEditor = { categorias: Opcion[]; oficinas: Opcion[]; guardado: (detalle?: Detalle) => void };

function CargaFicha({ id, revision, ...opciones }: OpcionesEditor & { id: number; revision: number }) {
  const detalle = useApi<Detalle>('/api/admin/catalogo/procedimientos/' + id, revision);
  if (detalle.state === 'loading') return <p role="status">Cargando ficha…</p>;
  if (detalle.state === 'error') return <p role="alert">No se pudo abrir esa ficha.</p>;
  return <EditorFicha key={detalle.data.ficha.version} anterior={detalle.data} {...opciones} />;
}

function EditorFicha({ anterior, categorias, oficinas, guardado }: OpcionesEditor & { anterior?: Detalle }) {
  const ficha = anterior?.ficha;
  const [publicado, setPublicado] = useState(ficha?.publicado ?? false);
  const [requisitos, setRequisitos] = useState<Fila[]>(() =>
    (anterior?.requisitos ?? []).map((requisito, clave) => ({ ...requisito, clave })));
  const siguiente = useRef(requisitos.length);
  const operacion = useOperacion();
  const disponible = Boolean(categorias.length && oficinas.length);

  function editar(clave: number, cambio: Partial<Requisito>) {
    setRequisitos(filas => filas.map(fila => fila.clave === clave ? { ...fila, ...cambio } : fila));
  }

  function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const texto = (nombre: string) => String(datos.get(nombre) ?? '').trim();
    const opcional = (nombre: string) => texto(nombre) ? Number(texto(nombre)) : null;
    const requeridos = requisitos.map(requisito => ({
      nombre: requisito.nombre.trim(), descripcion: requisito.descripcion.trim(), obligatorio: requisito.obligatorio,
      formatos: (requisito.formatosPermitidos ?? 'PDF, JPG').split(',').map(valor => valor.trim().replace('JPEG', 'JPG')).filter(Boolean),
    }));
    if (!texto('nombre') || !texto('descripcion') || requeridos.some(item => !item.nombre || !item.descripcion || !item.formatos.length)) {
      operacion.setError('Completa la ficha y selecciona al menos un formato por requisito.');
      return;
    }
    const nuevaFicha = { nombre: texto('nombre'), descripcion: texto('descripcion'), categoriaId: Number(texto('categoria')),
      oficinaId: Number(texto('oficina')), costo: opcional('costo'), plazoDiasHabiles: opcional('plazo'), requisitos: requeridos };
    void operacion.ejecutar(async () => {
      const detalle = await modificar<Detalle>('/api/admin/catalogo/procedimientos' + (ficha ? '/' + ficha.id + '/version' : ''),
        ficha ? 'PUT' : 'POST', ficha ? { version: ficha.version, ficha: nuevaFicha } : { codigo: texto('codigo'), ficha: nuevaFicha });
      guardado(detalle);
    }, 'Ficha guardada.');
  }

  return <section className="card">
    <h2>{ficha ? 'Editar ' + ficha.codigo : 'Nuevo procedimiento'}</h2>
    {ficha && <div className="form-actions">
      <p>Versión {ficha.version} · {publicado ? 'Publicado' : 'Retirado'}</p>
      <button className="button button-outline" type="button" disabled={operacion.pendiente} onClick={() => {
        void operacion.ejecutar(async () => {
          await modificar('/api/admin/catalogo/procedimientos/' + ficha.id + '/visibilidad', 'PUT', { publicado: !publicado });
          setPublicado(!publicado);
          guardado();
        }, 'Visibilidad actualizada.');
      }}>{publicado ? 'Retirar del catálogo' : 'Volver a publicar'}</button>
    </div>}
    {!disponible && <p role="status">Registra una categoría y una oficina para guardar la ficha.</p>}
    <form className="formulario" onSubmit={guardar}>
      {!ficha && <label>Código del procedimiento<input name="codigo" required maxLength={40} pattern="[A-Za-z0-9\-]+" /></label>}
      <label>Nombre del procedimiento<input name="nombre" required maxLength={180} defaultValue={ficha?.nombre} /></label>
      <label>Descripción del procedimiento<textarea name="descripcion" required maxLength={1000} rows={4} defaultValue={ficha?.descripcion} /></label>
      <div className="review-grid">
        <div><label htmlFor="categoria-ficha">Categoría</label><select id="categoria-ficha" required name="categoria" defaultValue={ficha?.categoriaId ?? ''}>
          <option value="">Seleccionar categoría</option>{categorias.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}
        </select></div>
        <div><label htmlFor="oficina-ficha">Oficina responsable</label><select id="oficina-ficha" required name="oficina" defaultValue={ficha?.oficinaId ?? ''}>
          <option value="">Seleccionar oficina</option>{oficinas.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}
        </select></div>
        <label>Costo en soles<input name="costo" type="number" min={0} max={99999999.99} step="0.01" defaultValue={ficha?.costo ?? ''} /></label>
        <label>Plazo en días hábiles<input name="plazo" type="number" min={1} step={1} defaultValue={ficha?.plazoDiasHabiles ?? ''} /></label>
      </div>
      <h3>Requisitos</h3>
      {requisitos.map((item, indice) => <fieldset className="requisitos-observacion formulario" key={item.clave}>
        <legend>Requisito {indice + 1}</legend>
        <label>Nombre del requisito<input required value={item.nombre} maxLength={160}
          onChange={evento => editar(item.clave, { nombre: evento.target.value })} /></label>
        <label>Descripción del requisito<textarea required value={item.descripcion} maxLength={1000}
          onChange={evento => editar(item.clave, { descripcion: evento.target.value })} /></label>
        <div className="form-actions">
          <label className="confirmacion"><input type="checkbox" checked={item.obligatorio}
            onChange={evento => editar(item.clave, { obligatorio: evento.target.checked })} /> Obligatorio</label>
          {(['PDF', 'JPG'] as const).map(formato => {
            const elegidos = (item.formatosPermitidos ?? 'PDF, JPG').split(',').map(valor => valor.trim().replace('JPEG', 'JPG'));
            return <label className="confirmacion" key={formato}><input type="checkbox" checked={elegidos.includes(formato)} onChange={evento => {
              const valores = new Set(elegidos.filter(Boolean));
              if (evento.target.checked) valores.add(formato);
              else valores.delete(formato);
              editar(item.clave, { formatosPermitidos: [...valores].join(', ') });
            }} /> {formato}</label>;
          })}
          <button className="link-button" type="button" onClick={() => setRequisitos(filas => filas.filter(fila => fila.clave !== item.clave))}
            aria-label={'Quitar requisito ' + (indice + 1)}>Quitar</button>
        </div>
      </fieldset>)}
      <EstadoOperacion {...operacion} />
      <div className="form-actions">
        <button className="button button-outline" type="button" disabled={requisitos.length >= 40}
          onClick={() => {
            const clave = siguiente.current++;
            setRequisitos(filas => [...filas, { clave, nombre: '', descripcion: '', obligatorio: true, formatosPermitidos: 'PDF' }]);
          }}>Agregar requisito</button>
        <button className="button" type="submit" disabled={!disponible || operacion.pendiente}>{ficha ? 'Guardar nueva versión' : 'Publicar procedimiento'}</button>
      </div>
    </form>
  </section>;
}
