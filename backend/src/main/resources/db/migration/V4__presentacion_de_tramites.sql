ALTER TABLE tramite
    ADD COLUMN numero_expediente VARCHAR(48),
    ADD COLUMN presentado_en TIMESTAMP(6) NULL,
    ADD CONSTRAINT uq_tramite_numero_expediente UNIQUE (numero_expediente),
    ADD INDEX idx_tramite_solicitante_presentado (solicitante_id, presentado_en);

CREATE TABLE movimiento_tramite (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    tramite_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    responsable_id BIGINT NOT NULL,
    accion VARCHAR(32) NOT NULL,
    estado_anterior VARCHAR(32) NOT NULL,
    estado_nuevo VARCHAR(32) NOT NULL,
    ocurrido_en TIMESTAMP(6) NOT NULL,
    FOREIGN KEY (tramite_id) REFERENCES tramite(id),
    FOREIGN KEY (responsable_id) REFERENCES cuenta(id),
    INDEX idx_movimiento_tramite_fecha (tramite_id, ocurrido_en, id)
);
