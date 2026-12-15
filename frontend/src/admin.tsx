import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorApi, modificar, useApi } from './api';

type Procedimiento = {
  id: number; codigo: string; nombre: string; categoria: string; oficina: string;
  costo: number; plazoDiasHabiles: number; version: number; vigenteDesde: string;
};
type Opcion = { id: number; nombre: string };
type Categoria = { id: number; codigo: string; nombre: string };
type Oficina = { id: number; codigo: string; nombre: string };
type Usuario = { id: number; correo: string; nombre: string; rol: string; oficinaId: number | null; oficina: string | null; habilitada: boolean };
type Requisito = { id: number; nombre: string; descripcion: string; obligatorio: boolean; formatosPermitidos: string | null; orden: number };

export function PanelAdmin() {
  const [seccion, setSeccion] = useState<'procedimientos' | 'categorias' | 'oficinas' | 'usuarios' | 'requisitos' | 'reportes'>('procedimientos');
  return (
    <section aria-labelledby="admin">
      <h1 id="admin">Administración</h1>
      <p className="intro">Mantenimiento del catálogo TUPA, cuentas y reportes.</p>
      <div className="form-actions vistas-expedientes" role="tablist" aria-label="Secciones de administración">
        {(['procedimientos', 'categorias', 'oficinas', 'usuarios', 'requisitos', 'reportes'] as const).map(op => (
          <button key={op} type="button" role="tab" aria-selected={seccion === op}
            className={seccion === op ? 'button' : 'button button-outline'} onClick={() => setSeccion(op)}>
            {op[0].toUpperCase() + op.slice(1)}
          </button>
        ))}
      </div>
      {seccion === 'procedimientos' && <AdminProcedimientos />}
      {seccion === 'categorias' && <AdminCategorias />}
      {seccion === 'oficinas' && <AdminOficinas />}
      {seccion === 'usuarios' && <AdminUsuarios />}
      {seccion === 'requisitos' && <AdminRequisitos />}
      {seccion === 'reportes' && <EnlaceReportes />}
    </section>
  );
}

function EnlaceReportes() {
  return <p className="card">Los reportes están disponibles en <Link to="/reportes">Reportes</Link> (rol administrador u oficina).</p>;
}

