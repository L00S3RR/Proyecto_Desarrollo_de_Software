package pe.unsaac.tupa.tramites;

import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.CONFLICT;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Service
class BorradorService {
    private final BorradorRepository repositorio;

    BorradorService(BorradorRepository repositorio) {
        this.repositorio = repositorio;
    }

    List<Borrador> listar(String correo) {
        return repositorio.listar(correo);
    }

    Borrador buscar(String correo, UUID id) {
        return repositorio.buscar(correo, id.toString()).orElseThrow(
                () -> new ResponseStatusException(NOT_FOUND, "Borrador no disponible"));
    }

    @Transactional
    Borrador crear(String correo, String codigo, String asunto, String descripcion) {
        UUID id = UUID.randomUUID();
        if (!repositorio.crear(correo, id.toString(), codigo.strip(), asunto.strip(), descripcion.strip())) {
            throw new ResponseStatusException(NOT_FOUND, "Procedimiento no disponible");
        }
        return buscar(correo, id);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    Borrador actualizar(String correo, UUID id, int revision, String asunto, String descripcion) {
        if (!repositorio.actualizar(correo, id.toString(), revision, asunto.strip(), descripcion.strip())) {
            buscar(correo, id);
            throw new ResponseStatusException(CONFLICT, "El borrador cambió desde que se abrió");
        }
        return buscar(correo, id);
    }
}
