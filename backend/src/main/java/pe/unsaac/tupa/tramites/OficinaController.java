package pe.unsaac.tupa.tramites;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import static pe.unsaac.tupa.tramites.OficinaService.Decision.OBSERVACION;
import static pe.unsaac.tupa.tramites.OficinaService.Decision.RESOLUCION;
import static pe.unsaac.tupa.tramites.OficinaService.Decision.CIERRE;

@RestController
@RequestMapping("/api/oficina/tramites")
class OficinaController {
    private final OficinaService servicio;

    OficinaController(OficinaService servicio) {
        this.servicio = servicio;
    }

    @GetMapping
    List<AtencionRepository.Fila> listar(Principal usuario) {
        return servicio.listar(usuario.getName());
    }

    @GetMapping("/{id}")
    DetalleAtencion detalle(Principal usuario, @PathVariable UUID id) {
        return servicio.detalle(usuario.getName(), id);
    }

    @PostMapping("/{id}/observaciones")
    DetalleAtencion observar(Principal usuario, @PathVariable UUID id, @Valid @RequestBody Observacion datos) {
        return servicio.decidir(usuario.getName(), id, datos.revision(), datos.mensaje().strip(), OBSERVACION,
                datos.requisitos() == null ? List.of() : datos.requisitos());
    }

    @PostMapping("/{id}/resolucion")
    DetalleAtencion resolver(Principal usuario, @PathVariable UUID id, @Valid @RequestBody Mensaje datos) {
        return servicio.decidir(usuario.getName(), id, datos.revision(), datos.mensaje().strip(), RESOLUCION, List.of());
    }

    @PostMapping("/{id}/cierre")
    DetalleAtencion cerrar(Principal usuario, @PathVariable UUID id, @Valid @RequestBody Cierre datos) {
        return servicio.decidir(usuario.getName(), id, datos.revision(), null, CIERRE, List.of());
    }

    @GetMapping("/{id}/documentos/{requisito}")
    ResponseEntity<byte[]> descargar(Principal usuario, @PathVariable UUID id, @PathVariable long requisito) {
        return AdjuntoController.responder(servicio.descargar(usuario.getName(), id, requisito));
    }

    record Mensaje(@NotNull @PositiveOrZero Integer revision, @NotBlank @Size(max = 2000) String mensaje) {}
    record Cierre(@NotNull @PositiveOrZero Integer revision, @NotNull @AssertTrue Boolean confirmado) {}
    record Observacion(@NotNull @PositiveOrZero Integer revision, @NotBlank @Size(max = 2000) String mensaje,
                      @Size(max = 40) List<@NotNull @Positive Long> requisitos) {}
}
