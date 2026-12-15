package pe.unsaac.tupa.notificaciones;

import java.security.Principal;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.NOT_FOUND;
import static org.springframework.http.HttpStatus.NO_CONTENT;

@RestController
@RequestMapping("/api/notificaciones")
class NotificacionController {
    private static final int TAMANO_PAGINA = 12;
    private final NotificacionRepository repositorio;

    NotificacionController(NotificacionRepository repositorio) {
        this.repositorio = repositorio;
    }

    @GetMapping
    Pagina listar(Principal usuario, @RequestParam(defaultValue = "false") boolean soloNoLeidas,
                  @RequestParam(defaultValue = "0") int pagina) {
        if (pagina < 0) {
            throw new ResponseStatusException(BAD_REQUEST, "Página inválida");
        }
        var avisos = repositorio.listar(usuario.getName(), soloNoLeidas, TAMANO_PAGINA + 1, (long) pagina * TAMANO_PAGINA);
        return new Pagina(avisos.stream().limit(TAMANO_PAGINA).toList(), avisos.size() > TAMANO_PAGINA);
    }

    @GetMapping("/resumen")
    Resumen resumen(Principal usuario) {
        return new Resumen(repositorio.contarNoLeidas(usuario.getName()));
    }

    @PutMapping("/{id}/lectura")
    @ResponseStatus(NO_CONTENT)
    void marcarLeida(Principal usuario, @PathVariable long id) {
        if (!repositorio.marcarLeida(usuario.getName(), id)) {
            throw new ResponseStatusException(NOT_FOUND, "Notificación no disponible");
        }
    }

    record Pagina(List<NotificacionRepository.Aviso> elementos, boolean haySiguiente) {}
    record Resumen(long noLeidas) {}
}
