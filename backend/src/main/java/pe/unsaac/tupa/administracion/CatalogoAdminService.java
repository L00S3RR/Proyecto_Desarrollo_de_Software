package pe.unsaac.tupa.administracion;

import java.math.BigDecimal;
import java.sql.Types;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.*;

@Service
class CatalogoAdminService {
    private static final String ULTIMAS_FICHAS = """
            FROM procedimiento p JOIN version_procedimiento v ON v.procedimiento_id = p.id
            WHERE v.version = (SELECT MAX(v2.version) FROM version_procedimiento v2 WHERE v2.procedimiento_id = p.id)
            """;
    private final JdbcClient jdbc;

    CatalogoAdminService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<Resumen> listar() {
        return jdbc.sql("SELECT p.id, p.codigo, p.publicado, v.nombre, v.version " + ULTIMAS_FICHAS
                + " ORDER BY v.nombre, p.codigo").query(Resumen.class).list();
    }

    @Transactional(readOnly = true)
    Detalle detalle(long id) {
        var ficha = jdbc.sql("""
                SELECT p.id, p.codigo, p.publicado, v.id AS version_id, v.version, v.nombre, v.descripcion,
                       v.categoria_id, v.oficina_id, v.costo, v.plazo_dias_habiles
                """ + ULTIMAS_FICHAS + " AND p.id = :id").param("id", id).query(FichaGuardada.class)
                .optional().orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Procedimiento no disponible"));
        var requisitos = jdbc.sql("""
                SELECT nombre, descripcion, obligatorio, formatos_permitidos
                FROM requisito WHERE version_id = :id ORDER BY orden, id
                """).param("id", ficha.versionId()).query(RequisitoGuardado.class).list();
        return new Detalle(ficha, requisitos);
    }

    @Transactional
    Detalle crear(String codigo, CatalogoAdminController.Ficha ficha) {
        var clave = new GeneratedKeyHolder();
        try {
            jdbc.sql("INSERT INTO procedimiento (codigo) VALUES (:codigo)")
                    .param("codigo", codigo.toUpperCase(Locale.ROOT)).update(clave, "id");
        } catch (DuplicateKeyException error) {
            throw new ResponseStatusException(CONFLICT, "Ya existe un procedimiento con ese código");
        }
        long id = clave.getKey().longValue();
        guardarFicha(id, 1, ficha);
        return detalle(id);
    }

    @Transactional
    Detalle publicarVersion(long id, int esperada, CatalogoAdminController.Ficha ficha) {
        bloquear(id);
        int actual = jdbc.sql("SELECT MAX(version) FROM version_procedimiento WHERE procedimiento_id = :id")
                .param("id", id).query(Integer.class).single();
        if (actual != esperada) {
            throw new ResponseStatusException(CONFLICT, "Ya existe una edición más reciente");
        }
        guardarFicha(id, actual + 1, ficha);
        return detalle(id);
    }

    @Transactional
    void visibilidad(long id, boolean publicado) {
        bloquear(id);
        jdbc.sql("UPDATE procedimiento SET publicado = :publicado WHERE id = :id")
                .param("id", id).param("publicado", publicado).update();
    }

    List<Categoria> categorias() {
        return jdbc.sql("SELECT id, codigo, nombre FROM categoria ORDER BY nombre, id").query(Categoria.class).list();
    }

    Categoria crearCategoria(String codigo, String nombre) {
        String codigoNormalizado = codigo.toLowerCase(Locale.ROOT);
        String nombreNormalizado = nombre.strip();
        var clave = new GeneratedKeyHolder();
        try {
            jdbc.sql("INSERT INTO categoria (codigo, nombre) VALUES (:codigo, :nombre)")
                    .param("codigo", codigoNormalizado).param("nombre", nombreNormalizado).update(clave, "id");
        } catch (DuplicateKeyException error) {
            throw new ResponseStatusException(CONFLICT, "Ya existe una categoría con ese código");
        }
        return new Categoria(clave.getKey().longValue(), codigoNormalizado, nombreNormalizado);
    }

    private void bloquear(long id) {
        jdbc.sql("SELECT id FROM procedimiento WHERE id = :id FOR UPDATE").param("id", id).query(Long.class)
                .optional().orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Procedimiento no disponible"));
    }

    private void guardarFicha(long id, int version, CatalogoAdminController.Ficha ficha) {
        boolean referencias = jdbc.sql("""
                SELECT EXISTS(SELECT 1 FROM categoria WHERE id = :categoria)
                   AND EXISTS(SELECT 1 FROM oficina WHERE id = :oficina)
                """).param("categoria", ficha.categoriaId()).param("oficina", ficha.oficinaId()).query(Boolean.class).single();
        if (!referencias) throw new ResponseStatusException(BAD_REQUEST, "Selecciona una categoría y una oficina válidas");

        var clave = new GeneratedKeyHolder();
        jdbc.sql("""
                INSERT INTO version_procedimiento
                    (procedimiento_id, version, categoria_id, oficina_id, nombre, descripcion, costo, plazo_dias_habiles, vigente_desde)
                VALUES (:id, :version, :categoria, :oficina, :nombre, :descripcion, :costo, :plazo, CURRENT_DATE)
                """).param("id", id).param("version", version).param("categoria", ficha.categoriaId()).param("oficina", ficha.oficinaId())
                .param("nombre", ficha.nombre().strip()).param("descripcion", ficha.descripcion().strip())
                .param("costo", ficha.costo(), Types.DECIMAL).param("plazo", ficha.plazoDiasHabiles(), Types.INTEGER)
                .update(clave, "id");
        int orden = 0;
        for (var requisito : ficha.requisitos()) {
            String formatos = requisito.formatos().stream().distinct().map(Enum::name).collect(Collectors.joining(", "));
            jdbc.sql("""
                    INSERT INTO requisito (version_id, nombre, descripcion, obligatorio, formatos_permitidos, orden)
                    VALUES (:version, :nombre, :descripcion, :obligatorio, :formatos, :orden)
                    """).param("version", clave.getKey().longValue()).param("nombre", requisito.nombre().strip())
                    .param("descripcion", requisito.descripcion().strip()).param("obligatorio", requisito.obligatorio())
                    .param("formatos", formatos).param("orden", ++orden).update();
        }
    }

    record Resumen(long id, String codigo, boolean publicado, String nombre, int version) {}
    record Categoria(long id, String codigo, String nombre) {}
    record FichaGuardada(long id, String codigo, boolean publicado, long versionId, int version, String nombre,
                         String descripcion, long categoriaId, long oficinaId, BigDecimal costo, Integer plazoDiasHabiles) {}
    record RequisitoGuardado(String nombre, String descripcion, boolean obligatorio, String formatosPermitidos) {}
    record Detalle(FichaGuardada ficha, List<RequisitoGuardado> requisitos) {}
}
