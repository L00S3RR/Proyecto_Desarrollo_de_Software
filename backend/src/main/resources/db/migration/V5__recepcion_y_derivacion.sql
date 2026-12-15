ALTER TABLE cuenta
    ADD COLUMN rol VARCHAR(20) NOT NULL DEFAULT 'SOLICITANTE',
    ADD CONSTRAINT chk_cuenta_rol CHECK (rol IN ('SOLICITANTE', 'MESA_PARTES'));

ALTER TABLE tramite
    ADD COLUMN oficina_actual_id BIGINT NULL,
    ADD CONSTRAINT fk_tramite_oficina_actual FOREIGN KEY (oficina_actual_id) REFERENCES oficina(id),
    ADD INDEX idx_tramite_estado_presentado (estado, presentado_en);

ALTER TABLE movimiento_tramite
    ADD COLUMN oficina_destino_id BIGINT NULL,
    ADD CONSTRAINT fk_movimiento_oficina_destino FOREIGN KEY (oficina_destino_id) REFERENCES oficina(id);
