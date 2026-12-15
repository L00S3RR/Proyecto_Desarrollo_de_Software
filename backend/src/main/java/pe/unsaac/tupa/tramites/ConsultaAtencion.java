package pe.unsaac.tupa.tramites;

import org.springframework.stereotype.Component;

@Component
class ConsultaAtencion {
    private final AdjuntoRepository adjuntos;
    private final HistorialRepository historial;

    ConsultaAtencion(AdjuntoRepository adjuntos, HistorialRepository historial) {
        this.adjuntos = adjuntos;
        this.historial = historial;
    }

    DetalleAtencion detalle(AtencionRepository.Expediente expediente) {
        var documentos = adjuntos.casillas(expediente.versionId(), expediente.id()).stream()
                .map(AdjuntoService.CasillaDto::de).toList();
        return new DetalleAtencion(expediente, documentos, historial.visible(expediente.id()));
    }
}
