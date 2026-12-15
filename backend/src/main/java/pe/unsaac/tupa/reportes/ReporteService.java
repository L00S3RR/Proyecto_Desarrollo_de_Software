package pe.unsaac.tupa.reportes;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.FORBIDDEN;

@Service
class ReporteService {
    private static final ZoneId LIMA = ZoneId.of("America/Lima");
    private final ReporteRepository repositorio;

    ReporteService(ReporteRepository repositorio) {
        this.repositorio = repositorio;
    }

    @Transactional(readOnly = true)
    Reporte consultar(String correo, LocalDate desde, LocalDate hasta, Estado estado, Long oficinaId) {
        var acceso = repositorio.acceso(correo);
        boolean global = acceso.rol().equals("ADMINISTRADOR");
        Long propia = acceso.oficinaId();
        if (!global && (propia == null || oficinaId != null && !oficinaId.equals(propia))) {
            throw new ResponseStatusException(FORBIDDEN, "Solo puedes consultar indicadores de tu oficina");
        }
        Long oficina = global ? oficinaId : propia;
        var oficinas = repositorio.oficinas(propia);
        if (global && oficina != null && oficina != 0 && oficinas.stream().noneMatch(item -> item.id() == oficina)) {
            throw new ResponseStatusException(BAD_REQUEST, "Oficina no disponible");
        }

        LocalDate hoy = LocalDate.now(LIMA);
        LocalDate inicio = desde == null ? hoy.withDayOfMonth(1) : desde;
        LocalDate fin = hasta == null ? hoy : hasta;
        if (inicio.isAfter(fin) || inicio.getYear() < 1970 || fin.getYear() > 9998) {
            throw new ResponseStatusException(BAD_REQUEST, "Periodo inválido");
        }
        String estadoFiltro = estado == null ? null : estado.name();
        var filas = repositorio.agrupar(inicio.atStartOfDay(LIMA).toInstant(), fin.plusDays(1).atStartOfDay(LIMA).toInstant(),
                estadoFiltro, oficina);

        var totalesEstado = filas.stream().collect(Collectors.groupingBy(ReporteRepository.Grupo::estado,
                Collectors.summingLong(ReporteRepository.Grupo::total)));
        var porEstado = totalesEstado.entrySet().stream()
                .map(item -> new TotalEstado(item.getKey(), item.getValue()))
                .sorted(Comparator.comparingLong(TotalEstado::total).reversed().thenComparing(TotalEstado::estado)).toList();
        var porOficina = filas.stream().collect(Collectors.groupingBy(
                item -> new OficinaClave(item.oficinaId() == null ? 0L : item.oficinaId(),
                        item.oficina() == null ? "Sin oficina asignada" : item.oficina()),
                Collectors.summingLong(ReporteRepository.Grupo::total)))
                .entrySet().stream()
                .map(item -> new TotalOficina(item.getKey().id(), item.getKey().nombre(), item.getValue()))
                .sorted(Comparator.comparingLong(TotalOficina::total).reversed()
                        .thenComparing(item -> item.nombre().toLowerCase(Locale.ROOT))).toList();

        return new Reporte(new Filtros(inicio, fin, estadoFiltro, oficina), global, oficinas, List.of(Estado.values()),
                filas.stream().mapToLong(ReporteRepository.Grupo::total).sum(),
                totalesEstado.getOrDefault(Estado.CERRADO.name(), 0L), porEstado, porOficina);
    }

    enum Estado {
        PRESENTADO, RECIBIDO, EN_REVISION, OBSERVADO, RESUELTO, CERRADO
    }

    record Filtros(LocalDate desde, LocalDate hasta, String estado, Long oficinaId) {}
    private record OficinaClave(long id, String nombre) {}
    record TotalEstado(String estado, long total) {}
    record TotalOficina(long id, String nombre, long total) {}
    record Reporte(Filtros filtros, boolean global, List<ReporteRepository.Oficina> oficinasDisponibles,
                   List<Estado> estadosDisponibles, long total, long cerrados,
                   List<TotalEstado> porEstado, List<TotalOficina> porOficina) {}
}
