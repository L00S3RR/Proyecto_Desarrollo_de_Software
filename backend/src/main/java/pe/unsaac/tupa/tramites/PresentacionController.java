package pe.unsaac.tupa.tramites;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import java.security.Principal;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class PresentacionController {
    private final PresentacionService servicio;

    PresentacionController(PresentacionService servicio) {
        this.servicio = servicio;
    }

    @GetMapping("/api/borradores/{id}/revision")
    PresentacionService.Revision revisar(Principal usuario, @PathVariable UUID id) {
        return servicio.revisar(usuario.getName(), id);
    }

    @PostMapping("/api/tramites/{id}/presentacion")
    Constancia presentar(Principal usuario, @PathVariable UUID id, @RequestBody @Valid Confirmacion datos) {
        return servicio.presentar(usuario.getName(), id, datos.revision(), datos.confirmada());
    }

    @GetMapping("/api/tramites/{id}/constancia")
    Constancia constancia(Principal usuario, @PathVariable UUID id) {
        return servicio.constancia(usuario.getName(), id);
    }

    @GetMapping("/api/tramites")
    List<Constancia> listar(Principal usuario) {
        return servicio.listar(usuario.getName());
    }

    @GetMapping("/api/tramites/{id}/movimientos")
    List<HistorialRepository.Movimiento> movimientos(Principal usuario, @PathVariable UUID id) {
        return servicio.movimientos(usuario.getName(), id);
    }

    record Confirmacion(@NotNull @PositiveOrZero Integer revision, @NotNull Boolean confirmada) {}
}
