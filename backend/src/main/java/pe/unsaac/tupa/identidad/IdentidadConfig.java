package pe.unsaac.tupa.identidad;

import jakarta.servlet.DispatcherType;
import java.util.Locale;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;

import static org.springframework.http.HttpMethod.GET;
import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@Configuration
class IdentidadConfig {
    @Bean
    SecurityFilterChain seguridad(HttpSecurity http) throws Exception {
        return http
                .authorizeHttpRequests(reglas -> reglas
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers(GET, "/api/csrf", "/api/procedimientos", "/api/procedimientos/**",
        "/swagger-ui/**", "/swagger-ui.html", "/v3/api-docs/**",
        "/actuator/health", "/actuator/info").permitAll()
                        .requestMatchers("/api/sesion").authenticated()
                        .requestMatchers("/api/borradores", "/api/borradores/**").hasRole("SOLICITANTE")
                        .requestMatchers("/api/tramites", "/api/tramites/**").hasRole("SOLICITANTE")
                        .requestMatchers("/api/notificaciones", "/api/notificaciones/**").hasRole("SOLICITANTE")
                        .requestMatchers("/api/mesa/**").hasRole("MESA_PARTES")
                        .requestMatchers("/api/oficina/**").hasRole("OFICINA")
                        .requestMatchers("/api/reportes/**").hasAnyRole("ADMINISTRADOR", "OFICINA")
                        .requestMatchers("/api/admin/**").hasRole("ADMINISTRADOR")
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
                SELECT correo, clave_hash, habilitada, rol FROM cuenta WHERE correo = :correo
                """).param("correo", correo.strip().toLowerCase(Locale.ROOT))
                .query((fila, numero) -> User.withUsername(fila.getString("correo"))
                        .password(fila.getString("clave_hash"))
                        .disabled(!fila.getBoolean("habilitada"))
                        .roles(fila.getString("rol")).build())
                .optional().orElseThrow(() -> new UsernameNotFoundException("Cuenta no disponible"));
    }
}
