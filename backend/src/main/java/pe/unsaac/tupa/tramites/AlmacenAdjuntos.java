package pe.unsaac.tupa.tramites;

import java.io.IOException;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR;

@Component
class AlmacenAdjuntos {
    private static final Logger LOGGER = LoggerFactory.getLogger(AlmacenAdjuntos.class);
    private final Path directorio;

    AlmacenAdjuntos(@Value("${tupa.adjuntos.directorio}") String directorio) {
        this.directorio = Path.of(directorio).toAbsolutePath().normalize();
    }

    String guardar(byte[] contenido) {
        String clave = UUID.randomUUID().toString();
        try {
            Files.createDirectories(directorio);
            Files.write(ruta(clave), contenido, StandardOpenOption.CREATE_NEW);
            return clave;
        } catch (FileAlreadyExistsException error) {
            throw new ResponseStatusException(INTERNAL_SERVER_ERROR, "No se pudo reservar el archivo", error);
        } catch (IOException error) {
            borrar(clave);
            throw new ResponseStatusException(INTERNAL_SERVER_ERROR, "No se pudo guardar el archivo", error);
        }
    }

    byte[] leer(String clave) {
        try {
            return Files.readAllBytes(ruta(clave));
        } catch (IOException error) {
            throw new ResponseStatusException(INTERNAL_SERVER_ERROR, "El archivo no está disponible", error);
        }
    }

    boolean disponible(String clave, long tamano) {
        Path archivo = ruta(clave);
        try {
            return Files.isRegularFile(archivo) && Files.size(archivo) == tamano;
        } catch (IOException error) {
            return false;
        }
    }

    void borrar(String clave) {
        try {
            Files.deleteIfExists(ruta(clave));
        } catch (IOException error) {
            LOGGER.warn("No se pudo retirar el archivo interno {}", clave, error);
        }
    }

    private Path ruta(String clave) {
        return directorio.resolve(UUID.fromString(clave).toString());
    }
}