function AdminProcedimientos() {
  const [revision, setRevision] = useState(0);
  const lista = useApi<Procedimiento[]>('/api/admin/procedimientos', revision);
  const categorias = useApi<Opcion[]>('/api/admin/procedimientos/categorias');
  const oficinas = useApi<Opcion[]>('/api/admin/procedimientos/oficinas');
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [versionPara, setVersionPara] = useState<Procedimiento | null>(null);

  async function crear(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    setMensaje(''); setError('');
    try {
      await modificar('/api/admin/procedimientos', 'POST', {
        codigo: String(datos.get('codigo') ?? '').trim(),
        categoriaId: Number(datos.get('categoriaId')),
        oficinaId: Number(datos.get('oficinaId')),
        nombre: String(datos.get('nombre') ?? '').trim(),
        descripcion: String(datos.get('descripcion') ?? '').trim(),
        costo: Number(datos.get('costo')),
        plazoDiasHabiles: Number(datos.get('plazoDiasHabiles')),
      });
      formulario.reset();
      setMensaje('Procedimiento creado.');
      setRevision(r => r + 1);
    } catch (fallo) {
      setError(fallo instanceof ErrorApi && fallo.status === 409 ? 'El código ya existe.' : 'No se pudo crear el procedimiento.');
    }
  }

  async function crearVersion(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!versionPara) return;
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    setMensaje(''); setError('');
    try {
      await modificar('/api/admin/procedimientos/' + versionPara.id + '/version', 'POST', {
        categoriaId: Number(datos.get('categoriaId')),
        oficinaId: Number(datos.get('oficinaId')),
        nombre: String(datos.get('nombre') ?? '').trim(),
        descripcion: String(datos.get('descripcion') ?? '').trim(),
        costo: Number(datos.get('costo')),
        plazoDiasHabiles: Number(datos.get('plazoDiasHabiles')),
      });
      setMensaje('Nueva versión creada.');
      setVersionPara(null);
      setRevision(r => r + 1);
    } catch {
      setError('No se pudo crear la nueva versión.');
    }
  }

  return <>
    <h2>Procedimientos</h2>
    {mensaje && <p role="status">{mensaje}</p>}
    {error && <p role="alert">{error}</p>}
    {lista.state === 'loading' && <p role="status">Cargando…</p>}
    {lista.state === 'error' && <p role="alert">No se pudo cargar la lista.</p>}
    {lista.state === 'ready' && <ul className="results">{lista.data.map(p => (
      <li className="card result" key={p.id}>
        <div>
          <p className="eyebrow">{p.codigo} · v{p.version} · {p.categoria}</p>
          <h3>{p.nombre}</h3>
          <p>{p.oficina} · S/ {p.costo} · {p.plazoDiasHabiles} días</p>
        </div>
        <div className="form-actions">
          <button className="button button-outline" type="button"
            onClick={() => setVersionPara(p)}>Nueva versión</button>
        </div>
      </li>
    ))}</ul>}
    {versionPara && <form className="card formulario" onSubmit={crearVersion} key={versionPara.id}>
      <h3>Nueva versión de {versionPara.codigo}</h3>
      <label>Nombre<input name="nombre" defaultValue={versionPara.nombre} required maxLength={180} /></label>
      <label>Descripción<textarea name="descripcion" defaultValue={versionPara.nombre} required maxLength={1000} rows={3} /></label>
      <label>Categoría
        <select name="categoriaId" defaultValue={''} required>
          <option value="">Seleccionar</option>
          {categorias.state === 'ready' && categorias.data.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </label>
      <label>Oficina
        <select name="oficinaId" defaultValue={''} required>
          <option value="">Seleccionar</option>
          {oficinas.state === 'ready' && oficinas.data.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}
        </select>
      </label>
      <label>Costo (S/)<input name="costo" type="number" step="0.01" min="0" defaultValue={versionPara.costo} required /></label>
      <label>Plazo (días hábiles)<input name="plazoDiasHabiles" type="number" min="1" defaultValue={versionPara.plazoDiasHabiles} required /></label>
      <div className="form-actions">
        <button className="button" type="submit">Crear versión</button>
        <button className="button button-outline" type="button" onClick={() => setVersionPara(null)}>Cancelar</button>
      </div>
    </form>}
    <h3>Crear procedimiento</h3>
    <form className="card formulario" onSubmit={crear}>
      <label>Código<input name="codigo" required maxLength={40} /></label>
      <label>Nombre<input name="nombre" required maxLength={180} /></label>
      <label>Descripción<textarea name="descripcion" required maxLength={1000} rows={3} /></label>
      <label>Categoría
        <select name="categoriaId" required>
          <option value="">Seleccionar</option>
          {categorias.state === 'ready' && categorias.data.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </label>
      <label>Oficina
        <select name="oficinaId" required>
          <option value="">Seleccionar</option>
          {oficinas.state === 'ready' && oficinas.data.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}
        </select>
      </label>
      <label>Costo (S/)<input name="costo" type="number" step="0.01" min="0" required /></label>
      <label>Plazo (días hábiles)<input name="plazoDiasHabiles" type="number" min="1" required /></label>
      <div className="form-actions"><button className="button" type="submit">Crear</button></div>
    </form>
  </>;
}

function AdminCategorias() {
  const [revision, setRevision] = useState(0);
  const lista = useApi<Categoria[]>('/api/admin/categorias', revision);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  async function crear(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    setMensaje(''); setError('');
    try {
      await modificar('/api/admin/categorias', 'POST', {
        codigo: String(datos.get('codigo') ?? '').trim(),
        nombre: String(datos.get('nombre') ?? '').trim(),
      });
      formulario.reset();
      setMensaje('Categoría creada.');
      setRevision(r => r + 1);
    } catch {
      setError('No se pudo crear la categoría.');
    }
  }

  return <>
    <h2>Categorías</h2>
    {mensaje && <p role="status">{mensaje}</p>}
    {error && <p role="alert">{error}</p>}
    {lista.state === 'ready' && <ul className="results">{lista.data.map(c => (
      <li className="card" key={c.id}><strong>{c.codigo}</strong> · {c.nombre}</li>
    ))}</ul>}
    <form className="card formulario" onSubmit={crear}>
      <label>Código<input name="codigo" required maxLength={40} /></label>
      <label>Nombre<input name="nombre" required maxLength={100} /></label>
      <div className="form-actions"><button className="button" type="submit">Crear</button></div>
    </form>
  </>;
}

function AdminOficinas() {
  const [revision, setRevision] = useState(0);
  const lista = useApi<Oficina[]>('/api/admin/oficinas', revision);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  async function crear(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    setMensaje(''); setError('');
    try {
      await modificar('/api/admin/oficinas', 'POST', {
        nombre: String(datos.get('nombre') ?? '').trim(),
      });
      formulario.reset();
      setMensaje('Oficina creada.');
      setRevision(r => r + 1);
    } catch {
      setError('No se pudo crear la oficina.');
    }
  }

  return <>
    <h2>Oficinas</h2>
    {mensaje && <p role="status">{mensaje}</p>}
    {error && <p role="alert">{error}</p>}
    {lista.state === 'ready' && <ul className="results">{lista.data.map(o => (
      <li className="card" key={o.id}>{o.nombre}</li>
    ))}</ul>}
    <form className="card formulario" onSubmit={crear}>
      <label>Nombre<input name="nombre" required maxLength={150} /></label>
      <div className="form-actions"><button className="button" type="submit">Crear</button></div>
    </form>
  </>;
}

function AdminUsuarios() {
  const [revision, setRevision] = useState(0);
  const lista = useApi<Usuario[]>('/api/admin/usuarios', revision);
  const oficinas = useApi<Oficina[]>('/api/admin/oficinas');
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  async function crear(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    const rol = String(datos.get('rol') ?? '');
    const oficinaId = rol === 'OFICINA' ? Number(datos.get('oficinaId')) : undefined;
    setMensaje(''); setError('');
    try {
      await modificar('/api/admin/usuarios', 'POST', {
        correo: String(datos.get('correo') ?? '').trim(),
        nombre: String(datos.get('nombre') ?? '').trim(),
        clave: String(datos.get('clave') ?? ''),
        rol,
        oficinaId,
      });
      formulario.reset();
      setMensaje('Usuario creado.');
      setRevision(r => r + 1);
    } catch (fallo) {
      setError(fallo instanceof ErrorApi && fallo.status === 409 ? 'Correo duplicado.' : 'No se pudo crear el usuario.');
    }
  }

  async function cambiarHabilitacion(u: Usuario) {
    setMensaje(''); setError('');
    try {
      await modificar('/api/admin/usuarios/' + u.id + '/habilitacion?habilitada=' + (!u.habilitada), 'PUT', {});
      setMensaje(u.habilitada ? 'Usuario inhabilitado.' : 'Usuario habilitado.');
      setRevision(r => r + 1);
    } catch {
      setError('No se pudo cambiar el estado.');
    }
  }

  async function cambiarClave(u: Usuario) {
    const nueva = window.prompt('Nueva contraseña (12-72 caracteres):');
    if (!nueva) return;
    setMensaje(''); setError('');
    try {
      await modificar('/api/admin/usuarios/' + u.id + '/clave', 'PUT', { clave: nueva });
      setMensaje('Contraseña actualizada.');
    } catch {
      setError('No se pudo actualizar la contraseña (¿12-72 caracteres?).');
    }
  }

  return <>
    <h2>Usuarios</h2>
    {mensaje && <p role="status">{mensaje}</p>}
    {error && <p role="alert">{error}</p>}
    {lista.state === 'ready' && <ul className="results">{lista.data.map(u => (
      <li className="card result" key={u.id}>
        <div>
          <strong>{u.correo}</strong> · {u.nombre} · {u.rol} {u.oficina ? '(' + u.oficina + ')' : ''} · {u.habilitada ? 'Activa' : 'Inhabilitada'}
        </div>
        <div className="form-actions">
          <button className="button button-outline" type="button" onClick={() => void cambiarHabilitacion(u)}>
            {u.habilitada ? 'Inhabilitar' : 'Habilitar'}
          </button>
          <button className="button button-outline" type="button" onClick={() => void cambiarClave(u)}>
            Cambiar clave
          </button>
        </div>
      </li>
    ))}</ul>}
    <form className="card formulario" onSubmit={crear}>
      <label>Correo<input name="correo" type="email" required maxLength={254} /></label>
      <label>Nombre<input name="nombre" required maxLength={120} /></label>
      <label>Clave (12-72)<input name="clave" type="password" minLength={12} maxLength={72} required /></label>
      <label>Rol
        <select name="rol" defaultValue="SOLICITANTE" required>
          <option value="SOLICITANTE">Solicitante</option>
          <option value="MESA_PARTES">Mesa de partes</option>
          <option value="OFICINA">Oficina</option>
          <option value="ADMINISTRADOR">Administrador</option>
        </select>
      </label>
      <label>Oficina (solo rol OFICINA)
        <select name="oficinaId">
          <option value="">Ninguna</option>
          {oficinas.state === 'ready' && oficinas.data.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}
        </select>
      </label>
      <div className="form-actions"><button className="button" type="submit">Crear</button></div>
    </form>
  </>;
}

function AdminRequisitos() {
  const [versionId, setVersionId] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const lista = useApi<Requisito[]>('/api/admin/versiones/' + encodeURIComponent(versionId || '0') + '/requisitos', revision);

  async function crear(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!versionId) { setError('Indica el ID de versión.'); return; }
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    setMensaje(''); setError('');
    try {
      await modificar('/api/admin/versiones/' + encodeURIComponent(versionId) + '/requisitos', 'POST', {
        nombre: String(datos.get('nombre') ?? '').trim(),
        descripcion: String(datos.get('descripcion') ?? '').trim(),
        obligatorio: datos.get('obligatorio') === 'on',
        formatosPermitidos: String(datos.get('formatosPermitidos') ?? '').trim() || null,
        orden: Number(datos.get('orden')),
      });
      formulario.reset();
      setMensaje('Requisito creado.');
      setRevision(r => r + 1);
    } catch {
      setError('No se pudo crear el requisito.');
    }
  }

  async function eliminar(id: number) {
    if (!window.confirm('¿Eliminar requisito?')) return;
    setMensaje(''); setError('');
    try {
      await modificar('/api/admin/requisitos/' + id, 'DELETE');
      setMensaje('Requisito eliminado.');
      setRevision(r => r + 1);
    } catch {
      setError('No se pudo eliminar el requisito.');
    }
  }

  return <>
    <h2>Requisitos por versión</h2>
    <label>ID de versión
      <input value={versionId} onChange={e => setVersionId(e.target.value)} placeholder="ej. 1" />
    </label>
    {mensaje && <p role="status">{mensaje}</p>}
    {error && <p role="alert">{error}</p>}
    {versionId && lista.state === 'ready' && <ul className="results">{lista.data.map(r => (
      <li className="card result" key={r.id}>
        <div>
          <strong>{r.orden}. {r.nombre}</strong> {r.obligatorio ? '(obligatorio)' : '(opcional)'}
          <p>{r.descripcion}</p>
          {r.formatosPermitidos && <small>Formatos: {r.formatosPermitidos}</small>}
        </div>
        <div className="form-actions">
          <button className="button button-outline" type="button" onClick={() => void eliminar(r.id)}>Eliminar</button>
        </div>
      </li>
    ))}</ul>}
    <form className="card formulario" onSubmit={crear}>
      <label>Nombre<input name="nombre" required maxLength={160} /></label>
      <label>Descripción<textarea name="descripcion" required maxLength={1000} rows={3} /></label>
      <label className="confirmacion"><input type="checkbox" name="obligatorio" /> Obligatorio</label>
      <label>Formatos permitidos<input name="formatosPermitidos" placeholder="PDF, JPG" maxLength={120} /></label>
      <label>Orden<input name="orden" type="number" min="1" required /></label>
      <div className="form-actions"><button className="button" type="submit">Crear</button></div>
    </form>
  </>;
}
