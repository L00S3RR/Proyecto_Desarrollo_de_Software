package pe.unsaac.tupa.catalogo;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/admin/procedimientos")
@Transactional
class AdminCatalogoController {
    private final JdbcClient jdbc;

    AdminCatalogoController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping
    List<Fila> listar() {
        return jdbc.sql("""
                SELECT p.id, p.codigo, v.nombre, c.nombre AS categoria, o.nombre AS oficina,
                       v.costo, v.plazo_dias_habiles, v.version, v.vigente_desde
                FROM procedimiento p
                JOIN version_procedimiento v ON v.procedimiento_id = p.id
                JOIN categoria c ON c.id = v.categoria_id
                JOIN oficina o ON o.id = v.oficina_id
                WHERE v.vigente_hasta IS NULL
                ORDER BY p.codigo, v.version DESC
                """).query(Fila.class).list();
    }

    @PostMapping("/{id}/version")
    @ResponseStatus(HttpStatus.CREATED)
    Fila nuevaVersion(@PathVariable long id, @Valid @RequestBody NuevaVersion datos) {
        var actual = jdbc.sql("""
                SELECT v.categoria_id, v.oficina_id, v.version
                FROM version_procedimiento v
                WHERE v.procedimiento_id = :id AND v.vigente_hasta IS NULL
                ORDER BY v.version DESC LIMIT 1
                """).param("id", id).query(VersionActual.class).optional()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Procedimiento no disponible"));

        jdbc.sql("""
                UPDATE version_procedimiento SET vigente_hasta = CURRENT_DATE
                WHERE procedimiento_id = :id AND vigente_hasta IS NULL
                """).param("id", id).update();

        jdbc.sql("""
                INSERT INTO version_procedimiento
                    (procedimiento_id, version, categoria_id, oficina_id, nombre, descripcion,
                     costo, plazo_dias_habiles, vigente_desde)
                VALUES (:id, :version, :categoria, :oficina, :nombre, :descripcion,
                        :costo, :plazo, CURRENT_DATE)
                """).param("id", id).param("version", actual.version() + 1)
                .param("categoria", datos.categoriaId()).param("oficina", datos.oficinaId())
                .param("nombre", datos.nombre()).param("descripcion", datos.descripcion())
                .param("costo", datos.costo()).param("plazo", datos.plazoDiasHabiles()).update();

        return listar().stream().filter(f -> f.codigo().equals(
                jdbc.sql("SELECT codigo FROM procedimiento WHERE id = :id").param("id", id)
                        .query(String.class).single())).findFirst().orElseThrow();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    Fila crear(@Valid @RequestBody NuevoProcedimiento datos) {
        var id = jdbc.sql("INSERT INTO procedimiento (codigo) VALUES (:codigo)")
                .param("codigo", datos.codigo()).update();
        var procId = jdbc.sql("SELECT id FROM procedimiento WHERE codigo = :codigo")
                .param("codigo", datos.codigo()).query(Long.class).single();
        jdbc.sql("""
                INSERT INTO version_procedimiento
                    (procedimiento_id, version, categoria_id, oficina_id, nombre, descripcion,
                     costo, plazo_dias_habiles, vigente_desde)
                VALUES (:id, 1, :categoria, :oficina, :nombre, :descripcion, :costo, :plazo, CURRENT_DATE)
                """).param("id", procId).param("categoria", datos.categoriaId())
                .param("oficina", datos.oficinaId()).param("nombre", datos.nombre())
                .param("descripcion", datos.descripcion()).param("costo", datos.costo())
                .param("plazo", datos.plazoDiasHabiles()).update();
        return listar().stream().filter(f -> f.codigo().equals(datos.codigo())).findFirst().orElseThrow();
    }

    record NuevaVersion(@NotNull @Positive Long categoriaId, @NotNull @Positive Long oficinaId,
                        @NotBlank @Size(max = 180) String nombre, @NotBlank @Size(max = 1000) String descripcion,
                        @NotNull @PositiveOrZero BigDecimal costo, @NotNull @Positive Integer plazoDiasHabiles) {}
    record NuevoProcedimiento(@NotBlank @Size(max = 40) String codigo, @NotNull @Positive Long categoriaId,
                              @NotNull @Positive Long oficinaId, @NotBlank @Size(max = 180) String nombre,
                              @NotBlank @Size(max = 1000) String descripcion,
                              @NotNull @PositiveOrZero BigDecimal costo, @NotNull @Positive Integer plazoDiasHabiles) {}
    record VersionActual(long categoriaId, long oficinaId, int version) {}
    record Fila(long id, String codigo, String nombre, String categoria, String oficina,
                BigDecimal costo, Integer plazoDiasHabiles, int version, java.time.LocalDate vigenteDesde) {}
}
