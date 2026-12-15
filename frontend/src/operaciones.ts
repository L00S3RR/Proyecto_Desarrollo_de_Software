import { useState } from 'react';
import { ErrorApi } from './api';

export function useOperacion() {
  const [pendiente, setPendiente] = useState(false);
  const [aviso, setAviso] = useState('');
  const [error, setError] = useState('');

  async function ejecutar(accion: () => Promise<unknown>, confirmacion: string) {
    if (pendiente) return;
    setPendiente(true);
    setError('');
    setAviso('');
    try {
      await accion();
      setAviso(confirmacion);
    } catch (fallo) {
      const api = fallo instanceof ErrorApi ? fallo : undefined;
      setError(api?.status === 401 ? 'Tu sesión terminó. Vuelve a iniciar sesión.'
        : api?.status === 403 ? 'Tu cuenta no tiene acceso a esta operación.'
        : api && [400, 404, 409].includes(api.status) && api.detalle && api.detalle !== 'Invalid request content.'
          ? api.detalle : 'No se pudo guardar. Revisa los datos e inténtalo nuevamente.');
    } finally {
      setPendiente(false);
    }
  }

  return { pendiente, aviso, error, setError, ejecutar };
}
