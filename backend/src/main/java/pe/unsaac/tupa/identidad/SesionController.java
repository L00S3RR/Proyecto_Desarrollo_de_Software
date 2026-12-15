package pe.unsaac.tupa.identidad;

import java.security.Principal;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@RestController
class SesionController {
    private final JdbcClient jdbc;

    SesionController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/api/csrf")
    Token csrf(CsrfToken csrf) {
        return new Token(csrf.getHeaderName(), csrf.getToken());
    }

    @GetMapping("/api/sesion")
    Cuenta sesion(Principal principal) {
        return jdbc.sql("SELECT correo, nombre, rol FROM cuenta WHERE correo = :correo AND habilitada")
                .param("correo", principal.getName()).query(Cuenta.class).optional()
                .orElseThrow(() -> new ResponseStatusException(UNAUTHORIZED, "Cuenta no disponible"));
    }

    record Token(String cabecera, String valor) {}
    record Cuenta(String correo, String nombre, String rol) {}
}
