package pe.unsaac.tupa.tramites;

import java.time.Instant;

record Borrador(String id, String procedimientoCodigo, String procedimientoNombre, String asunto,
                String descripcion, int revision, Instant actualizadoEn) {}
