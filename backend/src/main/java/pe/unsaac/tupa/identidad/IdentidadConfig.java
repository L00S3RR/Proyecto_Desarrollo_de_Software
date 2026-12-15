package pe.unsaac.tupa.identidad;

import jakarta.servlet.DispatcherType;
import java.util.Locale;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.context.SecurityContextHolderFilter;

import static org.springframework.http.HttpMethod.GET;
import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@Configuration
class IdentidadConfig {
    @Bean
    SecurityFilterChain seguridad(HttpSecurity http, JdbcClient jdbc) throws Exception {
        return http
                .addFilterAfter(new ValidarSesion(jdbc), SecurityContextHolderFilter.class)
                .authorizeHttpRequests(reglas -> reglas
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(GET, "/api/csrf", "/api/procedimientos", "/api/procedimientos/**").permitAll()
                        .requestMatchers("/api/sesion").authenticated()
                        .requestMatchers("/api/borradores", "/api/borradores/**").hasRole("SOLICITANTE")
                        .requestMatchers("/api/tramites", "/api/tramites/**").hasRole("SOLICITANTE")
                        .requestMatchers("/api/notificaciones", "/api/notificaciones/**").hasRole("SOLICITANTE")
                        .requestMatchers("/api/mesa/**").hasRole("MESA_PARTES")
                        .requestMatchers("/api/oficina/**").hasRole("OFICINA")
                        .requestMatchers("/api/reportes/**").hasAnyRole("ADMINISTRADOR", "OFICINA")
                        .requestMatchers("/api/admin/**").hasRole("ADMINISTRADOR")
                        .requestMatchers("/api/ayuda/tickets", "/api/ayuda/tickets/**").hasRole("SOLICITANTE")
                        .anyRequest().denyAll())
                .exceptionHandling(errores -> errores.authenticationEntryPoint(new HttpStatusEntryPoint(UNAUTHORIZED)))
                .requestCache(cache -> cache.disable())
                .formLogin(login -> login.loginProcessingUrl("/api/sesion")
                        .successHandler((peticion, respuesta, usuario) -> respuesta.setStatus(204))
                        .failureHandler((peticion, respuesta, error) -> respuesta.setStatus(401)))
                .logout(logout -> logout.logoutUrl("/api/sesion/cerrar")
                        .logoutSuccessHandler((peticion, respuesta, usuario) -> respuesta.setStatus(204)))
                .build();
    }

    @Bean
    PasswordEncoder codificador() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    UserDetailsService usuarios(JdbcClient jdbc) {
        return correo -> jdbc.sql("""
                SELECT correo, clave_hash, habilitada, rol, version_acceso FROM cuenta WHERE correo = :correo
                """).param("correo", correo.strip().toLowerCase(Locale.ROOT))
                .query((fila, numero) -> new UsuarioSesion(fila.getString("correo"), fila.getString("clave_hash"),
                        fila.getBoolean("habilitada"), fila.getString("rol"), fila.getLong("version_acceso")))
                .optional().orElseThrow(() -> new UsernameNotFoundException("Cuenta no disponible"));
    }
}
