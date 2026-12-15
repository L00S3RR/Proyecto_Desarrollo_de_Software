package pe.unsaac.tupa.identidad;

import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * Crea un administrador inicial en entornos que no sean dev, si no existe ningún usuario.
 * Se configura con las variables TUPA_BOOTSTRAP_ADMIN_EMAIL / TUPA_BOOTSTRAP_ADMIN_PASSWORD.
 */
@Configuration
@Profile("!dev")
class BootstrapAdmin {
    @Bean
    ApplicationRunner crearAdminInicial(JdbcClient jdbc, PasswordEncoder encoder,
                                        @Value("${TUPA_BOOTSTRAP_ADMIN_EMAIL:}") String correo,
                                        @Value("${TUPA_BOOTSTRAP_ADMIN_PASSWORD:}") String clave) {
        return args -> {
            if (correo.isBlank() || clave.isBlank()) {
                return;
            }
            int longitud = clave.getBytes(StandardCharsets.UTF_8).length;
            if (longitud < 12 || longitud > 72) {
                throw new IllegalArgumentException("TUPA_BOOTSTRAP_ADMIN_PASSWORD debe tener entre 12 y 72 bytes");
            }
            long existentes = jdbc.sql("SELECT COUNT(*) FROM cuenta").query(Long.class).single();
            if (existentes > 0) {
                return;
            }
            jdbc.sql("""
                    INSERT INTO cuenta (correo, nombre, clave_hash, rol, oficina_id, habilitada)
                    VALUES (:correo, 'Administrador inicial', :hash, 'ADMINISTRADOR', NULL, TRUE)
                    """).param("correo", correo.strip().toLowerCase())
                    .param("hash", encoder.encode(clave)).update();
        };
    }
}
