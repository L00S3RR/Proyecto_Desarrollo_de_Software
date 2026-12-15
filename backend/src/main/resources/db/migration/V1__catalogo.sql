CREATE TABLE categoria (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    codigo VARCHAR(40) NOT NULL UNIQUE,
    nombre VARCHAR(100) NOT NULL
);

CREATE TABLE oficina (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    nombre VARCHAR(150) NOT NULL
);

CREATE TABLE procedimiento (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    codigo VARCHAR(40) NOT NULL UNIQUE
);

CREATE TABLE version_procedimiento (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    procedimiento_id BIGINT NOT NULL,
    version INT NOT NULL,
    categoria_id BIGINT NOT NULL,
    oficina_id BIGINT NOT NULL,
    nombre VARCHAR(180) NOT NULL,
    descripcion VARCHAR(1000) NOT NULL,
    costo DECIMAL(10, 2),
    plazo_dias_habiles INT,
    vigente_desde DATE NOT NULL,
    vigente_hasta DATE,
    UNIQUE (procedimiento_id, version),
    FOREIGN KEY (procedimiento_id) REFERENCES procedimiento(id),
    FOREIGN KEY (categoria_id) REFERENCES categoria(id),
    FOREIGN KEY (oficina_id) REFERENCES oficina(id),
    CHECK (costo >= 0),
    CHECK (plazo_dias_habiles > 0),
    CHECK (vigente_hasta IS NULL OR vigente_hasta >= vigente_desde)
);

CREATE TABLE requisito (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    version_id BIGINT NOT NULL,
    nombre VARCHAR(160) NOT NULL,
    descripcion VARCHAR(1000) NOT NULL,
    obligatorio BOOLEAN NOT NULL,
    formatos_permitidos VARCHAR(120),
    orden INT NOT NULL,
    UNIQUE (version_id, orden),
    FOREIGN KEY (version_id) REFERENCES version_procedimiento(id)
);

CREATE VIEW procedimiento_vigente AS
SELECT v.id, p.codigo, v.nombre, c.nombre AS categoria, c.codigo AS categoria_codigo,
       v.descripcion, o.nombre AS oficina, v.costo, v.plazo_dias_habiles
FROM version_procedimiento v
JOIN procedimiento p ON p.id = v.procedimiento_id
JOIN categoria c ON c.id = v.categoria_id
JOIN oficina o ON o.id = v.oficina_id
WHERE v.vigente_desde <= CURRENT_DATE
  AND (v.vigente_hasta IS NULL OR CURRENT_DATE < v.vigente_hasta)
  AND NOT EXISTS (
    SELECT 1 FROM version_procedimiento posterior
    WHERE posterior.procedimiento_id = v.procedimiento_id
      AND posterior.version > v.version
      AND posterior.vigente_desde <= CURRENT_DATE
      AND (posterior.vigente_hasta IS NULL OR CURRENT_DATE < posterior.vigente_hasta)
  );
