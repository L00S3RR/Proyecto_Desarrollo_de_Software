import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { modificar, useApi } from './api';
import { EstadoOperacion } from './administracion';
import { useOperacion } from './operaciones';
import { fechaLima } from './seguimiento';

type Ticket = { id: number; asunto: string; descripcion: string; solicitante: string; creadoEn: string; respuesta: string | null; respondidoEn: string | null };

export function Ayuda({ gestion = false }: { gestion?: boolean }) {
  const [revision, actualizar] = useState(0);
  const base = gestion ? '/api/admin/tickets' : '/api/ayuda/tickets';
  const tickets = useApi<Ticket[]>(base, revision);
  const operacion = useOperacion();
  const recargar = () => actualizar(valor => valor + 1);

  function crear(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const data = new FormData(formulario);
    const asunto = String(data.get('asunto') ?? '').trim();
    const descripcion = String(data.get('descripcion') ?? '').trim();
    if (!asunto || !descripcion) { operacion.setError('Escribe el asunto y el detalle de la consulta.'); return; }
    void operacion.ejecutar(async () => {
      await modificar(base, 'POST', { asunto, descripcion });
      formulario.reset();
      recargar();
    }, 'Ticket enviado.');
  }

  return <>
    <Link to={gestion ? '/administracion' : '/mis-tramites'}>← {gestion ? 'Administración' : 'Mis trámites'}</Link>
    <h1>{gestion ? 'Bandeja de ayuda' : 'Centro de ayuda'}</h1>
    {!gestion && <section className="card ayuda-formulario">
      <h2>Nueva consulta</h2>
      <form className="formulario" onSubmit={crear}>
        <label>Asunto de la consulta<input name="asunto" required maxLength={150} /></label>
        <label>Detalle de la consulta<textarea name="descripcion" required rows={4} maxLength={2000} /></label>
        <EstadoOperacion {...operacion} />
        <div><button className="button" disabled={operacion.pendiente}>Enviar consulta</button></div>
      </form>
    </section>}
    <h2>{gestion ? 'Consultas recibidas' : 'Mis tickets'}</h2>
    {tickets.state === 'loading' && <p role="status">Cargando consultas…</p>}
    {tickets.state === 'error' && <p role="alert">No se pudieron cargar los tickets.</p>}
    {tickets.state === 'ready' && (tickets.data.length ? <ul className="results">
      {tickets.data.map(ticket => <li className="card" key={ticket.id}>
        <p className="eyebrow">AYUDA-{ticket.id} · {ticket.respondidoEn ? 'Respondido' : 'Abierto'}</p>
        <h3>{ticket.asunto}</h3>
        <p>{fechaLima.format(new Date(ticket.creadoEn))}{gestion && ' · ' + ticket.solicitante}</p>
        <p className="texto-solicitud">{ticket.descripcion}</p>
        {ticket.respuesta && <section className="adjunto-actual"><strong>Respuesta de ayuda</strong><p className="texto-solicitud">{ticket.respuesta}</p></section>}
        {gestion && !ticket.respondidoEn && <RespuestaTicket id={ticket.id} recargar={recargar} />}
      </li>)}
    </ul> : <p>Todavía no hay tickets.</p>)}
  </>;
}

function RespuestaTicket({ id, recargar }: { id: number; recargar: () => void }) {
  const operacion = useOperacion();

  function responder(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const mensaje = String(new FormData(evento.currentTarget).get('mensaje') ?? '').trim();
    if (!mensaje) { operacion.setError('Escribe la respuesta.'); return; }
    void operacion.ejecutar(async () => {
      await modificar('/api/admin/tickets/' + id + '/respuesta', 'PUT', { mensaje });
      recargar();
    }, 'Respuesta guardada.');
  }

  return <form className="formulario" onSubmit={responder}>
    <label>Respuesta para el solicitante<textarea name="mensaje" required maxLength={2000} rows={3} /></label>
    <EstadoOperacion {...operacion} />
    <div><button className="button" disabled={operacion.pendiente}>Enviar respuesta</button></div>
  </form>;
}
