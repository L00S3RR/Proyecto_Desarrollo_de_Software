package pe.unsaac.tupa.catalogo;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "requisito")
class Requisito {
    @Id
    Long id;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "version_id")
    ProcedimientoVigente procedimiento;
    String nombre;
    String descripcion;
    boolean obligatorio;
    @Column(name = "formatos_permitidos")
    String formatosPermitidos;
    int orden;

    protected Requisito() {}
}
