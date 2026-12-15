package pe.unsaac.tupa.tramites;

import java.nio.charset.StandardCharsets;
import java.security.Principal;
import java.util.UUID;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import static org.springframework.http.HttpStatus.NO_CONTENT;

@RestController
@RequestMapping("/api/borradores/{id}/documentos")
class AdjuntoController {
    private final AdjuntoService servicio;

    AdjuntoController(AdjuntoService servicio) {
        this.servicio = servicio;
    }

    @GetMapping
    AdjuntoService.Requisitos listar(Principal usuario, @PathVariable UUID id) {
        return servicio.listar(usuario.getName(), id);
    }

    @PostMapping(path = "/{requisito}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    AdjuntoService.CasillaDto subir(Principal usuario, @PathVariable UUID id,
                                   @PathVariable long requisito, @RequestParam MultipartFile archivo) {
        return servicio.subir(usuario.getName(), id, requisito, archivo);
    }

    @GetMapping("/{requisito}")
    ResponseEntity<byte[]> descargar(Principal usuario, @PathVariable UUID id, @PathVariable long requisito) {
        return responder(servicio.descargar(usuario.getName(), id, requisito));
    }

    static ResponseEntity<byte[]> responder(AdjuntoService.Descarga descarga) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(descarga.tipo()))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(descarga.nombre(), StandardCharsets.UTF_8).build().toString())
                .body(descarga.contenido());
    }

    @DeleteMapping("/{requisito}")
    @ResponseStatus(NO_CONTENT)
    void quitar(Principal usuario, @PathVariable UUID id, @PathVariable long requisito) {
        servicio.quitar(usuario.getName(), id, requisito);
    }
}
