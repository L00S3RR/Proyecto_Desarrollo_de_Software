import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { modificar, useApi } from './api';
import { useOperacion } from './operaciones';

type Oficina = { id: number; nombre: string };
type Cuenta = { id: number; correo: string; nombre: string; rol: string; oficinaId: number | null; habilitada: boolean };

const roles: Record<string, string> = {
  SOLICITANTE: 'Solicitante', MESA_PARTES: 'Mesa de partes', OFICINA: 'Personal de oficina', ADMINISTRADOR: 'Administrador',
};

export function Administracion() {
  return <>
    <h1>Administración</h1>
    <ul className="results">
      <li className="card"><Link to="/administracion/catalogo">Mantener catálogo TUPA</Link></li>
      <li className="card"><Link to="/administracion/cuentas">Gestionar cuentas y roles</Link></li>
      <li className="card"><Link to="/administracion/oficinas">Gestionar oficinas</Link></li>
      <li className="card"><Link to="/administracion/ayuda">Responder tickets de ayuda</Link></li>
    </ul>
  </>;
}

export function EstadoOperacion({ aviso, error }: { aviso: string; error: string }) {
  return <>{aviso && <p role="status">{aviso}</p>}{error && <p role="alert">{error}</p>}</>;
}

export function OficinasAdmin() {
  const [revision, actualizar] = useState(0);
  const [editada, seleccionar] = useState<Oficina>();
  const datos = useApi<Oficina[]>('/api/admin/oficinas', revision);
  const operacion = useOperacion();

  function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = evento.currentTarget;
    const nombre = String(new FormData(form).get('nombre') ?? '').trim();
    if (!nombre) { operacion.setError('Escribe el nombre de la oficina.'); return; }
    void operacion.ejecutar(async () => {
      await modificar('/api/admin/oficinas' + (editada ? '/' + editada.id : ''), editada ? 'PUT' : 'POST', { nombre });
      form.reset();
      seleccionar(undefined);
      actualizar(valor => valor + 1);
    }, 'Oficina guardada.');
  }

  return <>
    <Link to="/administracion">← Administración</Link>
    <h1>Oficinas</h1>
    <div className="review-grid">
      <section className="card">
        <h2>{editada ? 'Editar oficina' : 'Nueva oficina'}</h2>
        <form className="formulario" key={editada?.id ?? 'nueva'} onSubmit={guardar}>
          <label>Nombre de la oficina<input required name="nombre" maxLength={150} defaultValue={editada?.nombre} /></label>
          <EstadoOperacion {...operacion} />
          <div className="form-actions">
            <button className="button" disabled={operacion.pendiente}>Guardar oficina</button>
            {editada && <button className="link-button" type="button" onClick={() => seleccionar(undefined)}>Cancelar</button>}
          </div>
        </form>
      </section>
      <section className="card">
        <h2>Oficinas registradas</h2>
        {datos.state === 'loading' && <p role="status">Cargando oficinas…</p>}
        {datos.state === 'error' && <p role="alert">No se pudieron cargar las oficinas.</p>}
        {datos.state === 'ready' && (datos.data.length ? <ul className="review-list">
          {datos.data.map(oficina => <li key={oficina.id}><strong>{oficina.nombre}</strong>
            <div><button className="link-button" type="button" onClick={() => seleccionar(oficina)} disabled={operacion.pendiente}
              aria-label={'Editar ' + oficina.nombre}>Editar</button></div></li>)}
        </ul> : <p>Todavía no hay oficinas registradas.</p>)}
      </section>
    </div>
  </>;
}

