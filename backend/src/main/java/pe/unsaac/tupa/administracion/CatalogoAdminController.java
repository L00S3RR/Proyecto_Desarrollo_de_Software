package pe.unsaac.tupa.administracion;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.web.bind.annotation.*;

import static org.springframework.http.HttpStatus.CREATED;
import static org.springframework.http.HttpStatus.NO_CONTENT;

@RestController
@RequestMapping("/api/admin/catalogo")
class CatalogoAdminController {
    private final CatalogoAdminService servicio;

    CatalogoAdminController(CatalogoAdminService servicio) {
        this.servicio = servicio;
    }

    @GetMapping("/procedimientos")
    List<CatalogoAdminService.Resumen> procedimientos() {
        return servicio.listar();
    }

    @GetMapping("/procedimientos/{id}")
    CatalogoAdminService.Detalle detalle(@PathVariable long id) {
        return servicio.detalle(id);
    }

    @PostMapping("/procedimientos")
    @ResponseStatus(CREATED)
    CatalogoAdminService.Detalle crear(@Valid @RequestBody Nuevo datos) {
        return servicio.crear(datos.codigo(), datos.ficha());
    }

    @PutMapping("/procedimientos/{id}/version")
    CatalogoAdminService.Detalle version(@PathVariable long id, @Valid @RequestBody Edicion datos) {
        return servicio.publicarVersion(id, datos.version(), datos.ficha());
    }

    @PutMapping("/procedimientos/{id}/visibilidad")
    @ResponseStatus(NO_CONTENT)
    void visibilidad(@PathVariable long id, @Valid @RequestBody Visibilidad datos) {
        servicio.visibilidad(id, datos.publicado());
    }

    @GetMapping("/categorias")
    List<CatalogoAdminService.Categoria> categorias() {
        return servicio.categorias();
    }

    @PostMapping("/categorias")
    @ResponseStatus(CREATED)
    CatalogoAdminService.Categoria crearCategoria(@Valid @RequestBody NuevaCategoria datos) {
        return servicio.crearCategoria(datos.codigo(), datos.nombre());
    }

    record Nuevo(@NotBlank @Size(max = 40) @Pattern(regexp = "[a-zA-Z0-9-]+") String codigo, @NotNull @Valid Ficha ficha) {}
    record Edicion(@NotNull @Positive Integer version, @NotNull @Valid Ficha ficha) {}
    record Visibilidad(@NotNull Boolean publicado) {}
    record NuevaCategoria(@NotBlank @Size(max = 40) @Pattern(regexp = "[a-zA-Z0-9-]+") String codigo,
                          @NotBlank @Size(max = 100) String nombre) {}
    record Ficha(@NotBlank @Size(max = 180) String nombre, @NotBlank @Size(max = 1000) String descripcion,
                 @NotNull @Positive Long categoriaId, @NotNull @Positive Long oficinaId,
                 @PositiveOrZero @Digits(integer = 8, fraction = 2) BigDecimal costo,
                 @Positive Integer plazoDiasHabiles, @NotNull @Size(max = 40) List<@NotNull @Valid Requisito> requisitos) {}
    record Requisito(@NotBlank @Size(max = 160) String nombre, @NotBlank @Size(max = 1000) String descripcion,
                     @NotNull Boolean obligatorio, @NotEmpty List<@NotNull Formato> formatos) {}
    enum Formato { PDF, JPG }
}
