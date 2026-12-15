package pe.unsaac.tupa.notificaciones;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.simple.JdbcClient;

@ExtendWith(MockitoExtension.class)
class NotificacionRepositoryTest {

    @Mock
    private JdbcClient jdbc;

    @Test
    void repositorioSeCreaConJdbc() {
        NotificacionRepository repo = new NotificacionRepository(jdbc);
        assertNotNull(repo);
    }
}