export function CuentasAdmin() {
  const [revision, actualizar] = useState(0);
  const [editada, seleccionar] = useState<Cuenta>();
  const cuentas = useApi<Cuenta[]>('/api/admin/cuentas', revision);
  const oficinas = useApi<Oficina[]>('/api/admin/oficinas');
  return <>
    <Link to="/administracion">← Administración</Link>
    <h1>Cuentas y roles</h1>
    <div className="review-grid">
      {oficinas.state === 'ready' ? <FormularioCuenta key={editada?.id ?? 'nueva'} editada={editada}
        oficinas={oficinas.data} cancelar={() => seleccionar(undefined)} guardado={() => actualizar(valor => valor + 1)} />
        : <p role={oficinas.state === 'error' ? 'alert' : 'status'}> {oficinas.state === 'error' ? 'No se pudieron cargar las oficinas.' : 'Cargando oficinas…'}</p>}
      <section className="card">
        <h2>Cuentas registradas</h2>
        {cuentas.state === 'loading' && <p role="status">Cargando cuentas…</p>}
        {cuentas.state === 'error' && <p role="alert">No se pudieron cargar las cuentas.</p>}
        {cuentas.state === 'ready' && <ul className="review-list">
          {cuentas.data.map(cuenta => <li key={cuenta.id}>
            <strong>{cuenta.nombre}</strong><span>{cuenta.correo}</span>
            <span>{roles[cuenta.rol]} · {cuenta.habilitada ? 'Habilitada' : 'Deshabilitada'}
              {oficinas.state === 'ready' && cuenta.oficinaId !== null && ' · ' + oficinas.data.find(of => of.id === cuenta.oficinaId)?.nombre}</span>
            <div><button className="link-button" type="button" onClick={() => seleccionar(cuenta)}
              aria-label={'Editar cuenta ' + cuenta.correo}>Editar</button></div>
          </li>)}
        </ul>}
      </section>
    </div>
  </>;
}

function FormularioCuenta({ editada, oficinas, cancelar, guardado }: {
  editada?: Cuenta; oficinas: Oficina[]; cancelar: () => void; guardado: () => void;
}) {
  const [rol, setRol] = useState(editada?.rol ?? 'SOLICITANTE');
  const operacion = useOperacion();

  function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = evento.currentTarget;
    const datos = new FormData(form);
    const correo = String(datos.get('correo') ?? '').trim();
    const nombre = String(datos.get('nombre') ?? '').trim();
    const clave = String(datos.get('clave') ?? '');
    const oficinaId = rol === 'OFICINA' ? Number(datos.get('oficina')) : null;
    if (!nombre) { operacion.setError('Escribe el nombre de la persona.'); return; }
    void operacion.ejecutar(async () => {
      await modificar('/api/admin/cuentas' + (editada ? '/' + editada.id : ''), editada ? 'PUT' : 'POST',
        editada ? { nombre, rol, oficinaId, clave, habilitada: datos.get('habilitada') === 'on' }
          : { correo, nombre, rol, oficinaId, clave });
      if (!editada) { form.reset(); setRol('SOLICITANTE'); }
      else {
        const campo = form.elements.namedItem('clave');
        if (campo instanceof HTMLInputElement) campo.value = '';
      }
      guardado();
    }, 'Cuenta guardada.');
  }

  return <section className="card">
    <h2>{editada ? 'Editar cuenta' : 'Nueva cuenta'}</h2>
    <form className="formulario" onSubmit={guardar}>
      <label>Correo de la cuenta<input required type="email" name="correo" maxLength={254} defaultValue={editada?.correo} readOnly={!!editada} /></label>
      <label>Nombre de la persona<input required name="nombre" maxLength={120} defaultValue={editada?.nombre} /></label>
      <div><label htmlFor="rol-cuenta">Rol de la cuenta</label>
        <select id="rol-cuenta" value={rol} onChange={evento => setRol(evento.target.value)}>
          {Object.entries(roles).map(([valor, nombre]) => <option key={valor} value={valor}>{nombre}</option>)}
        </select></div>
      {rol === 'OFICINA' && <div><label htmlFor="oficina-cuenta">Oficina asignada</label>
        <select id="oficina-cuenta" required name="oficina" defaultValue={editada?.oficinaId ?? ''}>
          <option value="">Seleccionar oficina</option>
          {oficinas.map(oficina => <option key={oficina.id} value={oficina.id}>{oficina.nombre}</option>)}
        </select></div>}
      <label>{editada ? 'Nueva contraseña (opcional)' : 'Contraseña inicial'}
        <input name="clave" type="password" required={!editada} minLength={12} maxLength={72} autoComplete="new-password" />
      </label>
      {editada && <label className="confirmacion"><input name="habilitada" type="checkbox" defaultChecked={editada.habilitada} /> Cuenta habilitada</label>}
      <EstadoOperacion {...operacion} />
      <div className="form-actions">
        <button className="button" disabled={operacion.pendiente}>Guardar cuenta</button>
        {editada && <button className="link-button" type="button" onClick={cancelar}>Cancelar</button>}
      </div>
    </form>
  </section>;
}
