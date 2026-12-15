INSERT INTO categoria (id, codigo, nombre) VALUES
    (1, 'academicos', 'Académicos'),
    (2, 'administrativos', 'Administrativos');

INSERT INTO oficina (id, nombre) VALUES
    (1, 'Oficina académica de ejemplo'),
    (2, 'Oficina administrativa de ejemplo');

INSERT INTO procedimiento (id, codigo) VALUES (1, 'DEMO-001'), (2, 'DEMO-002');

INSERT INTO version_procedimiento
    (id, procedimiento_id, version, categoria_id, oficina_id, nombre, descripcion, costo,
     plazo_dias_habiles, vigente_desde)
VALUES
    (1, 1, 1, 1, 1, 'Constancia de estudios de ejemplo',
     'Consulta los requisitos de un procedimiento académico de demostración.', 12.50, 5, '2020-01-01'),
    (2, 2, 1, 2, 2, 'Solicitud de acceso a información de ejemplo',
     'Consulta cómo se presenta una solicitud administrativa de demostración.', 0, 10, '2020-01-01');

INSERT INTO requisito (version_id, nombre, descripcion, obligatorio, formatos_permitidos, orden) VALUES
    (1, 'Solicitud firmada', 'Adjunta la solicitud completada y firmada.', TRUE, 'PDF', 1),
    (1, 'Comprobante de pago', 'Adjunta el comprobante de ejemplo correspondiente a la solicitud.', TRUE, 'PDF, JPG', 2),
    (2, 'Solicitud con el detalle del pedido', 'Describe qué información deseas consultar.', TRUE, 'PDF', 1),
    (2, 'Documento complementario', 'Adjunta información que ayude a identificar tu pedido, si aplica.', FALSE, 'PDF', 2);
