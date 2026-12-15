CREATE TABLE documento_borrador (
    tramite_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    requisito_id BIGINT NOT NULL,
    clave CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
    nombre VARCHAR(180) NOT NULL,
    tipo VARCHAR(40) NOT NULL,
    tamano BIGINT NOT NULL,
    PRIMARY KEY (tramite_id, requisito_id),
    FOREIGN KEY (tramite_id) REFERENCES tramite(id),
    FOREIGN KEY (requisito_id) REFERENCES requisito(id),
    CHECK (tamano > 0)
);
