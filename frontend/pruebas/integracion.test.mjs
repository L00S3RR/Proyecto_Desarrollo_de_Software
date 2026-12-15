import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium, request } from 'playwright-core';

const baseURL = process.env.TUPA_API_TARGET;
const web = process.env.TUPA_TEST_WEB;
const claves = {
  persona: process.env.TUPA_DEMO_PASSWORD,
  mesa: process.env.TUPA_MESA_DEMO_PASSWORD,
  oficina: process.env.TUPA_OFICINA_DEMO_PASSWORD,
  admin: process.env.TUPA_ADMIN_DEMO_PASSWORD,
};
assert.match(baseURL ?? '', /^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/);
assert.match(web ?? '', /^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/);
assert.ok(Object.values(claves).every(clave => /^[a-f0-9]{32}$/.test(clave ?? '')),
  'Ejecuta la suite aislada desde pruebas/ejecutar.ps1.');

const ses = {};
const pdf = Buffer.from('%PDF-1.4\n% Archivo ficticio para prueba\n%%EOF\n');
const corregido = Buffer.from('%PDF-1.4\n% Archivo corregido de prueba\n%%EOF\n');
const correos = {
  persona: 'solicitante1@example.test',
  otra: 'solicitante2@example.test',
  mesa: 'mesa@example.test',
  oficina: 'oficina-academica@example.test',
  oficinaAjena: 'oficina-administrativa@example.test',
  admin: 'admin@example.test',
};
let cerrada;

async function peticion(api, ruta, metodo = 'GET', opciones = {}, estado = 200) {
  let respuesta;
  try {
    respuesta = await api.fetch(ruta, { method: metodo, maxRedirects: 0, ...opciones });
  } catch (error) {
    throw new Error(metodo + ' ' + ruta + ' sin respuesta (' + (error.code ?? 'red local') + ')');
  }
  assert.equal(respuesta.status(), estado, metodo + ' ' + ruta + ' debía responder ' + estado);
  return respuesta;
}

async function leer(api, ruta, estado = 200) {
  const respuesta = await peticion(api, ruta, 'GET', {}, estado);
  return estado === 200 ? respuesta.json() : undefined;
}

async function cabecera(api) {
  const csrf = await leer(api, '/api/csrf');
  return { [csrf.cabecera]: csrf.valor };
}

async function escribir(api, ruta, metodo, datos = {}, estado = 200) {
  const respuesta = await peticion(api, ruta, metodo, { headers: await cabecera(api), ...datos }, estado);
  const cuerpo = await respuesta.text();
  return cuerpo ? JSON.parse(cuerpo) : undefined;
}

function post(api, ruta, data, estado = 200) {
  return escribir(api, ruta, 'POST', { data }, estado);
}

function put(api, ruta, data, estado = 204) {
  return escribir(api, ruta, 'PUT', { data }, estado);
}

function archivo(buffer, name = 'requisito.pdf') {
  return { name, mimeType: 'application/pdf', buffer };
}

function adjuntar(api, ruta, buffer, estado = 200) {
  return escribir(api, ruta, 'POST', { multipart: { archivo: archivo(buffer) } }, estado);
}

async function entrar(api, correo, password, estado = 204) {
  await escribir(api, '/api/sesion', 'POST', { form: { username: correo, password } }, estado);
}

async function nuevaSesion() {
  const api = await request.newContext({ baseURL, timeout: 15000 });
  contextos.add(api);
  return api;
}

const contextos = new Set();

before(async () => {
  ses.publica = await nuevaSesion();
  for (const [perfil, correo] of Object.entries(correos)) {
    const api = await nuevaSesion();
    const clave = perfil === 'otra' ? claves.persona : perfil === 'oficinaAjena' ? claves.oficina : claves[perfil];
    // Tomcat abre el puerto antes de que termine la creación de cuentas de prueba.
    if (perfil === 'persona') {
      for (let intento = 1; ; intento++) {
        const respuesta = await api.post('/api/sesion', {
          headers: await cabecera(api), form: { username: correo, password: clave }, maxRedirects: 0,
        });
        if (respuesta.status() === 204) break;
        assert.equal(respuesta.status(), 401, 'Inicio de sesión del solicitante');
        assert.ok(intento < 8, 'Las cuentas demo no estuvieron disponibles');
        await new Promise(resolve => setTimeout(resolve, 400));
      }
    } else {
      await entrar(api, correo, clave);
    }
    ses[perfil] = api;
  }
});

