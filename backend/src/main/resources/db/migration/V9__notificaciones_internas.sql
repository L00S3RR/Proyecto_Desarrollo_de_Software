CREATE TABLE notificacion (
    movimiento_id BIGINT PRIMARY KEY,
    destinatario_id BIGINT NOT NULL,
    leida_en TIMESTAMP(6) NULL,
    FOREIGN KEY (movimiento_id) REFERENCES movimiento_tramite(id),
    FOREIGN KEY (destinatario_id) REFERENCES cuenta(id),
    INDEX idx_notificacion_destinatario_lectura (destinatario_id, leida_en, movimiento_id)
);

INSERT INTO notificacion (movimiento_id, destinatario_id, leida_en)
SELECT m.id, t.solicitante_id, CURRENT_TIMESTAMP(6)
FROM movimiento_tramite m
JOIN tramite t ON t.id = m.tramite_id
WHERE t.numero_expediente IS NOT NULL
  AND m.accion IN ('PRESENTACION', 'RECEPCION', 'DERIVACION', 'OBSERVACION', 'SUBSANACION', 'RESOLUCION', 'CIERRE');
