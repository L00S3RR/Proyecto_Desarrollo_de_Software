package pe.unsaac.tupa.ayuda;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.*;

@RestController
class TicketController {
    private static final String TICKETS = """
            SELECT t.id, c.nombre AS solicitante, t.asunto, t.descripcion, t.creado_en, t.respuesta, t.respondido_en
            FROM ticket t JOIN cuenta c ON c.id = t.solicitante_id
            """;
    private final JdbcClient jdbc;

    TicketController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/api/ayuda/tickets")
    List<Ticket> propios(Principal usuario) {
        return jdbc.sql(TICKETS + " WHERE c.correo = :correo AND c.habilitada AND c.rol = 'SOLICITANTE' ORDER BY t.id DESC")
                .param("correo", usuario.getName()).query(Ticket.class).list();
    }

    @PostMapping("/api/ayuda/tickets")
    @ResponseStatus(CREATED)
    void crear(Principal usuario, @Valid @RequestBody Nuevo datos) {
        int filas = jdbc.sql("""
                INSERT INTO ticket (solicitante_id, asunto, descripcion)
                SELECT id, :asunto, :descripcion FROM cuenta WHERE correo = :correo AND habilitada AND rol = 'SOLICITANTE'
                """).param("correo", usuario.getName()).param("asunto", datos.asunto().strip())
                .param("descripcion", datos.descripcion().strip()).update();
        if (filas != 1) throw new ResponseStatusException(FORBIDDEN, "Cuenta no disponible");
    }

    @GetMapping("/api/admin/tickets")
    List<Ticket> bandeja() {
        return jdbc.sql(TICKETS + " ORDER BY t.respondido_en IS NULL DESC, t.id DESC").query(Ticket.class).list();
    }

    @PutMapping("/api/admin/tickets/{id}/respuesta")
    @ResponseStatus(NO_CONTENT)
    void responder(Principal usuario, @PathVariable long id, @Valid @RequestBody Respuesta datos) {
        int filas = jdbc.sql("""
                UPDATE ticket t JOIN cuenta c ON c.correo = :correo AND c.habilitada AND c.rol = 'ADMINISTRADOR'
                SET t.respuesta = :mensaje, t.respondido_por = c.id, t.respondido_en = CURRENT_TIMESTAMP(6)
                WHERE t.id = :id AND t.respondido_en IS NULL
                """).param("correo", usuario.getName()).param("id", id).param("mensaje", datos.mensaje().strip()).update();
        if (filas != 1) throw new ResponseStatusException(CONFLICT, "El ticket ya fue respondido o dejó de estar disponible");
    }

    record Nuevo(@NotBlank @Size(max = 150) String asunto, @NotBlank @Size(max = 2000) String descripcion) {}
    record Respuesta(@NotBlank @Size(max = 2000) String mensaje) {}
    record Ticket(long id, String solicitante, String asunto, String descripcion, Instant creadoEn, String respuesta, Instant respondidoEn) {}
}