after(async () => {
  await Promise.all([...contextos].map(api => api.dispose()));
});

test('Catálogo público y acceso por rol', async () => {
  const catalogo = await leer(ses.publica, '/api/procedimientos?q=constancia&categoria=academicos');
  assert.deepEqual(catalogo.elementos.map(item => item.codigo), ['DEMO-001']);
  const ficha = await leer(ses.publica, '/api/procedimientos/DEMO-001');
  assert.equal(ficha.procedimiento.costo, 12.5);
  assert.equal(ficha.procedimiento.plazoDiasHabiles, 5);
  assert.equal(ficha.requisitos.filter(requisito => requisito.obligatorio).length, 2);
  await leer(ses.publica, '/api/procedimientos/INEXISTENTE', 404);
  await leer(ses.publica, '/api/procedimientos?pagina=-1', 400);
  await leer(ses.publica, '/api/borradores', 401);
  await leer(ses.persona, '/api/admin/cuentas', 403);
  await leer(ses.persona, '/api/mesa/tramites', 403);
  const intento = await nuevaSesion();
  await entrar(intento, correos.persona, 'credencial-ficticia-incorrecta', 401);
});

test('Expediente completo, adjuntos, confirmación, atención, subsanación y archivo', async () => {
  const borrador = await post(ses.persona, '/api/borradores', {
    procedimientoCodigo: 'DEMO-001', asunto: 'Expediente de integración', descripcion: '',
  }, 201);
  const propio = '/api/borradores/' + borrador.id;
  const privado = '/api/tramites/' + borrador.id;
  await leer(ses.otra, propio, 404);
  const edicion = { asunto: borrador.asunto, descripcion: 'Descripción editada', revision: borrador.revision };
  const editado = await put(ses.persona, propio, edicion, 200);
  assert.equal(editado.descripcion, edicion.descripcion);
  await put(ses.persona, propio, edicion, 409);

  const documentos = propio + '/documentos';
  const { elementos: casillas } = await leer(ses.persona, documentos);
  const principal = documentos + '/' + casillas[0].id;
  const segundo = documentos + '/' + casillas[1].id;
  await adjuntar(ses.persona, principal, Buffer.from('Archivo de texto'), 415);
  await adjuntar(ses.persona, principal, pdf);
  assert.deepEqual(await (await peticion(ses.persona, principal)).body(), pdf);
  await leer(ses.otra, principal, 404);
  await escribir(ses.persona, principal, 'DELETE', {}, 204);
  await leer(ses.persona, principal, 404);
  await adjuntar(ses.persona, principal, pdf);

  const presentar = privado + '/presentacion';
  const incompleta = await leer(ses.persona, propio + '/revision');
  assert.equal((await post(ses.persona, presentar, {
    revision: incompleta.datos.revision, confirmada: true,
  }, 409)).codigo, 'DOCUMENTOS_PENDIENTES');
  await adjuntar(ses.persona, segundo, pdf);
  const completa = await leer(ses.persona, propio + '/revision');
  await post(ses.persona, presentar, { revision: completa.datos.revision, confirmada: false }, 400);

  const confirmacion = { revision: completa.datos.revision, confirmada: true };
  const headers = await cabecera(ses.persona);
  const simultaneas = await Promise.all([1, 2].map(() =>
    peticion(ses.persona, presentar, 'POST', { headers, data: confirmacion }).then(respuesta => respuesta.json())));
  assert.equal(simultaneas[0].numeroExpediente, simultaneas[1].numeroExpediente);
  assert.match(simultaneas[0].numeroExpediente, /^TUPA-\d{4}-\d{6,}$/);
  assert.equal((await leer(ses.persona, privado + '/movimientos')).length, 1);
  assert.equal((await leer(ses.persona, '/api/borradores')).some(item => item.id === borrador.id), false);
  await leer(ses.otra, privado + '/constancia', 404);

  const mesa = '/api/mesa/tramites/' + borrador.id;
  assert.equal((await leer(ses.mesa, '/api/mesa/tramites')).some(item => item.id === borrador.id), true);
  const presentado = await leer(ses.mesa, mesa);
  await post(ses.mesa, mesa + '/derivaciones', { revision: presentado.expediente.revision, oficinaId: 1 }, 409);
  const recibido = await post(ses.mesa, mesa + '/recepcion', { revision: presentado.expediente.revision });
  assert.equal(recibido.expediente.estado, 'RECIBIDO');
  await post(ses.mesa, mesa + '/derivaciones', { revision: recibido.expediente.revision, oficinaId: 1 });
  assert.equal((await leer(ses.mesa, '/api/mesa/tramites')).some(item => item.id === borrador.id), false);

  const oficina = '/api/oficina/tramites/' + borrador.id;
  const asignado = await leer(ses.oficina, oficina);
  assert.equal(asignado.expediente.estado, 'EN_REVISION');
  await leer(ses.oficinaAjena, oficina, 404);
  await leer(ses.oficinaAjena, oficina + '/documentos/' + casillas[0].id, 404);
  assert.deepEqual(await (await peticion(ses.oficina, oficina + '/documentos/' + casillas[0].id)).body(), pdf);
  const observado = await post(ses.oficina, oficina + '/observaciones', {
    revision: asignado.expediente.revision, mensaje: 'Adjunta una nueva solicitud firmada.', requisitos: [casillas[0].id],
  });
  assert.equal(observado.expediente.estado, 'OBSERVADO');
  await post(ses.oficina, oficina + '/resolucion', { revision: observado.expediente.revision, mensaje: 'Fuera de estado' }, 409);

  const subsanar = privado + '/subsanaciones';
  const pendiente = await leer(ses.persona, subsanar + '/pendiente');
  assert.deepEqual(pendiente.requisitos.map(item => item.id), [casillas[0].id]);
  await leer(ses.otra, subsanar + '/pendiente', 404);
  const campos = { observacionId: String(pendiente.observacion.id), revision: String(pendiente.revision), respuesta: 'Adjunto la corrección.' };
  await escribir(ses.persona, subsanar, 'POST', { multipart: campos }, 400);
  const correcciones = { ...campos, ['requisito-' + casillas[0].id]: archivo(corregido, 'corregido.pdf') };
  const envio = await escribir(ses.persona, subsanar, 'POST', { multipart: correcciones });
  assert.deepEqual(await escribir(ses.persona, subsanar, 'POST', { multipart: correcciones }), envio);
  assert.deepEqual(await (await peticion(ses.persona, principal)).body(), corregido);
  assert.deepEqual(await (await peticion(ses.persona, segundo)).body(), pdf);

  const corregidoEnOficina = await leer(ses.oficina, oficina);
  assert.equal(corregidoEnOficina.expediente.oficinaActual, asignado.expediente.oficinaActual);
  assert.equal(corregidoEnOficina.expediente.estado, 'EN_REVISION');
  const resuelto = await post(ses.oficina, oficina + '/resolucion', {
    revision: corregidoEnOficina.expediente.revision, mensaje: 'Solicitud resuelta.',
  });
  const cierre = { revision: resuelto.expediente.revision, confirmado: true };
  await post(ses.oficina, oficina + '/cierre', { ...cierre, confirmado: false }, 400);
  await post(ses.oficina, oficina + '/cierre', cierre);
  await post(ses.oficina, oficina + '/cierre', cierre, 409);
  cerrada = await leer(ses.persona, privado + '/constancia');
  assert.equal(cerrada.estado, 'CERRADO');
  assert.equal(cerrada.numeroExpediente, simultaneas[0].numeroExpediente);
  assert.ok(Date.parse(cerrada.cerradoEn) >= Date.parse(cerrada.presentadoEn));
  assert.deepEqual((await leer(ses.persona, privado + '/movimientos')).map(item => item.accion),
    ['PRESENTACION', 'RECEPCION', 'DERIVACION', 'OBSERVACION', 'SUBSANACION', 'RESOLUCION', 'CIERRE']);
});

