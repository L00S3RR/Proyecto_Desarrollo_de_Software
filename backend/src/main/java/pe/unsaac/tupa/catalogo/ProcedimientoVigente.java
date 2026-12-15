package pe.unsaac.tupa.catalogo;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "procedimiento_vigente")
class ProcedimientoVigente {
    @Id
    Long id;
    String codigo;
    String nombre;
    String categoria;
    @Column(name = "categoria_codigo")
    String categoriaCodigo;
    String descripcion;
    String oficina;
    BigDecimal costo;
    @Column(name = "plazo_dias_habiles")
    Integer plazoDiasHabiles;

    @OneToMany(mappedBy = "procedimiento", fetch = FetchType.LAZY)
    @OrderBy("orden ASC, id ASC")
    List<Requisito> requisitos = new ArrayList<>();

    protected ProcedimientoVigente() {}
}
