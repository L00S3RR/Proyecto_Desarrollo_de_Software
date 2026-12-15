package pe.unsaac.tupa.tramites;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
class PresentacionServiceTest {

    @Mock
    private PresentacionRepository repositorio;
    @Mock
    private AdjuntoRepository adjuntos;
    @Mock
    private AlmacenAdjuntos almacen;
    @Mock
    private HistorialRepository historial;

    @InjectMocks
    private PresentacionService servicio;

    @Test
    void presentarRequiereConfirmacion() {
        UUID id = UUID.randomUUID();
        var solicitud = new PresentacionRepository.Solicitud(
                id.toString(), 1L, "Solicitante", "sol@test.com", 1L,
                "DEMO-001", "Constancia", "Oficina", "Asunto", "Desc",
                "BORRADOR", 0, null, null, null);
        when(repositorio.buscar("sol@test.com", id.toString(), true))
                .thenReturn(Optional.of(solicitud));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> servicio.presentar("sol@test.com", id, 0, false));
        assertEquals(400, ex.getStatusCode().value());
    }

    @Test
    void presentarConRevisionDistintaLanzaConflicto() {
        UUID id = UUID.randomUUID();
        var solicitud = new PresentacionRepository.Solicitud(
                id.toString(), 1L, "Solicitante", "sol@test.com", 1L,
                "DEMO-001", "Constancia", "Oficina", "Asunto", "Desc",
                "BORRADOR", 5, null, null, null);
        when(repositorio.buscar("sol@test.com", id.toString(), true))
                .thenReturn(Optional.of(solicitud));

        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> servicio.presentar("sol@test.com", id, 0, true));
        assertEquals(409, ex.getStatusCode().value());
    }
}
