package bio.ramo.api.share;

import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageCover;
import java.awt.Color;
import java.awt.Font;
import java.awt.FontFormatException;
import java.awt.FontMetrics;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.Arc2D;
import java.awt.geom.Rectangle2D;
import java.awt.geom.RoundRectangle2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import javax.imageio.ImageIO;
import org.springframework.stereotype.Service;

/** A imagem que aparece quando a página é colada no WhatsApp: a fachada do negócio, 1200x630. */
@Service
public class ShareImageService {

    private static final int W = 1200;
    private static final int H = 630;
    private static final int AWNING = 150;
    private static final int BAND = 96;
    private static final int STRIPES = 12;
    private static final Color INK = new Color(0x141A3A);

    private final Font display;
    private final Font text;

    public ShareImageService() {
        this.display = load("/fonts/Gabarito-ExtraBold.ttf");
        this.text = load("/fonts/Gabarito-Medium.ttf");
    }

    public byte[] render(Page page, String address) {
        BufferedImage img = new BufferedImage(W, H, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_FRACTIONALMETRICS, RenderingHints.VALUE_FRACTIONALMETRICS_ON);

        g.setColor(Color.WHITE);
        g.fillRect(0, 0, W, H);
        PageCover cover = page.getTheme().getCover();
        if (cover != null && "toldo".equals(cover.type())) {
            awning(g, stripeColors(page));
        } else {
            band(g, page, cover);
        }

        g.setColor(INK);
        g.setFont(fit(g, page.getDisplayName(), 112, 56, W - 160));
        center(g, ellipsize(g.getFontMetrics(), page.getDisplayName(), W - 160), 355);

        if (page.getBio() != null && !page.getBio().isBlank()) {
            g.setFont(text.deriveFont(36f));
            g.setColor(new Color(0x4A5078));
            center(g, ellipsize(g.getFontMetrics(), page.getBio().replaceAll("\\s+", " "), W - 200), 422);
        }

        g.setFont(display.deriveFont(38f));
        int aw = g.getFontMetrics().stringWidth(address);
        Color accent = color(page.getTheme().getAccentColor(), new Color(0x2340E0));
        g.setColor(accent);
        g.fill(new RoundRectangle2D.Double((W - aw) / 2.0 - 40, 490, aw + 80, 84, 28, 28));
        g.setColor(luminance(accent) > 0.3 ? INK : Color.WHITE);
        center(g, address, 545);
        g.dispose();

        try (var out = new ByteArrayOutputStream()) {
            ImageIO.write(img, "png", out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Falha ao gerar a imagem de compartilhamento", e);
        }
    }

    /** Sem toldo, a faixa do alto repete as cores do banner, ou a cor principal. */
    private static void band(Graphics2D g, Page page, PageCover cover) {
        Color accent = color(page.getTheme().getAccentColor(), INK);
        List<String> cores = cover == null ? null : cover.cores();
        if (cores != null && cores.size() == 2) {
            g.setPaint(new GradientPaint(0, 0, color(cores.get(0), accent), W, 0, color(cores.get(1), accent)));
        } else {
            g.setColor(cover == null || cover.cor() == null ? accent : color(cover.cor(), accent));
        }
        g.fillRect(0, 0, W, BAND);
    }

    private static void awning(Graphics2D g, Color[] colors) {
        double w = (double) W / STRIPES;
        g.setColor(new Color(0x14, 0x1A, 0x3A, 28)); // sombra das ondas
        for (int i = 0; i < STRIPES; i++) {
            g.fill(new Arc2D.Double(i * w, AWNING - w / 2 + 10, w, w, 180, 180, Arc2D.PIE));
        }
        for (int i = 0; i < STRIPES; i++) {
            g.setColor(colors[i % 2]);
            g.fill(new Rectangle2D.Double(i * w, 0, w + 0.5, AWNING + 0.5));
            g.fill(new Arc2D.Double(i * w, AWNING - w / 2, w, w, 180, 180, Arc2D.PIE));
        }
    }

    private static Color[] stripeColors(Page page) {
        PageCover cover = page.getTheme().getCover();
        List<String> cores = cover == null ? null : cover.cores();
        Color light = new Color(0xEEF0FB);
        if (cores != null && cores.size() == 2) {
            return new Color[] { color(cores.get(0), INK), onWhite(color(cores.get(1), light), light) };
        }
        return new Color[] { color(page.getTheme().getAccentColor(), INK), light };
    }

    /** Listra branca sumiria no fundo branco. */
    private static Color onWhite(Color c, Color fallback) {
        return luminance(c) > 0.95 ? fallback : c;
    }

    private Font fit(Graphics2D g, String s, int max, int min, int width) {
        for (int size = max; size > min; size -= 4) {
            Font f = display.deriveFont((float) size);
            if (g.getFontMetrics(f).stringWidth(s) <= width) return f;
        }
        return display.deriveFont((float) min);
    }

    private static String ellipsize(FontMetrics fm, String s, int width) {
        if (fm.stringWidth(s) <= width) return s;
        int end = s.length();
        while (end > 1 && fm.stringWidth(s.substring(0, end).stripTrailing() + "…") > width) {
            end = s.offsetByCodePoints(end, -1);
        }
        return s.substring(0, end).stripTrailing() + "…";
    }

    private static void center(Graphics2D g, String s, int baseline) {
        g.drawString(s, (W - g.getFontMetrics().stringWidth(s)) / 2f, baseline);
    }

    private static Color color(String hex, Color fallback) {
        try {
            return Color.decode(hex);
        } catch (RuntimeException e) {
            return fallback;
        }
    }

    private static double luminance(Color c) {
        double[] v = { c.getRed() / 255.0, c.getGreen() / 255.0, c.getBlue() / 255.0 };
        for (int i = 0; i < 3; i++) v[i] = v[i] <= 0.03928 ? v[i] / 12.92 : Math.pow((v[i] + 0.055) / 1.055, 2.4);
        return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    }

    private static Font load(String path) {
        try (InputStream in = ShareImageService.class.getResourceAsStream(path)) {
            return Font.createFont(Font.TRUETYPE_FONT, in);
        } catch (IOException | FontFormatException e) {
            throw new IllegalStateException("Fonte ausente: " + path, e);
        }
    }
}
