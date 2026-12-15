package pe.unsaac.tupa.identidad;

import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
@Profile("dev")
class CuentasDemo {
    @Bean
    ApplicationRunner prepararCuentas(JdbcClient jdbc, PasswordEncoder encoder,
                                      @Value("${TUPA_DEMO_PASSWORD:}") String clave,
                                      @Value("${TUPA_MESA_DEMO_PASSWORD:}") String claveMesa,
                                      @Value("${TUPA_OFICINA_DEMO_PASSWORD:}") String claveOficina,
                                      @Value("${TUPA_ADMIN_DEMO_PASSWORD:}") String claveAdmin) {
        return argumentos -> {
            if (!clave.isBlank()) {
                validar(clave, "TUPA_DEMO_PASSWORD");
                guardar(jdbc, encoder, clave, "solicitante1@example.test", "Solicitante de prueba 1", "SOLICITANTE", null);
                guardar(jdbc, encoder, clave, "solicitante2@example.test", "Solicitante de prueba 2", "SOLICITANTE", null);
            }
            if (!claveMesa.isBlank()) {
                validar(claveMesa, "TUPA_MESA_DEMO_PASSWORD");
                guardar(jdbc, encoder, claveMesa, "mesa@example.test", "Mesa de partes de prueba", "MESA_PARTES", null);
            }
            if (!claveOficina.isBlank()) {
                validar(claveOficina, "TUPA_OFICINA_DEMO_PASSWORD");
                guardar(jdbc, encoder, claveOficina, "oficina-academica@example.test", "Personal académico de prueba", "OFICINA", 1L);
                guardar(jdbc, encoder, claveOficina, "oficina-administrativa@example.test", "Personal administrativo de prueba", "OFICINA", 2L);
            }
            if (!claveAdmin.isBlank()) {
                validar(claveAdmin, "TUPA_ADMIN_DEMO_PASSWORD");
                guardar(jdbc, encoder, claveAdmin, "admin@example.test", "Administrador de prueba", "ADMINISTRADOR", null);
            }
        };
    }

    private void validar(String clave, String variable) {
        int longitud = clave.getBytes(StandardCharsets.UTF_8).length;
        if (longitud < 12 || longitud > 72) {
            throw new IllegalArgumentException(variable + " debe tener entre 12 y 72 bytes");
        }
    }

    private void guardar(JdbcClient jdbc, PasswordEncoder encoder, String clave, String correo, String nombre,
                         String rol, Long oficinaId) {
        jdbc.sql("""
                INSERT INTO cuenta (correo, nombre, clave_hash, rol, oficina_id)
                VALUES (:correo, :nombre, :hash, :rol, :oficina) AS datos
                ON DUPLICATE KEY UPDATE clave_hash = datos.clave_hash, rol = datos.rol, oficina_id = datos.oficina_id
                """).param("correo", correo).param("nombre", nombre)
                .param("oficina", oficinaId, java.sql.Types.BIGINT)
                .param("hash", encoder.encode(clave)).param("rol", rol).update();
    }
}
