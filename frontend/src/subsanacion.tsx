import { type FormEvent, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorApi, modificar, useApi } from './api';
import { extensionesPermitidas, formatearTamano } from './documentos';

type Archivo = { nombre: string; tamano: number };
type Requisito = {
  id: number; nombre: string; descripcion: string; formatosPermitidos: string | null; archivo: Archivo | null;
};
type Pendiente = {
  numeroExpediente: string;
  revision: number;
  observacion: { id: number; mensaje: string };
  requisitos: Requisito[];
  maxArchivo: number;
  maxTotal: number;
};

export function SubsanarExpediente() {
  const { id = '' } = useParams();
  const tramite = encodeURIComponent(id);
  const ruta = '/api/tramites/' + tramite + '/subsanaciones';
  const resultado = useApi<Pendiente>(ruta + '/pendiente');
  return <>
    <nav className="breadcrumb" aria-label="Ruta de navegación">
      <Link to="/mis-tramites">Mis trámites</Link><span aria-hidden="true">/</span>
      <Link to={'/mis-tramites/' + tramite + '/constancia'}>Seguimiento</Link><span aria-hidden="true">/</span>
      <span aria-current="page">Subsanación</span>
    </nav>
    <h1>Subsanar observación</h1>
    {resultado.state === 'loading' && <p role="status">Cargando observación…</p>}
    {resultado.state === 'error' && <p role="alert">{resultado.status === 409
      ? 'El expediente ya no tiene una observación pendiente.' : 'La observación no está disponible.'}</p>}
    {resultado.state === 'ready' && <FormularioSubsanacion key={resultado.data.observacion.id}
      datos={resultado.data} ruta={ruta} id={tramite} />}
  </>;
}

function FormularioSubsanacion({ datos, ruta, id }: { datos: Pendiente; ruta: string; id: string }) {
  const navigate = useNavigate();
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = new FormData(evento.currentTarget);
    const respuesta = String(formulario.get('respuesta') ?? '').trim();
    if (!respuesta) {
      setError('Explica cómo atendiste la observación.');
      return;
    }
    for (const requisito of datos.requisitos) {
      const archivo = formulario.get('requisito-' + requisito.id);
      if (!(archivo instanceof File) || archivo.size === 0 || archivo.size > datos.maxArchivo) {
        setError('Selecciona un archivo válido para «' + requisito.nombre + '» de hasta ' + formatearTamano(datos.maxArchivo) + '.');
        return;
      }
    }

    formulario.set('respuesta', respuesta);
    formulario.set('revision', String(datos.revision));
    formulario.set('observacionId', String(datos.observacion.id));
    setEnviando(true);
    setError('');
    try {
      await modificar<{ id: number }>(ruta, 'POST', formulario);
      navigate('/mis-tramites/' + id + '/constancia', { replace: true, state: { subsanada: true } });
    } catch (fallo) {
      const estado = fallo instanceof ErrorApi ? fallo.status : undefined;
      const codigo = fallo instanceof ErrorApi ? fallo.codigo : undefined;
      setError(codigo === 'SUBSANACION_DESACTUALIZADA' || codigo === 'SIN_OBSERVACION_PENDIENTE'
        ? 'El expediente cambió. Vuelve a abrirlo desde «Mis trámites».'
        : codigo === 'ADJUNTO_NO_DISPONIBLE' ? 'Un documento previo ya no está disponible. Consulta a la oficina.'
        : estado === 413 ? 'Los archivos superan el límite por documento o por expediente.'
        : estado === 415 ? 'Un archivo no coincide con el formato solicitado.'
        : estado === 400 ? 'Revisa los archivos solicitados y el texto de tu respuesta.'
        : 'No se pudo confirmar el envío. Puedes reintentar la misma subsanación.');
    } finally {
      setEnviando(false);
    }
  }

  return <>
    <p className="intro">Expediente {datos.numeroExpediente}</p>
    <section className="card observacion-card" aria-labelledby="observacion-oficina">
      <h2 id="observacion-oficina">Observación de la oficina</h2>
      <p className="texto-solicitud">{datos.observacion.mensaje}</p>
    </section>
    <form className="formulario" onSubmit={enviar}>
      {datos.requisitos.length > 0 && <section className="card" aria-labelledby="documentos-correccion">
        <h2 id="documentos-correccion">Documentos solicitados</h2>
        <p>Máximo de {formatearTamano(datos.maxArchivo)} por archivo y {formatearTamano(datos.maxTotal)} por expediente.</p>
        <div className="formulario">
          {datos.requisitos.map(requisito => <div key={requisito.id} className="subsanacion-requisito">
            <label>{requisito.nombre} · {requisito.formatosPermitidos ?? 'PDF o JPEG'}
              <input type="file" name={'requisito-' + requisito.id} accept={extensionesPermitidas(requisito.formatosPermitidos)}
                disabled={enviando} required />
            </label>
            {requisito.archivo && <p>
              <a href={'/api/borradores/' + id + '/documentos/' + requisito.id}>Descargar archivo anterior · {requisito.archivo.nombre}</a>
            </p>}
          </div>)}
        </div>
      </section>}
      <section className="card formulario" aria-label="Respuesta de subsanación">
        <label>Respuesta para la oficina
          <textarea name="respuesta" rows={5} maxLength={2000} required disabled={enviando} />
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="form-actions">
          <button type="submit" className="button" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar correcciones'}</button>
          <Link to={'/mis-tramites/' + id + '/constancia'}>Volver al seguimiento</Link>
        </div>
      </section>
    </form>
  </>;
}
