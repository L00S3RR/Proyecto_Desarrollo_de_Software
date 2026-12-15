package pe.unsaac.tupa.catalogo;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface CatalogoRepository extends JpaRepository<ProcedimientoVigente, Long> {
    @Query("""
        select p from ProcedimientoVigente p
        where (:categoria is null or p.categoriaCodigo = :categoria)
          and (:termino is null
               or locate(:termino, lower(p.nombre)) > 0
               or locate(:termino, lower(p.descripcion)) > 0
               or locate(:termino, lower(p.codigo)) > 0)
        order by p.nombre, p.codigo
        """)
    Slice<ProcedimientoVigente> buscar(String termino, String categoria, Pageable pageable);

    Optional<ProcedimientoVigente> findByCodigo(String codigo);

    @Query("""
        select distinct p.categoriaCodigo as codigo, p.categoria as nombre
        from ProcedimientoVigente p order by p.categoria
        """)
    List<CategoriaResumen> categorias();

    interface CategoriaResumen {
        String getCodigo();
        String getNombre();
    }
}
