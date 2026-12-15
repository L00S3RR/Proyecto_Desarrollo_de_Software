package pe.unsaac.tupa.tramites;

import java.util.List;

record DetalleAtencion(AtencionRepository.Expediente expediente, List<AdjuntoService.CasillaDto> documentos,
                       List<HistorialRepository.Movimiento> movimientos) {}
