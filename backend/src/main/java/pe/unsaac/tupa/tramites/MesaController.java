package pe.unsaac.tupa.tramites;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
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

@RestController
@RequestMapping("/api/mesa")
class MesaController {
    private final MesaService servicio;

    MesaController(MesaService servicio) {
        this.servicio = servicio;
    }

    @GetMapping("/tramites")
    List<AtencionRepository.Fila> listar(Principal usuario) {
        return servicio.listar(usuario.getName());
    }

    @GetMapping("/oficinas")
    List<AtencionRepository.Oficina> oficinas(Principal usuario) {
        return servicio.oficinas(usuario.getName());
    }

    @GetMapping("/tramites/{id}")
    DetalleAtencion detalle(Principal usuario, @PathVariable UUID id) {
        return servicio.detalle(usuario.getName(), id);
    }

    @PostMapping("/tramites/{id}/recepcion")
    DetalleAtencion recibir(Principal usuario, @PathVariable UUID id, @Valid @RequestBody Recepcion datos) {
        return servicio.recibir(usuario.getName(), id, datos.revision());
    }

    @PostMapping("/tramites/{id}/derivaciones")
    DetalleAtencion derivar(Principal usuario, @PathVariable UUID id, @Valid @RequestBody Derivacion datos) {
        return servicio.derivar(usuario.getName(), id, datos.revision(), datos.oficinaId());
    }

    @GetMapping("/tramites/{id}/documentos/{requisito}")
    ResponseEntity<byte[]> descargar(Principal usuario, @PathVariable UUID id, @PathVariable long requisito) {
        return AdjuntoController.responder(servicio.descargar(usuario.getName(), id, requisito));
    }

    record Recepcion(@NotNull @PositiveOrZero Integer revision) {}
    record Derivacion(@NotNull @PositiveOrZero Integer revision, @NotNull @Positive Long oficinaId) {}
}
