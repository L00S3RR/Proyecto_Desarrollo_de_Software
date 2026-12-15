import { type FormEvent, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorApi, modificar, useApi } from './api';

type Archivo = { nombre: string; tamano: number };
type Requisito = {
  id: number;
  nombre: string;
  descripcion: string;
  obligatorio: boolean;
  formatosPermitidos: string | null;
  archivo: Archivo | null;
};
type Requisitos = { elementos: Requisito[]; maxArchivo: number; maxTotal: number };

const numero = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 2 });

export function formatearTamano(bytes: number) {
  if (bytes < 1024) return numero.format(bytes) + ' B';
  if (bytes < 1024 * 1024) return numero.format(bytes / 1024) + ' KiB';
  return numero.format(bytes / (1024 * 1024)) + ' MiB';
}

export function extensionesPermitidas(formatos: string | null) {
  const tipos = (formatos ?? 'PDF, JPG, JPEG').split(',').map(tipo => tipo.trim().toUpperCase());
  return [tipos.includes('PDF') && '.pdf', (tipos.includes('JPG') || tipos.includes('JPEG')) && '.jpg,.jpeg']
    .filter(Boolean).join(',');
}

export function DocumentosBorrador() {
  const { id = '' } = useParams();
  const tramite = encodeURIComponent(id);
  const ruta = '/api/borradores/' + tramite + '/documentos';
  const recurso = useApi<Requisitos>(ruta);
  const borrador = useApi<{ procedimientoNombre: string; asunto: string }>('/api/borradores/' + tramite);
  return (
    <>
      <nav className="breadcrumb" aria-label="Ruta de navegación">
        <Link to="/mis-tramites">Mis trámites</Link><span aria-hidden="true">/</span>
        <Link to={'/mis-tramites/' + tramite}>Datos del trámite</Link><span aria-hidden="true">/</span>
        <span aria-current="page">Documentos</span>
      </nav>
      <h1>Adjunta los documentos</h1>
      {borrador.state === 'ready' && <p className="intro">{borrador.data.procedimientoNombre} · {borrador.data.asunto}</p>}
      {recurso.state === 'loading' && <p role="status">Cargando requisitos…</p>}
      {recurso.state === 'error' && <p role="alert">
        {recurso.status === 401
          ? <>Tu sesión terminó. <Link to="/acceso" state={{ regreso: '/mis-tramites/' + tramite + '/documentos' }}>Vuelve a iniciar sesión</Link>.</>
          : recurso.status === 404 ? 'El borrador no está disponible.' : 'No se pudieron cargar los requisitos.'}
      </p>}
      {recurso.state === 'ready' && <ListaDocumentos key={id} requisitos={recurso.data} ruta={ruta} />}
      <div className="form-actions constancia-acciones">
        {recurso.state === 'ready' && <Link className="button" to={'/mis-tramites/' + tramite + '/revision'}>Revisar solicitud</Link>}
        <Link to="/mis-tramites">← Volver a Mis trámites</Link>
      </div>
    </>
  );
}

function ListaDocumentos({ requisitos, ruta }: { requisitos: Requisitos; ruta: string }) {
  const [elementos, setElementos] = useState(requisitos.elementos);
  const obligatorios = elementos.filter(item => item.obligatorio);
  const completos = obligatorios.filter(item => item.archivo).length;
  const usado = elementos.reduce((total, item) => total + (item.archivo?.tamano ?? 0), 0);

  function actualizar(actualizado: Requisito) {
    setElementos(anteriores => anteriores.map(item => item.id === actualizado.id ? actualizado : item));
  }

  if (elementos.length === 0) return <p className="card">Este procedimiento no pide documentos.</p>;
  return (
    <section aria-labelledby="requisitos-adjuntos">
      <h2 id="requisitos-adjuntos">Documentos por requisito</h2>
      <div className="card documentos-resumen" aria-live="polite">
        <p>{completos} de {obligatorios.length} requisitos obligatorios con archivo.</p>
        <p>{formatearTamano(usado)} de {formatearTamano(requisitos.maxTotal)} usados. Máximo por archivo: {formatearTamano(requisitos.maxArchivo)}.</p>
      </div>
      <ul className="results">
        {elementos.map(item => <li className="card" key={item.id}>
          <CasillaDocumento requisito={item} ruta={ruta + '/' + item.id} maxArchivo={requisitos.maxArchivo}
            alActualizar={actualizar} />
        </li>)}
      </ul>
    </section>
  );
}

