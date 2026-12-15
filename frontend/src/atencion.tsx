import { Link } from 'react-router-dom';
import { etiquetaEstado, fechaLima, type Movimiento } from './seguimiento';

export type Fila = {
  id: string;
  estado: string;
  numeroExpediente: string;
  presentadoEn: string;
  asunto: string;
  solicitante: string;
  procedimientoNombre: string;
};

type Expediente = Fila & {
  revision: number;
  descripcion: string;
  oficinaSugeridaId: number;
  oficinaSugerida: string;
  oficinaActual: string | null;
};

type Documento = {
  id: number;
  nombre: string;
  obligatorio: boolean;
  archivo: { nombre: string } | null;
};

export type Detalle = { expediente: Expediente; documentos: Documento[]; movimientos: Movimiento[] };

export function ListaExpedientes({ filas, base }: { filas: Fila[]; base: string }) {
  if (filas.length === 0) return <p className="card" role="status">No hay expedientes para este filtro.</p>;
  return <ul className="results">
    {filas.map(fila => (
      <li className="card result" key={fila.id}>
        <div>
          <p className="eyebrow">{fila.numeroExpediente} · {etiquetaEstado(fila.estado)}</p>
          <h2>{fila.asunto}</h2>
          <p>{fila.procedimientoNombre} · {fila.solicitante}</p>
          <p>Presentado el {fechaLima.format(new Date(fila.presentadoEn))}</p>
        </div>
        <Link className="button button-outline" to={base + '/' + fila.id}
          aria-label={'Revisar ' + fila.numeroExpediente}>Revisar</Link>
      </li>
    ))}
  </ul>;
}

export function DatosExpediente({ expediente, mostrarSugerida = false }: { expediente: Expediente; mostrarSugerida?: boolean }) {
  return <section className="card revision-datos" aria-labelledby="datos-expediente">
    <h2 id="datos-expediente">Datos del expediente</h2>
    <dl>
      <dt>Solicitante</dt><dd>{expediente.solicitante}</dd>
      <dt>Fecha de presentación</dt><dd>{fechaLima.format(new Date(expediente.presentadoEn))}</dd>
      {mostrarSugerida && <><dt>Oficina sugerida por el procedimiento</dt><dd>{expediente.oficinaSugerida}</dd></>}
      {expediente.oficinaActual && <><dt>Oficina asignada</dt><dd>{expediente.oficinaActual}</dd></>}
      {expediente.descripcion && <><dt>Descripción</dt><dd className="texto-solicitud">{expediente.descripcion}</dd></>}
    </dl>
  </section>;
}

export function DocumentosExpediente({ documentos, ruta }: { documentos: Documento[]; ruta: string }) {
  return <section className="card" aria-labelledby="documentos-expediente">
    <h2 id="documentos-expediente">Documentos</h2>
    {documentos.length === 0 ? <p>El trámite no requiere documentos.</p> : <ul className="review-list">
      {documentos.map(documento => <li key={documento.id}>
        <strong>{documento.nombre}</strong>
        {documento.archivo ? <a href={ruta + '/documentos/' + documento.id}>{documento.archivo.nombre}</a>
          : <span>{documento.obligatorio ? 'Pendiente' : 'Opcional sin adjunto'}</span>}
      </li>)}
    </ul>}
  </section>;
}
