package pe.unsaac.tupa.catalogo;

import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/procedimientos")
@Transactional(readOnly = true)
public class CatalogoController {
    private static final int TAMANO_PAGINA = 20;
    private final CatalogoRepository catalogo;

    CatalogoController(CatalogoRepository catalogo) {
        this.catalogo = catalogo;
    }

    @GetMapping
    public Resultado buscar(@RequestParam(required = false) String q,
                             @RequestParam(required = false) String categoria,
                             @RequestParam(defaultValue = "0") int pagina) {
        if (pagina < 0 || pagina > Integer.MAX_VALUE / TAMANO_PAGINA) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Página inválida");
        }
        var resultado = catalogo.buscar(normalizar(q, 120), normalizar(categoria, 40),
                PageRequest.of(pagina, TAMANO_PAGINA)).map(Ficha::de);
        return new Resultado(resultado.getContent(), pagina, resultado.hasNext());
    }

    @GetMapping("/categorias")
    public List<Categoria> categorias() {
        return catalogo.categorias().stream()
                .map(categoria -> new Categoria(categoria.getCodigo(), categoria.getNombre()))
                .toList();
    }

    @GetMapping("/{codigo}")
    public Detalle detalle(@PathVariable String codigo) {
        ProcedimientoVigente procedimiento = catalogo.findByCodigo(codigo)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Procedimiento no disponible"));
        var requisitos = procedimiento.requisitos.stream()
                .map(r -> new RequisitoDto(r.id, r.nombre, r.descripcion, r.obligatorio, r.formatosPermitidos))
                .toList();
        return new Detalle(Ficha.de(procedimiento), requisitos);
    }

    private static String normalizar(String valor, int maximo) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        String normalizado = valor.strip().toLowerCase(Locale.ROOT);
        if (normalizado.length() > maximo) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Filtro demasiado largo");
        }
        return normalizado;
    }

    public record Categoria(String codigo, String nombre) {}
    public record Resultado(List<Ficha> elementos, int pagina, boolean haySiguiente) {}
    public record Detalle(Ficha procedimiento, List<RequisitoDto> requisitos) {}
    public record RequisitoDto(Long id, String nombre, String descripcion, boolean obligatorio, String formatosPermitidos) {}

    public record Ficha(String codigo, String nombre, String categoria, String descripcion,
                        String oficina, BigDecimal costo, Integer plazoDiasHabiles) {
        static Ficha de(ProcedimientoVigente p) {
            return new Ficha(p.codigo, p.nombre, p.categoria, p.descripcion, p.oficina, p.costo, p.plazoDiasHabiles);
        }
    }
}
