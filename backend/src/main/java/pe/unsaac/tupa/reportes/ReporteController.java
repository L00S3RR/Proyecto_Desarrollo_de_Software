package pe.unsaac.tupa.reportes;

import java.security.Principal;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class ReporteController {
    private final ReporteService servicio;

    ReporteController(ReporteService servicio) {
        this.servicio = servicio;
    }

    @GetMapping("/api/reportes/tramites")
    ReporteService.Reporte consultar(Principal usuario,
                                    @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
                                    @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
                                    @RequestParam(required = false) ReporteService.Estado estado,
                                    @RequestParam(required = false) Long oficinaId) {
        return servicio.consultar(usuario.getName(), desde, hasta, estado, oficinaId);
    }
}
