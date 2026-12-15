ALTER TABLE cuenta
    DROP CHECK chk_cuenta_rol,
    ADD COLUMN oficina_id BIGINT NULL,
    ADD CONSTRAINT fk_cuenta_oficina FOREIGN KEY (oficina_id) REFERENCES oficina(id),
    ADD CONSTRAINT chk_cuenta_rol_oficina CHECK (
        (rol = 'OFICINA' AND oficina_id IS NOT NULL) OR
        (rol IN ('SOLICITANTE', 'MESA_PARTES') AND oficina_id IS NULL)
    );

ALTER TABLE movimiento_tramite ADD COLUMN mensaje VARCHAR(2000);

CREATE INDEX idx_tramite_oficina_estado_fecha ON tramite (oficina_actual_id, estado, actualizado_en);
