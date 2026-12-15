package pe.unsaac.tupa.tramites;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.BAD_REQUEST;
import static org.springframework.http.HttpStatus.NOT_FOUND;
import static org.springframework.http.HttpStatus.CONTENT_TOO_LARGE;
import static org.springframework.http.HttpStatus.UNSUPPORTED_MEDIA_TYPE;

@Service
class AdjuntoService {
    static final int MAX_ARCHIVO = 10 * 1024 * 1024;
    static final long MAX_TOTAL = 50L * 1024 * 1024;
    private final AdjuntoRepository repositorio;
    private final AlmacenAdjuntos almacen;

    AdjuntoService(AdjuntoRepository repositorio, AlmacenAdjuntos almacen) {
        this.repositorio = repositorio;
        this.almacen = almacen;
    }

    @Transactional(readOnly = true)
    Requisitos listar(String correo, UUID id) {
        String tramite = id.toString();
        var casillas = repositorio.casillas(repositorio.version(correo, tramite, false), tramite);
        return new Requisitos(casillas.stream().map(CasillaDto::de).toList(), MAX_ARCHIVO, MAX_TOTAL);
    }

    @Transactional
    CasillaDto subir(String correo, UUID id, long requisito, MultipartFile archivo) {
        String tramite = id.toString();
        var casillas = repositorio.casillas(repositorio.version(correo, tramite, true), tramite);
        var casilla = encontrar(casillas, requisito);
        long ocupados = casillas.stream().filter(item -> item.id() != requisito && item.tamano() != null)
                .mapToLong(AdjuntoRepository.Casilla::tamano).sum();
        comprobarTotal(ocupados + archivo.getSize());
        var nuevo = preparar(casilla, archivo);
        alTerminar(null, casilla.clave());
        repositorio.guardar(tramite, requisito, nuevo);
        repositorio.registrarCambio(tramite);
        return new CasillaDto(casilla.id(), casilla.nombre(), casilla.descripcion(), casilla.obligatorio(),
                casilla.formatosPermitidos(), new ArchivoDto(nuevo.nombre(), nuevo.tamano()));
    }

    AdjuntoRepository.Archivo preparar(AdjuntoRepository.Casilla casilla, MultipartFile archivo) {
        byte[] contenido = contenido(archivo);
        String nombre = nombre(archivo.getOriginalFilename());
        String tipo = tipoPermitido(casilla.formatosPermitidos(), nombre, contenido);
        String clave = almacen.guardar(contenido);
        alTerminar(clave, null);
        return new AdjuntoRepository.Archivo(clave, nombre, tipo, contenido.length);
    }

    static void comprobarTotal(long total) {
        if (total > MAX_TOTAL) {
            throw new ResponseStatusException(CONTENT_TOO_LARGE, "La solicitud superaría su límite de adjuntos");
        }
    }

    @Transactional
    Descarga descargar(String correo, UUID id, long requisito) {
        String tramite = id.toString();
        return descargar(repositorio.versionParaDescarga(correo, tramite), tramite, requisito);
    }

    Descarga descargar(long version, String tramite, long requisito) {
        var casilla = casillaConArchivo(version, tramite, requisito);
        return new Descarga(casilla.archivo(), casilla.tipo(), almacen.leer(casilla.clave()));
    }

    @Transactional
    void quitar(String correo, UUID id, long requisito) {
        String tramite = id.toString();
        var casilla = casillaConArchivo(repositorio.version(correo, tramite, true), tramite, requisito);
        repositorio.quitar(tramite, requisito);
        alTerminar(null, casilla.clave());
        repositorio.registrarCambio(tramite);
    }

    private AdjuntoRepository.Casilla casillaConArchivo(long version, String tramite, long requisito) {
        var casilla = encontrar(repositorio.casillas(version, tramite), requisito);
        if (casilla.clave() == null) {
            throw new ResponseStatusException(NOT_FOUND, "El requisito no tiene archivo");
        }
        return casilla;
    }

    private static AdjuntoRepository.Casilla encontrar(List<AdjuntoRepository.Casilla> casillas, long id) {
        return casillas.stream().filter(casilla -> casilla.id() == id).findFirst()
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Requisito no disponible para el trámite"));
    }

