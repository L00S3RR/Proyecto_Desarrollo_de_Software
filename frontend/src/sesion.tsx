import { createContext, type FormEvent, type ReactNode, useContext, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ErrorApi, modificar } from './api';

type Rol = 'SOLICITANTE' | 'MESA_PARTES' | 'OFICINA' | 'ADMINISTRADOR';
type Cuenta = { correo: string; nombre: string; rol: Rol };
type Estado = Cuenta | 'cargando' | 'error' | null;
type Auth = {
  cuenta: Estado;
  iniciar: (correo: string, clave: string) => Promise<Cuenta>;
  cerrar: () => Promise<void>;
};

const Sesion = createContext<Auth | null>(null);

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [cuenta, setCuenta] = useState<Estado>('cargando');
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/sesion', { signal: controller.signal, cache: 'no-store' })
      .then(async respuesta => {
        if (!controller.signal.aborted) {
          if (respuesta.status === 401) setCuenta(null);
          else if (respuesta.ok) {
            const datos: Cuenta = await respuesta.json();
            if (!controller.signal.aborted) setCuenta(datos);
          } else setCuenta('error');
        }
      })
      .catch(() => { if (!controller.signal.aborted) setCuenta('error'); });
    return () => controller.abort();
  }, []);

  async function iniciar(correo: string, clave: string) {
    await modificar('/api/sesion', 'POST', new URLSearchParams({ username: correo, password: clave }));
    const respuesta = await fetch('/api/sesion', { cache: 'no-store' });
    if (!respuesta.ok) throw new ErrorApi(respuesta.status);
    const usuario: Cuenta = await respuesta.json();
    setCuenta(usuario);
    return usuario;
  }

  async function cerrar() {
    await modificar('/api/sesion/cerrar', 'POST');
    navigate('/', { replace: true });
    setCuenta(null);
  }

  return <Sesion.Provider value={{ cuenta, iniciar, cerrar }}>{children}</Sesion.Provider>;
}

export function useSesion() {
  const sesion = useContext(Sesion);
  if (!sesion) throw new Error('La sesión requiere su proveedor');
  return sesion;
}

export function RequiereSesion({ children, roles = ['SOLICITANTE'] }: { children: ReactNode; roles?: readonly Rol[] }) {
  const { cuenta } = useSesion();
  const { pathname, search } = useLocation();
  if (cuenta === 'cargando') return <p role="status">Consultando sesión…</p>;
  if (cuenta === 'error') return <p role="alert">No se pudo consultar la sesión. Recarga la página para reintentar.</p>;
  if (!cuenta) return <Navigate to="/acceso" replace state={{ regreso: pathname + search }} />;
  if (!roles.includes(cuenta.rol)) return <p role="alert">Tu cuenta no tiene acceso a esta sección. <Link to={destino(cuenta.rol)}>Volver a tu área</Link>.</p>;
  return children;
}

function destino(rol: Rol, regreso?: unknown) {
  const base = secciones[rol].ruta;
  const permitidas = rol === 'OFICINA' ? [base, '/reportes'] : rol === 'ADMINISTRADOR' ? [base, '/administracion'] : [base];
  return typeof regreso === 'string' && permitidas.some(ruta => regreso === ruta || regreso.startsWith(ruta + '/') || regreso.startsWith(ruta + '?'))
    ? regreso : base;
}

const secciones: Record<Rol, { ruta: string; titulo: string }> = {
  SOLICITANTE: { ruta: '/mis-tramites', titulo: 'Mis trámites' },
  MESA_PARTES: { ruta: '/mesa-de-partes', titulo: 'Mesa de partes' },
  OFICINA: { ruta: '/oficina', titulo: 'Mi oficina' },
  ADMINISTRADOR: { ruta: '/reportes', titulo: 'Reportes' },
};

export function Acceso() {
  const { cuenta, iniciar } = useSesion();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [mensaje, setMensaje] = useState('');
  const [pendiente, setPendiente] = useState(false);

  async function ingresar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    setPendiente(true);
    setMensaje('');
    try {
      const cuentaActiva = await iniciar(String(datos.get('correo') ?? ''), String(datos.get('clave') ?? ''));
      navigate(destino(cuentaActiva.rol, state?.regreso), { replace: true });
    } catch (error) {
      setMensaje(error instanceof ErrorApi && error.status === 401
        ? 'Comprueba el correo y la contraseña.' : 'No se pudo iniciar sesión. Intenta nuevamente.');
    } finally {
      setPendiente(false);
    }
  }

  if (cuenta === 'cargando') return <p role="status">Consultando sesión…</p>;
  if (cuenta && cuenta !== 'error') return <Navigate to={destino(cuenta.rol, state?.regreso)} replace />;
  return (
    <section className="card session-card" aria-labelledby="acceso">
      <h1 id="acceso">Accede para continuar</h1>
      <p>Inicia sesión para acceder a tus trámites o a la bandeja de atención.</p>
      <form className="formulario" onSubmit={ingresar}>
        <label>Correo electrónico
          <input type="email" name="correo" autoComplete="username" maxLength={254} required />
        </label>
        <label>Contraseña
          <input type="password" name="clave" autoComplete="current-password" required />
        </label>
        {mensaje && <p role="alert">{mensaje}</p>}
        <div className="form-actions">
          <button className="button" type="submit" disabled={pendiente}>{pendiente ? 'Ingresando…' : 'Iniciar sesión'}</button>
          <Link to="/catalogo">Volver al catálogo</Link>
        </div>
      </form>
    </section>
  );
}

export function EnlaceSesion() {
  const { cuenta, cerrar } = useSesion();
  const [pendiente, setPendiente] = useState(false);
  const [error, setError] = useState(false);

  async function salir() {
    setPendiente(true);
    setError(false);
    try {
      await cerrar();
    } catch {
      setError(true);
    } finally {
      setPendiente(false);
    }
  }

  if (cuenta === 'cargando') return null;
  if (!cuenta || cuenta === 'error') return <Link to="/acceso">Iniciar sesión</Link>;
  return <>
    <Link to={destino(cuenta.rol)}>{secciones[cuenta.rol].titulo}</Link>
    {cuenta.rol === 'OFICINA' && <Link to="/reportes">Reportes</Link>}
    {cuenta.rol === 'ADMINISTRADOR' && <Link to="/administracion">Administración</Link>}
    <button className="link-button" type="button" onClick={salir} disabled={pendiente}>Cerrar sesión</button>
    {error && <span role="alert">No se pudo cerrar la sesión.</span>}
  </>;
}
