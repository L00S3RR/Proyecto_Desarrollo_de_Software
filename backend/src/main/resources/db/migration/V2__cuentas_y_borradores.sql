CREATE TABLE cuenta (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    correo VARCHAR(254) NOT NULL UNIQUE,
    nombre VARCHAR(120) NOT NULL,
    clave_hash VARCHAR(100) NOT NULL,
    habilitada BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE tramite (
    id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    solicitante_id BIGINT NOT NULL,
    version_procedimiento_id BIGINT NOT NULL,
    estado VARCHAR(32) NOT NULL DEFAULT 'BORRADOR',
    asunto VARCHAR(150) NOT NULL,
    descripcion VARCHAR(2000) NOT NULL,
    revision INT NOT NULL DEFAULT 0,
    creado_en TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    actualizado_en TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    FOREIGN KEY (solicitante_id) REFERENCES cuenta(id),
    FOREIGN KEY (version_procedimiento_id) REFERENCES version_procedimiento(id),
    INDEX idx_tramite_solicitante_estado_fecha (solicitante_id, estado, actualizado_en)
);
