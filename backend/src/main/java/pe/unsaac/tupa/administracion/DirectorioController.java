package pe.unsaac.tupa.administracion;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import static org.springframework.http.HttpStatus.CREATED;
import static org.springframework.http.HttpStatus.NO_CONTENT;

@RestController
@RequestMapping("/api/admin")
class DirectorioController {
    private final DirectorioService servicio;

    DirectorioController(DirectorioService servicio) {
        this.servicio = servicio;
    }

    @GetMapping("/oficinas")
    List<DirectorioService.Oficina> oficinas() {
        return servicio.oficinas();
    }

    @PostMapping("/oficinas")
    @ResponseStatus(CREATED)
    void crearOficina(@Valid @RequestBody NombreOficina datos) {
        servicio.crearOficina(datos.nombre().strip());
    }

    @PutMapping("/oficinas/{id}")
    @ResponseStatus(NO_CONTENT)
    void renombrar(@PathVariable long id, @Valid @RequestBody NombreOficina datos) {
        servicio.renombrarOficina(id, datos.nombre().strip());
    }

    @GetMapping("/cuentas")
    List<DirectorioService.Cuenta> cuentas() {
        return servicio.cuentas();
    }

    @PostMapping("/cuentas")
    @ResponseStatus(CREATED)
    void crearCuenta(@Valid @RequestBody NuevaCuenta datos) {
        servicio.crearCuenta(datos);
    }

    @PutMapping("/cuentas/{id}")
    @ResponseStatus(NO_CONTENT)
    void editarCuenta(Principal actor, @PathVariable long id, @Valid @RequestBody EdicionCuenta datos) {
        servicio.editarCuenta(actor.getName(), id, datos);
    }

    record NombreOficina(@NotBlank @Size(max = 150) String nombre) {}
    record NuevaCuenta(@NotBlank @Email @Size(max = 254) String correo, @NotBlank @Size(max = 120) String nombre,
                       @NotNull Rol rol, @Positive Long oficinaId, @NotBlank @Size(max = 72) String clave) {}
    record EdicionCuenta(@NotBlank @Size(max = 120) String nombre, @NotNull Rol rol, @Positive Long oficinaId,
                         @NotNull Boolean habilitada, @Size(max = 72) String clave) {}
    enum Rol { SOLICITANTE, MESA_PARTES, OFICINA, ADMINISTRADOR }
}
