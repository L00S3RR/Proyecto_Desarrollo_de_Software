ALTER TABLE cuenta ADD COLUMN version_acceso BIGINT NOT NULL DEFAULT 0;
ALTER TABLE procedimiento ADD COLUMN publicado BOOLEAN NOT NULL DEFAULT TRUE;

CREATE OR REPLACE VIEW procedimiento_vigente AS
SELECT v.id, p.codigo, v.nombre, c.nombre AS categoria, c.codigo AS categoria_codigo,
       v.descripcion, o.nombre AS oficina, v.costo, v.plazo_dias_habiles
FROM version_procedimiento v
JOIN procedimiento p ON p.id = v.procedimiento_id
JOIN categoria c ON c.id = v.categoria_id
JOIN oficina o ON o.id = v.oficina_id
WHERE p.publicado AND v.vigente_desde <= CURRENT_DATE
  AND (v.vigente_hasta IS NULL OR CURRENT_DATE < v.vigente_hasta)
  AND NOT EXISTS (
    SELECT 1 FROM version_procedimiento posterior
    WHERE posterior.procedimiento_id = v.procedimiento_id
      AND posterior.version > v.version
      AND posterior.vigente_desde <= CURRENT_DATE
      AND (posterior.vigente_hasta IS NULL OR CURRENT_DATE < posterior.vigente_hasta)
  );

CREATE TABLE ticket (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    solicitante_id BIGINT NOT NULL,
    asunto VARCHAR(150) NOT NULL,
    descripcion VARCHAR(2000) NOT NULL,
    creado_en TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    respuesta VARCHAR(2000),
    respondido_por BIGINT,
    respondido_en TIMESTAMP(6),
    FOREIGN KEY (solicitante_id) REFERENCES cuenta(id),
    FOREIGN KEY (respondido_por) REFERENCES cuenta(id),
    INDEX idx_ticket_solicitante (solicitante_id, id)
);
