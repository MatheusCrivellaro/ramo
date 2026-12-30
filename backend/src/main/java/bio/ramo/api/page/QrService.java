package bio.ramo.api.page;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.WriterException;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.EnumMap;
import java.util.Map;
import org.springframework.stereotype.Service;

/** Generates QR codes (PNG via ZXing, SVG assembled from the bit matrix). */
@Service
public class QrService {

    private static final int SIZE = 512;
    private static final int MARGIN = 2;

    public byte[] png(String content) {
        try {
            BitMatrix matrix = encode(content);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            MatrixToImageWriter.writeToStream(matrix, "PNG", out);
            return out.toByteArray();
        } catch (WriterException | IOException e) {
            throw new IllegalStateException("Falha ao gerar QR PNG", e);
        }
    }

    public String svg(String content) {
        try {
            BitMatrix matrix = encode(content);
            int width = matrix.getWidth();
            int height = matrix.getHeight();
            StringBuilder sb = new StringBuilder();
            sb.append("<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"").append(SIZE)
              .append("\" height=\"").append(SIZE)
              .append("\" viewBox=\"0 0 ").append(width).append(' ').append(height)
              .append("\" shape-rendering=\"crispEdges\">");
            sb.append("<rect width=\"").append(width).append("\" height=\"").append(height)
              .append("\" fill=\"#ffffff\"/>");
            sb.append("<path fill=\"#141A3A\" d=\"");
            for (int y = 0; y < height; y++) {
                for (int x = 0; x < width; x++) {
                    if (matrix.get(x, y)) {
                        sb.append('M').append(x).append(' ').append(y).append("h1v1h-1z");
                    }
                }
            }
            sb.append("\"/></svg>");
            return sb.toString();
        } catch (WriterException e) {
            throw new IllegalStateException("Falha ao gerar QR SVG", e);
        }
    }

    private BitMatrix encode(String content) throws WriterException {
        Map<EncodeHintType, Object> hints = new EnumMap<>(EncodeHintType.class);
        hints.put(EncodeHintType.ERROR_CORRECTION, ErrorCorrectionLevel.M);
        hints.put(EncodeHintType.CHARACTER_SET, StandardCharsets.UTF_8.name());
        hints.put(EncodeHintType.MARGIN, MARGIN);
        return new QRCodeWriter().encode(content, BarcodeFormat.QR_CODE, SIZE, SIZE, hints);
    }
}
