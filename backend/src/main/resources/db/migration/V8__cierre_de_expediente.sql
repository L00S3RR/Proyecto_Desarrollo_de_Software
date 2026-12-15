ALTER TABLE tramite
    ADD COLUMN cerrado_en TIMESTAMP(6) NULL,
    ADD CONSTRAINT chk_tramite_fecha_cierre CHECK (
        (estado = 'CERRADO' AND cerrado_en IS NOT NULL) OR
        (estado <> 'CERRADO' AND cerrado_en IS NULL)
    );
