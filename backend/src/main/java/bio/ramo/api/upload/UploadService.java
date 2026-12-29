package bio.ramo.api.upload;

import bio.ramo.api.common.ApiException;
import bio.ramo.api.config.AppProperties;
import bio.ramo.api.link.LinkRepository;
import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageInputStream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Recebe imagens, confere o conteúdo de verdade (não a extensão) e SEMPRE regrava em JPEG:
 * some com metadados (GPS da foto), com arquivos disfarçados e com fotos gigantes.
 */
@Service
public class UploadService {

    private static final Logger log = LoggerFactory.getLogger(UploadService.class);
    private static final int MAX_FILES = 150;
    private static final int MAX_SIDE = 1600;
    private static final long MAX_PIXELS = 40_000_000; // bomba de descompressão
    public static final Pattern FILE_NAME = Pattern.compile("[0-9a-f-]{36}\\.jpg");

    private final UploadRepository uploads;
    private final PageRepository pages;
    private final LinkRepository links;
    private final Path dir;
    private final String baseUrl;

    public UploadService(UploadRepository uploads, PageRepository pages, LinkRepository links, AppProperties props)
            throws IOException {
        this.uploads = uploads;
        this.pages = pages;
        this.links = links;
        this.dir = Path.of(props.getUploads().getDir()).toAbsolutePath().normalize();
        Files.createDirectories(dir);
        String base = props.getUploads().getBaseUrl();
        if (base == null || base.isBlank()) base = props.getPublicBaseUrl();
        this.baseUrl = base.endsWith("/") ? base.substring(0, base.length() - 1) : base;
    }

    public String store(UUID userId, byte[] content) {
        if (uploads.countByUserId(userId) >= MAX_FILES && purgeUnused(userId) == 0) {
            throw ApiException.badRequest("Você chegou ao limite de imagens. Remova alguma da página e tente de novo.");
        }
        byte[] jpeg = toJpeg(content);
        String name = UUID.randomUUID() + ".jpg";
        try {
            Files.write(dir.resolve(name), jpeg);
        } catch (IOException e) {
            log.error("Falha ao gravar imagem", e);
            throw new IllegalStateException("Falha ao gravar imagem", e);
        }
        uploads.save(new Upload(userId, name, jpeg.length));
        return baseUrl + "/arquivos/" + name;
    }

    /** Caminho do arquivo, ou null se o nome não for um dos nossos (sem travessia de diretório). */
    public Path resolve(String name) {
        if (!FILE_NAME.matcher(name).matches()) return null;
        Path file = dir.resolve(name);
        return Files.isRegularFile(file) ? file : null;
    }

    public void deleteAll(UUID userId) {
        for (Upload u : uploads.findByUserId(userId)) delete(u);
    }

    /** Apaga imagens que não aparecem mais em lugar nenhum da página (com 1 h de folga para o autosave). */
    private int purgeUnused(UUID userId) {
        Page page = pages.findByUserId(userId).orElse(null);
        if (page == null) return 0;
        Set<String> used = new HashSet<>();
        addName(used, page.getAvatarUrl());
        if (page.getTheme().getBackground() != null) addName(used, page.getTheme().getBackground().imagemUrl());
        if (page.getTheme().getCover() != null) addName(used, page.getTheme().getCover().imagemUrl());
        links.findByGroup_Page_IdOrderByPositionAsc(page.getId()).forEach(l -> addName(used, l.getImageUrl()));
        Instant cutoff = Instant.now().minus(Duration.ofHours(1));
        List<Upload> unused = uploads.findByUserId(userId).stream()
                .filter(u -> !used.contains(u.getFileName()) && u.getCreatedAt().isBefore(cutoff)).toList();
        unused.forEach(this::delete);
        return unused.size();
    }

    private void delete(Upload u) {
        try {
            Files.deleteIfExists(dir.resolve(u.getFileName()));
        } catch (IOException e) {
            log.warn("Não foi possível apagar {}", u.getFileName());
        }
        uploads.delete(u);
    }

    private static void addName(Set<String> names, String url) {
        if (url != null) names.add(url.substring(url.lastIndexOf('/') + 1));
    }

    static byte[] toJpeg(byte[] content) {
        try (ImageInputStream in = ImageIO.createImageInputStream(new ByteArrayInputStream(content))) {
            Iterator<ImageReader> readers = ImageIO.getImageReaders(in);
            if (!readers.hasNext()) throw unsupported();
            ImageReader reader = readers.next();
            try {
                String format = reader.getFormatName().toLowerCase();
                if (!format.equals("jpeg") && !format.equals("png")) throw unsupported();
                reader.setInput(in, true, true);
                int w = reader.getWidth(0);
                int h = reader.getHeight(0);
                if ((long) w * h > MAX_PIXELS) throw ApiException.badRequest("A imagem é grande demais. Use uma foto menor.");
                return encode(scale(reader.read(0)));
            } finally {
                reader.dispose();
            }
        } catch (IOException | IllegalArgumentException e) {
            throw unsupported();
        }
    }

    private static BufferedImage scale(BufferedImage src) {
        double k = Math.min(1.0, (double) MAX_SIDE / Math.max(src.getWidth(), src.getHeight()));
        int w = Math.max(1, (int) Math.round(src.getWidth() * k));
        int h = Math.max(1, (int) Math.round(src.getHeight() * k));
        BufferedImage out = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = out.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g.setColor(Color.WHITE); // PNG transparente sobre branco, não preto
        g.fillRect(0, 0, w, h);
        g.drawImage(src, 0, 0, w, h, null);
        g.dispose();
        return out;
    }

    private static byte[] encode(BufferedImage image) throws IOException {
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        try (var out = new ByteArrayOutputStream(); var stream = ImageIO.createImageOutputStream(out)) {
            ImageWriteParam param = writer.getDefaultWriteParam();
            param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            param.setCompressionQuality(0.86f);
            writer.setOutput(stream);
            writer.write(null, new IIOImage(image, null, null), param);
            stream.flush();
            return out.toByteArray();
        } finally {
            writer.dispose();
        }
    }

    private static ApiException unsupported() {
        return ApiException.badRequest("Envie uma imagem JPG ou PNG.");
    }
}