test('Notificaciones y reportes respetan la cuenta, los filtros y la oficina', async () => {
  assert.ok(cerrada, 'Se necesita el expediente cerrado del recorrido principal');
  const avisos = (await leer(ses.persona, '/api/notificaciones')).elementos;
  assert.equal(avisos.length, 7);
  assert.equal(new Set(avisos.map(item => item.accion)).size, 7);
  assert.equal((await leer(ses.persona, '/api/notificaciones/resumen')).noLeidas, 7);
  const lectura = '/api/notificaciones/' + avisos[0].id + '/lectura';
  await put(ses.otra, lectura, {}, 404);
  await put(ses.persona, lectura, {});
  await put(ses.persona, lectura, {});
  assert.equal((await leer(ses.persona, '/api/notificaciones?soloNoLeidas=true')).elementos.length, 6);
  const control = await nuevaSesion();
  await entrar(control, correos.persona, claves.persona);
  assert.equal((await leer(control, '/api/notificaciones/resumen')).noLeidas, 6);

  const dia = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'America/Lima' }).format(new Date(cerrada.presentadoEn));
  const reporte = '/api/reportes/tramites?desde=' + dia + '&hasta=' + dia;
  const general = await leer(ses.admin, reporte + '&estado=CERRADO&oficinaId=1');
  assert.equal(general.total, 1);
  assert.equal(general.cerrados, 1);
  assert.deepEqual(general.porEstado, [{ estado: 'CERRADO', total: 1 }]);
  assert.equal((await leer(ses.oficina, reporte)).total, 1);
  assert.equal((await leer(ses.oficinaAjena, reporte)).total, 0);
  await leer(ses.oficinaAjena, reporte + '&oficinaId=1', 403);
  await leer(ses.persona, reporte, 403);
  await leer(ses.admin, '/api/reportes/tramites?desde=2026-03-10&hasta=2026-03-09', 400);
});

