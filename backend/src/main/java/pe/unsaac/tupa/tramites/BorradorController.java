package pe.unsaac.tupa.tramites;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.*;

import static org.springframework.http.HttpStatus.CREATED;

@RestController
@RequestMapping("/api/borradores")
class BorradorController {
    private final BorradorService servicio;

    BorradorController(BorradorService servicio) {
        this.servicio = servicio;
    }

    @GetMapping
    List<Borrador> listar(Principal usuario) {
        return servicio.listar(usuario.getName());
    }

    @GetMapping("/{id}")
    Borrador detalle(Principal usuario, @PathVariable UUID id) {
        return servicio.buscar(usuario.getName(), id);
    }

    @PostMapping
    @ResponseStatus(CREATED)
    Borrador crear(Principal usuario, @Valid @RequestBody NuevoBorrador datos) {
        return servicio.crear(usuario.getName(), datos.procedimientoCodigo(), datos.asunto(), datos.descripcion());
    }

    @PutMapping("/{id}")
    Borrador actualizar(Principal usuario, @PathVariable UUID id, @Valid @RequestBody EdicionBorrador datos) {
        return servicio.actualizar(usuario.getName(), id, datos.revision(), datos.asunto(), datos.descripcion());
    }

    record NuevoBorrador(@NotBlank @Size(max = 40) String procedimientoCodigo,
                         @NotBlank @Size(max = 150) String asunto,
                         @NotNull @Size(max = 2000) String descripcion) {}

    record EdicionBorrador(@NotNull @PositiveOrZero Integer revision,
                          @NotBlank @Size(max = 150) String asunto,
                          @NotNull @Size(max = 2000) String descripcion) {}
}
