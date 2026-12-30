package bio.ramo.api.page;

import org.springframework.stereotype.Service;

/** Builds a vCard 3.0 (.vcf) document from page contact data. */
@Service
public class VCardService {

    public String build(Page page, String pageUrl) {
        VCardInfo v = page.getVcard();
        StringBuilder sb = new StringBuilder();
        sb.append("BEGIN:VCARD\r\n");
        sb.append("VERSION:3.0\r\n");
        sb.append("FN:").append(escape(page.getDisplayName())).append("\r\n");
        sb.append("N:").append(escape(page.getDisplayName())).append(";;;;\r\n");
        if (v.getPhone() != null && !v.getPhone().isBlank()) {
            sb.append("TEL;TYPE=CELL:").append(escape(v.getPhone())).append("\r\n");
        }
        if (v.getEmail() != null && !v.getEmail().isBlank()) {
            sb.append("EMAIL;TYPE=INTERNET:").append(escape(v.getEmail())).append("\r\n");
        }
        if (pageUrl != null && !pageUrl.isBlank()) {
            sb.append("URL:").append(escape(pageUrl)).append("\r\n");
        }
        sb.append("END:VCARD\r\n");
        return sb.toString();
    }

    private String escape(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\")
                .replace(";", "\\;")
                .replace(",", "\\,")
                .replace("\r", "")
                .replace("\n", "\\n");
    }
}