function CasillaDocumento({ requisito, ruta, maxArchivo, alActualizar }: {
  requisito: Requisito;
  ruta: string;
  maxArchivo: number;
  alActualizar: (actualizado: Requisito) => void;
}) {
  const [pendiente, setPendiente] = useState(false);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');
  const formatos = requisito.formatosPermitidos ?? 'PDF, JPG, JPEG';
  const acepta = extensionesPermitidas(requisito.formatosPermitidos);

  async function operar(accion: () => Promise<void>) {
    setPendiente(true);
    setAviso('');
    setError('');
    try {
      await accion();
    } catch (fallo) {
      const estado = fallo instanceof ErrorApi ? fallo.status : undefined;
      setError(estado === 413 ? 'El archivo supera el límite por documento o por solicitud.'
        : estado === 415 ? 'El contenido y la extensión deben coincidir con un formato permitido.'
        : estado === 401 || estado === 403 ? 'Comprueba que tu sesión siga activa.'
        : estado === 400 ? 'El archivo está vacío o tiene un nombre no válido.'
        : 'No se pudo actualizar el adjunto. Intenta nuevamente.');
    } finally {
      setPendiente(false);
    }
  }

  function subir(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    const archivo = datos.get('archivo');
    setAviso('');
    if (!(archivo instanceof File) || archivo.size === 0) {
      setError('Selecciona un archivo que tenga contenido.');
      return;
    }
    if (archivo.size > maxArchivo) {
      setError('El archivo supera el máximo de ' + formatearTamano(maxArchivo) + '.');
      return;
    }
    void operar(async () => {
      const actualizado = await modificar<Requisito>(ruta, 'POST', datos);
      alActualizar(actualizado);
      formulario.reset();
      setAviso('Archivo adjuntado.');
    });
  }

  function quitar() {
    void operar(async () => {
      await modificar(ruta, 'DELETE');
      alActualizar({ ...requisito, archivo: null });
      setAviso('Archivo quitado.');
    });
  }

  return (
    <section aria-labelledby={'requisito-' + requisito.id}>
      <p className="eyebrow">{requisito.obligatorio ? 'Obligatorio' : 'Opcional'}</p>
      <h3 id={'requisito-' + requisito.id}>{requisito.nombre}</h3>
      <p>{requisito.descripcion}</p>
      {requisito.archivo && <div className="adjunto-actual">
        <p><strong>{requisito.archivo.nombre}</strong> · {formatearTamano(requisito.archivo.tamano)}</p>
        <div className="form-actions">
          <a href={ruta} aria-label={'Descargar ' + requisito.archivo.nombre}>Descargar</a>
          <button className="link-button" type="button" onClick={quitar} disabled={pendiente}
            aria-label={'Quitar ' + requisito.archivo.nombre}>Quitar</button>
        </div>
      </div>}
      {acepta ? <form className="formulario" onSubmit={subir}>
        <label>{requisito.archivo ? 'Seleccionar reemplazo' : 'Seleccionar archivo'} · {formatos}
          <input type="file" name="archivo" accept={acepta} required disabled={pendiente} />
        </label>
        <div className="form-actions">
          <button className="button button-outline" type="submit" disabled={pendiente}>
            {requisito.archivo ? 'Reemplazar archivo' : 'Adjuntar archivo'}
          </button>
        </div>
      </form> : <p>El formato configurado para este requisito aún no está disponible.</p>}
      {pendiente && <p role="status">Actualizando documento…</p>}
      {aviso && <p role="status">{aviso}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
