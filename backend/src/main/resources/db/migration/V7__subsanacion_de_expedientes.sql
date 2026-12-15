ALTER TABLE movimiento_tramite
    ADD COLUMN subsanacion_de_id BIGINT NULL,
    ADD CONSTRAINT uq_subsanacion_por_observacion UNIQUE (subsanacion_de_id),
    ADD CONSTRAINT fk_subsanacion_observacion FOREIGN KEY (subsanacion_de_id) REFERENCES movimiento_tramite(id);

CREATE TABLE observacion_requisito (
    observacion_id BIGINT NOT NULL,
    requisito_id BIGINT NOT NULL,
    PRIMARY KEY (observacion_id, requisito_id),
    FOREIGN KEY (observacion_id) REFERENCES movimiento_tramite(id),
    FOREIGN KEY (requisito_id) REFERENCES requisito(id)
);

CREATE TABLE documento_version_anterior (
    observacion_id BIGINT NOT NULL,
    requisito_id BIGINT NOT NULL,
    clave CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
    nombre VARCHAR(180) NOT NULL,
    tipo VARCHAR(40) NOT NULL,
    tamano BIGINT NOT NULL,
    PRIMARY KEY (observacion_id, requisito_id),
    FOREIGN KEY (observacion_id, requisito_id) REFERENCES observacion_requisito(observacion_id, requisito_id),
    CHECK (tamano > 0)
);
