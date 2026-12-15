package pe.unsaac.tupa.identidad;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

final class ValidarSesion extends OncePerRequestFilter {
    private final JdbcClient jdbc;

    ValidarSesion(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        var autenticacion = SecurityContextHolder.getContext().getAuthentication();
        if (autenticacion != null && autenticacion.getPrincipal() instanceof UsuarioSesion usuario) {
            boolean vigente = jdbc.sql("""
                    SELECT EXISTS(SELECT 1 FROM cuenta WHERE correo = :correo AND habilitada AND version_acceso = :version)
                    """).param("correo", usuario.getUsername()).param("version", usuario.versionAcceso())
                    .query(Boolean.class).single();
            if (!vigente) {
                SecurityContextHolder.clearContext();
                var sesion = request.getSession(false);
                if (sesion != null) sesion.invalidate();
            }
        }
        chain.doFilter(request, response);
    }
}
