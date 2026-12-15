package pe.unsaac.tupa.tramites;

import java.time.Instant;

record Constancia(String id, String numeroExpediente, Instant presentadoEn, String procedimientoCodigo,
                  String procedimientoNombre, String solicitante, String asunto, String estado, Instant cerradoEn) {}
