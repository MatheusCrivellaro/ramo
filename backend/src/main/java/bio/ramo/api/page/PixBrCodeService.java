package bio.ramo.api.page;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.util.Locale;
import org.springframework.stereotype.Service;

/**
 * Gera o payload EMV do "PIX Copia e Cola" (BR Code estático, padrão Banco Central).
 * Estrutura TLV: id (2 dígitos) + tamanho (2 dígitos) + valor.
 */
@Service
public class PixBrCodeService {

    /** Campo 60 (cidade) é obrigatório no BR Code; valor genérico aceito pelos apps de banco. */
    private static final String CITY = "BRASIL";
    private static final int MAX_NAME = 25;

    public String payload(String keyType, String key, String merchantName, BigDecimal amount) {
        String accountInfo = tlv("00", "br.gov.bcb.pix") + tlv("01", normalizeKey(keyType, key));
        StringBuilder sb = new StringBuilder();
        sb.append(tlv("00", "01"));
        sb.append(tlv("26", accountInfo));
        sb.append(tlv("52", "0000"));
        sb.append(tlv("53", "986"));
        if (amount != null) {
            sb.append(tlv("54", amount.setScale(2, RoundingMode.HALF_UP).toPlainString()));
        }
        sb.append(tlv("58", "BR"));
        sb.append(tlv("59", normalizeName(merchantName)));
        sb.append(tlv("60", CITY));
        sb.append(tlv("62", tlv("05", "***")));
        sb.append("6304");
        sb.append(Crc16.hex(sb.toString()));
        return sb.toString();
    }

    private static String tlv(String id, String value) {
        return id + String.format("%02d", value.length()) + value;
    }

    /** Nome do recebedor: ASCII sem acentos, máx. 25 chars (limite EMV do campo 59). */
    private static String normalizeName(String name) {
        if (name == null || name.isBlank()) {
            return "RAMO";
        }
        String ascii = Normalizer.normalize(name.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .replaceAll("[^\\x20-\\x7E]", "");
        if (ascii.isBlank()) {
            return "RAMO";
        }
        return ascii.length() > MAX_NAME ? ascii.substring(0, MAX_NAME).trim() : ascii;
    }

    /** Chave no formato do DICT: CPF/CNPJ só dígitos; telefone +55DDDNÚMERO; demais como estão. */
    private static String normalizeKey(String keyType, String key) {
        String type = keyType == null ? "" : keyType.toUpperCase(Locale.ROOT);
        String trimmed = key.trim();
        return switch (type) {
            case "CPF", "CNPJ" -> trimmed.replaceAll("\\D", "");
            case "TELEFONE" -> {
                String digits = trimmed.replaceAll("\\D", "");
                yield digits.startsWith("55") && digits.length() >= 12 ? "+" + digits : "+55" + digits;
            }
            case "EMAIL" -> trimmed.toLowerCase(Locale.ROOT);
            default -> trimmed;
        };
    }
}
