import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Route, Routes } from 'react-router-dom';
import { Catalogo, FichaProcedimiento } from './catalogo';
import { EditarBorrador, MisTramites, NuevoBorrador } from './borradores';
import { DocumentosBorrador } from './documentos';
import { ConstanciaTramite, RevisionTramite } from './presentacion';
import { BandejaMesa, DetalleMesa } from './mesa';
import { BandejaOficina, DetalleOficina } from './oficina';
import { SubsanarExpediente } from './subsanacion';
import { EnlaceNotificaciones, Notificaciones, ProveedorNotificaciones } from './notificaciones';
import { ReportesTramites } from './reportes';
import { Administracion, CuentasAdmin, OficinasAdmin } from './administracion';
import { CatalogoAdmin } from './catalogo-admin';
import { Ayuda } from './ayuda';
import { Acceso, EnlaceSesion, ProveedorSesion, RequiereSesion } from './sesion';
import './styles.css';

function Inicio() {
  return (
    <>
      <section className="hero">
        <p className="overline">Plataforma de trámites UNSAAC</p>
        <h1>Tus trámites, más claros y fáciles de seguir</h1>
        <p>Consulta los procedimientos, sus requisitos y la oficina responsable.</p>
        <Link className="button button-light" to="/catalogo">Consultar el TUPA</Link>
      </section>
      <section className="home-section" aria-labelledby="inicio-acciones">
        <h2 id="inicio-acciones">Antes de iniciar un trámite</h2>
        <div className="home-grid">
          <article className="card">
            <h3>Busca un procedimiento</h3>
            <p>Encuentra tu trámite por nombre, palabra clave o categoría.</p>
            <Link to="/catalogo">Explorar el catálogo →</Link>
          </article>
          <article className="card">
            <h3>Revisa la ficha</h3>
            <p>Consulta los requisitos, el costo y el plazo desde el detalle de cada procedimiento.</p>
          </article>
        </div>
      </section>
    </>
  );
}

function App() {
  return (
    <>
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <header className="topbar">
        <div className="shell topbar-inner">
          <Link className="brand" to="/">
            <span className="brand-mark" aria-hidden="true">U</span>
            <span>UNSAAC<small>Trámites en línea</small></span>
          </Link>
          <nav aria-label="Navegación principal">
            <NavLink to="/" end>Inicio</NavLink>
            <NavLink to="/catalogo">Trámites TUPA</NavLink>
            <EnlaceNotificaciones />
            <EnlaceSesion />
          </nav>
        </div>
      </header>
      <main id="contenido" className="shell" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/catalogo" element={<Catalogo />} />
          <Route path="/catalogo/:codigo" element={<FichaProcedimiento />} />
          <Route path="/acceso" element={<Acceso />} />
          <Route path="/mis-tramites" element={<RequiereSesion><MisTramites /></RequiereSesion>} />
          <Route path="/mis-tramites/notificaciones" element={<RequiereSesion><Notificaciones /></RequiereSesion>} />
          <Route path="/mis-tramites/ayuda" element={<RequiereSesion><Ayuda /></RequiereSesion>} />
          <Route path="/mis-tramites/nuevo" element={<RequiereSesion><NuevoBorrador /></RequiereSesion>} />
          <Route path="/mis-tramites/:id" element={<RequiereSesion><EditarBorrador /></RequiereSesion>} />
          <Route path="/mis-tramites/:id/documentos" element={<RequiereSesion><DocumentosBorrador /></RequiereSesion>} />
          <Route path="/mis-tramites/:id/revision" element={<RequiereSesion><RevisionTramite /></RequiereSesion>} />
          <Route path="/mis-tramites/:id/constancia" element={<RequiereSesion><ConstanciaTramite /></RequiereSesion>} />
          <Route path="/mis-tramites/:id/subsanacion" element={<RequiereSesion><SubsanarExpediente /></RequiereSesion>} />
          <Route path="/mesa-de-partes" element={<RequiereSesion roles={['MESA_PARTES']}><BandejaMesa /></RequiereSesion>} />
          <Route path="/mesa-de-partes/:id" element={<RequiereSesion roles={['MESA_PARTES']}><DetalleMesa /></RequiereSesion>} />
          <Route path="/oficina" element={<RequiereSesion roles={['OFICINA']}><BandejaOficina /></RequiereSesion>} />
          <Route path="/oficina/:id" element={<RequiereSesion roles={['OFICINA']}><DetalleOficina /></RequiereSesion>} />
          <Route path="/reportes" element={<RequiereSesion roles={['ADMINISTRADOR', 'OFICINA']}><ReportesTramites /></RequiereSesion>} />
          <Route path="/administracion" element={<RequiereSesion roles={['ADMINISTRADOR']}><Administracion /></RequiereSesion>} />
          <Route path="/administracion/catalogo" element={<RequiereSesion roles={['ADMINISTRADOR']}><CatalogoAdmin /></RequiereSesion>} />
          <Route path="/administracion/cuentas" element={<RequiereSesion roles={['ADMINISTRADOR']}><CuentasAdmin /></RequiereSesion>} />
          <Route path="/administracion/oficinas" element={<RequiereSesion roles={['ADMINISTRADOR']}><OficinasAdmin /></RequiereSesion>} />
          <Route path="/administracion/ayuda" element={<RequiereSesion roles={['ADMINISTRADOR']}><Ayuda gestion /></RequiereSesion>} />
          <Route path="*" element={<section><h1>Página no disponible</h1><Link to="/catalogo">Ir al catálogo</Link></section>} />
        </Routes>
      </main>
      <footer className="shell footer">UNSAAC · Proyecto académico con datos de demostración</footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter><ProveedorSesion><ProveedorNotificaciones><App /></ProveedorNotificaciones></ProveedorSesion></BrowserRouter>
  </StrictMode>,
);