test('Administración de catálogo, oficinas y cuentas con historial y revocación', async () => {
  const base = '/api/admin';
  const oficinas = base + '/oficinas';
  const cuentas = base + '/cuentas';
  const categorias = base + '/catalogo/categorias';
  const procedimientos = base + '/catalogo/procedimientos';
  await post(ses.admin, oficinas, { nombre: 'Oficina ficticia de integración' }, 201);
  const { id: oficinaId } = (await leer(ses.admin, oficinas)).find(item => item.nombre === 'Oficina ficticia de integración');
  await put(ses.admin, oficinas + '/' + oficinaId, { nombre: 'Oficina ficticia renombrada' });
  assert.equal((await leer(ses.admin, oficinas)).find(item => item.id === oficinaId).nombre, 'Oficina ficticia renombrada');

  const correo = 'oficina-integracion@example.test';
  await post(ses.admin, cuentas, { correo, nombre: 'Operador ficticio', rol: 'OFICINA', oficinaId, clave: claves.oficina }, 201);
  const operador = await nuevaSesion();
  await entrar(operador, correo, claves.oficina);
  const { id: cuentaId } = (await leer(ses.admin, cuentas)).find(item => item.correo === correo);
  await put(ses.admin, cuentas + '/' + cuentaId, { nombre: 'Operador ficticio', rol: 'OFICINA', oficinaId, habilitada: false });
  await leer(operador, '/api/sesion', 401);

  const categoria = await post(ses.admin, categorias, { codigo: 'integracion', nombre: 'Categoría de integración' }, 201);
  const original = { nombre: 'Ficha original de prueba', descripcion: 'Descripción de prueba', categoriaId: categoria.id,
    oficinaId, costo: 10.5, plazoDiasHabiles: 3, requisitos: [] };
  const creada = await post(ses.admin, procedimientos, { codigo: 'PRUEBA-INTEGRACION', ficha: original }, 201);
  const borrador = await post(ses.persona, '/api/borradores', {
    procedimientoCodigo: 'PRUEBA-INTEGRACION', asunto: 'Expediente de ficha histórica', descripcion: '',
  }, 201);
  const privado = '/api/tramites/' + borrador.id;
  await post(ses.persona, privado + '/presentacion', { revision: borrador.revision, confirmada: true });
  const nueva = { ...original, nombre: 'Ficha actualizada de prueba', costo: 18, requisitos: [
    { nombre: 'Documento nuevo', descripcion: 'Adjunta el PDF.', obligatorio: true, formatos: ['PDF'] },
  ] };
  const item = procedimientos + '/' + creada.ficha.id;
  await put(ses.admin, item + '/version', { version: 1, ficha: nueva }, 200);
  await put(ses.admin, item + '/version', { version: 1, ficha: nueva }, 409);
  assert.equal((await leer(ses.publica, '/api/procedimientos/PRUEBA-INTEGRACION')).requisitos[0].nombre, 'Documento nuevo');
  assert.equal((await leer(ses.persona, privado + '/constancia')).procedimientoNombre, original.nombre);
  await put(ses.admin, item + '/visibilidad', { publicado: false });
  await leer(ses.publica, '/api/procedimientos/PRUEBA-INTEGRACION', 404);
  await put(ses.admin, item + '/visibilidad', { publicado: true });
  assert.equal((await leer(ses.publica, '/api/procedimientos/PRUEBA-INTEGRACION')).procedimiento.costo, 18);
});