    private void alTerminar(String nuevo, String anterior) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int estado) {
                if (estado == STATUS_COMMITTED && anterior != null) {
                    almacen.borrar(anterior);
                }
                if (estado == STATUS_ROLLED_BACK && nuevo != null) {
                    almacen.borrar(nuevo);
                }
            }
        });
    }

    private static byte[] contenido(MultipartFile archivo) {
        if (archivo.getSize() > MAX_ARCHIVO) {
            throw new ResponseStatusException(CONTENT_TOO_LARGE, "El archivo excede el máximo por documento");
        }
        try (var entrada = archivo.getInputStream()) {
            byte[] datos = entrada.readNBytes(MAX_ARCHIVO + 1);
            if (datos.length == 0) {
                throw new ResponseStatusException(BAD_REQUEST, "El archivo está vacío");
            }
            if (datos.length > MAX_ARCHIVO) {
                throw new ResponseStatusException(CONTENT_TOO_LARGE, "El archivo excede el máximo por documento");
            }
            return datos;
        } catch (IOException error) {
            throw new ResponseStatusException(BAD_REQUEST, "No se pudo leer el archivo", error);
        }
    }

    private static String nombre(String original) {
        if (original == null) {
            throw new ResponseStatusException(BAD_REQUEST, "Indica un nombre de archivo válido");
        }
        String limpio = original.replace('\\', '/');
        limpio = limpio.substring(limpio.lastIndexOf('/') + 1).replaceAll("[\\p{Cc}\\p{Cf}]", "").strip();
        if (limpio.isBlank() || limpio.length() > 180) {
            throw new ResponseStatusException(BAD_REQUEST, "Indica un nombre de archivo válido");
        }
        return limpio;
    }

    private static String tipoPermitido(String formatos, String nombre, byte[] datos) {
        var permitidos = Arrays.stream((formatos == null ? "PDF, JPG, JPEG" : formatos).split(","))
                .map(formato -> formato.strip().toUpperCase(Locale.ROOT)).toList();
        String archivo = nombre.toLowerCase(Locale.ROOT);
        if (archivo.endsWith(".pdf") && permitidos.contains("PDF") && esPdf(datos)) {
            return "application/pdf";
        }
        boolean jpegPermitido = permitidos.contains("JPG") || permitidos.contains("JPEG");
        if ((archivo.endsWith(".jpg") || archivo.endsWith(".jpeg")) && jpegPermitido && esJpeg(datos)) {
            return "image/jpeg";
        }
        throw new ResponseStatusException(UNSUPPORTED_MEDIA_TYPE, "El archivo no coincide con un formato permitido");
    }

    private static boolean esPdf(byte[] datos) {
        if (datos.length < 12 || !new String(datos, 0, 8, StandardCharsets.US_ASCII)
                .matches("%PDF-[12]\\.[0-9]")) {
            return false;
        }
        int inicio = Math.max(0, datos.length - 1024);
        return new String(datos, inicio, datos.length - inicio, StandardCharsets.US_ASCII)
                .stripTrailing().endsWith("%%EOF");
    }

    private static boolean esJpeg(byte[] datos) {
        return datos.length >= 5 && datos[0] == (byte) 0xff && datos[1] == (byte) 0xd8
                && datos[2] == (byte) 0xff && datos[datos.length - 2] == (byte) 0xff
                && datos[datos.length - 1] == (byte) 0xd9;
    }

    record Requisitos(List<CasillaDto> elementos, int maxArchivo, long maxTotal) {}
    record ArchivoDto(String nombre, long tamano) {}
    record Descarga(String nombre, String tipo, byte[] contenido) {}
    record CasillaDto(long id, String nombre, String descripcion, boolean obligatorio,
                      String formatosPermitidos, ArchivoDto archivo) {
        static CasillaDto de(AdjuntoRepository.Casilla casilla) {
            return new CasillaDto(casilla.id(), casilla.nombre(), casilla.descripcion(), casilla.obligatorio(),
                    casilla.formatosPermitidos(),
                    casilla.clave() == null ? null : new ArchivoDto(casilla.archivo(), casilla.tamano()));
        }
    }
}
