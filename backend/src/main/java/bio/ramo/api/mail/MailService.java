package bio.ramo.api.mail;

import bio.ramo.api.config.AppProperties;
import jakarta.mail.internet.MimeMessage;
import java.nio.charset.StandardCharsets;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

/** E-mails transacionais: um só layout, sempre com versão em texto. Nunca derruba quem chamou. */
@Service
public class MailService {

    private static final Logger log = LoggerFactory.getLogger(MailService.class);

    private final ObjectProvider<JavaMailSender> sender;
    private final AppProperties props;

    public MailService(ObjectProvider<JavaMailSender> sender, AppProperties props) {
        this.sender = sender;
        this.props = props;
    }

    /** Conteúdo em texto puro; tudo é escapado ao virar HTML. buttonPath é relativo ao site. */
    public record Message(String to, String subject, String title, String[] paragraphs,
                          String buttonLabel, String buttonPath) {}

    @Async
    public void send(Message m) {
        String url = m.buttonPath() == null ? null : siteUrl(m.buttonPath());
        String text = m.title() + "\n\n" + String.join("\n\n", m.paragraphs())
                + (url == null ? "" : "\n\n" + m.buttonLabel() + ": " + url) + "\n\nRamo";
        JavaMailSender mailer = sender.getIfAvailable();
        if (!props.getMail().isEnabled() || mailer == null) {
            // Só acontece fora de produção: o link de redefinição de senha aparece aqui.
            log.info("E-mail (não enviado) para {}: {}\n{}", m.to(), m.subject(), text);
            return;
        }
        try {
            MimeMessage mime = mailer.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mime, true, StandardCharsets.UTF_8.name());
            helper.setFrom(props.getMail().getFrom());
            helper.setTo(m.to());
            helper.setSubject(m.subject());
            helper.setText(text, html(m, url));
            mailer.send(mime);
        } catch (Exception e) {
            log.error("Falha ao enviar o e-mail \"{}\": {}", m.subject(), e.getMessage());
        }
    }

    private String siteUrl(String path) {
        String base = props.getPublicBaseUrl();
        return (base.endsWith("/") ? base.substring(0, base.length() - 1) : base) + path;
    }

    private static String html(Message m, String url) {
        StringBuilder body = new StringBuilder();
        for (String p : m.paragraphs()) {
            body.append("<p style=\"margin:0 0 16px;font-size:16px;line-height:1.55;color:#33385c\">")
                    .append(HtmlUtils.htmlEscape(p, "UTF-8").replace("\n", "<br>")).append("</p>");
        }
        String button = url == null ? "" : """
                <a href="%s" style="display:inline-block;margin:8px 0 4px;padding:14px 24px;border-radius:12px;background:#2340e0;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none">%s</a>"""
                .formatted(HtmlUtils.htmlEscape(url, "UTF-8"), HtmlUtils.htmlEscape(m.buttonLabel(), "UTF-8"));
        return """
                <!doctype html><html lang="pt-BR"><body style="margin:0;padding:24px 12px;background:#eef0fb;font-family:Arial,Helvetica,sans-serif">
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0"><tr><td align="center">
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden">
                <tr><td style="padding:32px 32px 28px">
                <p style="margin:0 0 20px;font-size:22px;font-weight:800;color:#141a3a">ramo</p>
                <h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;color:#141a3a">%s</h1>%s%s
                </td></tr></table></td></tr></table></body></html>"""
                .formatted(HtmlUtils.htmlEscape(m.title(), "UTF-8"), body, button);
    }
}
