export type Movimiento = {
  accion: 'PRESENTACION' | 'RECEPCION' | 'DERIVACION' | 'OBSERVACION' | 'SUBSANACION' | 'RESOLUCION' | 'CIERRE';
  estado: string;
  ocurridoEn: string;
  oficinaDestino: string | null;
  mensaje: string | null;
};

const acciones: Record<string, string> = {
  PRESENTACION: 'Solicitud presentada',
  RECEPCION: 'Expediente recibido en mesa de partes',
  DERIVACION: 'Expediente derivado a oficina',
  OBSERVACION: 'Expediente observado',
  SUBSANACION: 'Correcciones enviadas',
  RESOLUCION: 'Expediente resuelto',
  CIERRE: 'Expediente cerrado y archivado',
};

const estados: Record<string, string> = {
  PRESENTADO: 'Presentado',
  RECIBIDO: 'Recibido',
  EN_REVISION: 'En revisión',
  OBSERVADO: 'Observado',
  RESUELTO: 'Resuelto',
  CERRADO: 'Cerrado',
};

export const fechaLima = new Intl.DateTimeFormat('es-PE', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima',
});

export function etiquetaEstado(estado: string) {
  return estados[estado] ?? estado;
}

export function etiquetaMovimiento(accion: string) {
  return acciones[accion] ?? 'Actualización del expediente';
}

export function Historial({ movimientos }: { movimientos: Movimiento[] }) {
  if (movimientos.length === 0) return <p>Todavía no hay movimientos.</p>;
  return <ol className="timeline">
    {movimientos.map((movimiento, indice) => (
      <li key={movimiento.ocurridoEn + movimiento.accion + indice}>
        <strong>{etiquetaMovimiento(movimiento.accion)}</strong>
        <time dateTime={movimiento.ocurridoEn}>{fechaLima.format(new Date(movimiento.ocurridoEn))}</time>
        {movimiento.oficinaDestino && <span>{movimiento.oficinaDestino}</span>}
        {movimiento.mensaje && <p className="texto-solicitud">{movimiento.mensaje}</p>}
      </li>
    ))}
  </ol>;
}
