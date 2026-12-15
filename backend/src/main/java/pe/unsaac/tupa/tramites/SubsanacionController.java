package pe.unsaac.tupa.tramites;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.security.Principal;
import java.util.UUID;
import org.springframework.http.MediaType;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/tramites/{id}/subsanaciones")
class SubsanacionController {
    private final SubsanacionService servicio;

    SubsanacionController(SubsanacionService servicio) {
        this.servicio = servicio;
    }

    @GetMapping("/pendiente")
    SubsanacionService.Pendiente pendiente(Principal usuario, @PathVariable UUID id) {
        return servicio.pendiente(usuario.getName(), id);
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    SubsanacionRepository.Envio enviar(Principal usuario, @PathVariable UUID id,
                                      @Valid @ModelAttribute Respuesta datos,
                                      @RequestParam MultiValueMap<String, MultipartFile> archivos) {
        return servicio.enviar(usuario.getName(), id, datos.observacionId(), datos.revision(), datos.respuesta(), archivos);
    }

    record Respuesta(@NotNull @Positive Long observacionId, @NotNull @PositiveOrZero Integer revision,
                     @NotBlank @Size(max = 2000) String respuesta) {}
}
