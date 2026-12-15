package pe.unsaac.tupa.identidad;

import java.util.List;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;

final class UsuarioSesion extends User {
    private final long versionAcceso;

    UsuarioSesion(String correo, String clave, boolean habilitada, String rol, long versionAcceso) {
        super(correo, clave, habilitada, true, true, true, List.of(new SimpleGrantedAuthority("ROLE_" + rol)));
        this.versionAcceso = versionAcceso;
    }

    long versionAcceso() {
        return versionAcceso;
    }
}