test('Centro de ayuda con tickets propios y una respuesta por consulta', async () => {
  const tickets = '/api/ayuda/tickets';
  const asunto = 'Consulta de integración';
  await post(ses.persona, tickets, { asunto, descripcion: 'Quiero consultar mi expediente.' }, 201);
  const [ticket] = await leer(ses.persona, tickets);
  assert.equal(ticket.asunto, asunto);
  assert.deepEqual(await leer(ses.otra, tickets), []);
  const respuesta = '/api/admin/tickets/' + ticket.id + '/respuesta';
  await put(ses.otra, respuesta, { mensaje: 'No corresponde' }, 403);
  await put(ses.admin, respuesta, { mensaje: 'Consulta el historial de tu expediente.' });
  await put(ses.admin, respuesta, { mensaje: 'Respuesta duplicada' }, 409);
  assert.equal((await leer(ses.persona, tickets))[0].respuesta, 'Consulta el historial de tu expediente.');
});

test('Edge móvil: navegación pública con teclado, acceso, archivo, avisos y ayuda', async () => {
  assert.ok(cerrada, 'Se necesita el expediente cerrado del recorrido principal');
  const browser = await chromium.launch({ channel: process.env.TUPA_TEST_NAVEGADOR ?? 'msedge', headless: true });
  try {
    const pagina = await browser.newPage({ viewport: { width: 390, height: 844 } });
    pagina.setDefaultTimeout(14000);
    await pagina.goto(web);
    const primerEnlace = pagina.getByRole('link', { name: 'Saltar al contenido' });
    await primerEnlace.waitFor({ state: 'attached' });
    await pagina.locator('body').press('Tab');
    assert.equal(await primerEnlace.evaluate(elemento => document.activeElement === elemento), true);
    await pagina.keyboard.press('Enter');
    await pagina.waitForFunction(() => document.activeElement?.id === 'contenido');
    await pagina.getByRole('link', { name: 'Consultar el TUPA', exact: true }).click();
    await pagina.getByLabel('Buscar procedimiento').fill('constancia');
    await pagina.getByRole('button', { name: 'Buscar', exact: true }).click();
    await pagina.getByRole('link', { name: 'Ver detalle de Constancia de estudios de ejemplo' }).click();
    await pagina.getByRole('heading', { name: 'Requisitos', exact: true }).waitFor();

    await pagina.getByRole('link', { name: 'Iniciar trámite', exact: true }).click();
    await pagina.getByLabel('Correo electrónico').fill(correos.persona);
    await pagina.getByLabel('Contraseña', { exact: true }).fill(claves.persona);
    await pagina.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
    await pagina.getByRole('heading', { name: 'Datos del trámite', exact: true }).waitFor();
    await pagina.getByLabel('Asunto de la solicitud').fill('Borrador desde Edge');
    await pagina.getByRole('button', { name: 'Guardar borrador', exact: true }).click();
    await pagina.getByText('Borrador guardado.', { exact: true }).waitFor();
    await pagina.getByRole('link', { name: 'Ir a Mis trámites' }).click();
    await pagina.getByRole('button', { name: 'Archivados', exact: true }).click();
    await pagina.getByRole('link', { name: 'Ver constancia de Expediente de integración' }).click();
    await pagina.getByText(cerrada.numeroExpediente, { exact: true }).waitFor();
    await pagina.getByText('Expediente cerrado y archivado', { exact: true }).waitFor();
    await pagina.getByRole('link', { name: /^Notificaciones/ }).click();
    await pagina.getByRole('heading', { name: 'Notificaciones', exact: true }).waitFor();
    assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth), 390);
    await pagina.goto(web + '/mis-tramites/ayuda');
    await pagina.getByText('Consulta el historial de tu expediente.', { exact: true }).waitFor();
  } finally {
    await browser.close();
  }
});
