ALTER TABLE cuenta
    DROP CHECK chk_cuenta_rol_oficina,
    ADD CONSTRAINT chk_cuenta_rol_oficina CHECK (
        (rol = 'OFICINA' AND oficina_id IS NOT NULL) OR
        (rol IN ('SOLICITANTE', 'MESA_PARTES', 'ADMINISTRADOR') AND oficina_id IS NULL)
    );

CREATE INDEX idx_tramite_presentado_oficina_estado ON tramite (presentado_en, oficina_actual_id, estado);
