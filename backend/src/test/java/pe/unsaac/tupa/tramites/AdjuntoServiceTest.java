package pe.unsaac.tupa.tramites;

import static org.junit.jupiter.api.Assertions.*;

import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

class AdjuntoServiceTest {

    private static final Method TIPO_PERMITIDO;

    static {
        try {
            TIPO_PERMITIDO = AdjuntoService.class.getDeclaredMethod(
                    "tipoPermitido", String.class, String.class, byte[].class);
            TIPO_PERMITIDO.setAccessible(true);
        } catch (NoSuchMethodException e) {
            throw new ExceptionInInitializerError(e);
        }
    }

    private static String tipo(String formatos, String nombre, byte[] datos) throws Exception {
        return (String) TIPO_PERMITIDO.invoke(null, formatos, nombre, datos);
    }

    @Test
    void pdfValidoEsAceptado() throws Exception {
        String contenido = "%PDF-1.4\ncontenido de prueba\n%%EOF";
        byte[] bytes = contenido.getBytes(StandardCharsets.US_ASCII);
        assertEquals("application/pdf", tipo("PDF", "documento.pdf", bytes));
    }

    @Test
    void pdfConExtensionIncorrectaEsRechazado() {
        byte[] bytes = "esto no es un pdf".getBytes(StandardCharsets.US_ASCII);
        Exception ex = assertThrows(Exception.class, () -> tipo("PDF", "documento.pdf", bytes));
        assertTrue(ex.getCause() instanceof ResponseStatusException);
    }

    @Test
    void jpegValidoEsAceptado() throws Exception {
        byte[] bytes = {(byte) 0xff, (byte) 0xd8, (byte) 0xff, 0x00, 0x00, (byte) 0xff, (byte) 0xd9};
        assertEquals("image/jpeg", tipo("PDF, JPG", "foto.jpg", bytes));
    }

    @Test
    void comprobarTotalExcedidoLanzaExcepcion() {
        ResponseStatusException ex = assertThrows(ResponseStatusException.class,
                () -> AdjuntoService.comprobarTotal(AdjuntoService.MAX_TOTAL + 1));
        assertEquals(413, ex.getStatusCode().value());
    }

    @Test
    void comprobarTotalJustoEnElLimiteNoLanza() {
        assertDoesNotThrow(() -> AdjuntoService.comprobarTotal(AdjuntoService.MAX_TOTAL));
    }
}
