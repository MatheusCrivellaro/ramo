package bio.ramo.api.contact;

import bio.ramo.api.billing.PlanService;
import bio.ramo.api.common.ApiException;
import bio.ramo.api.contact.dto.ContactDtos.ContactResponse;
import bio.ramo.api.contact.dto.ContactDtos.PublicContactRequest;
import bio.ramo.api.page.Page;
import bio.ramo.api.page.PageRepository;
import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ContactService {

    private final ContactRepository contacts;
    private final PageRepository pages;

    private final PlanService plans;

    public ContactService(ContactRepository contacts, PageRepository pages, PlanService plans) {
        this.plans = plans;
        this.contacts = contacts;
        this.pages = pages;
    }

    /** Texto canônico de consentimento — o mesmo mostrado no bloco público
     *  (espelhado em frontend/src/components/ContactCapture/ContactCapture.tsx;
     *  mudou aqui, muda lá — os testes dos dois lados pinam a string). */
    public static String consentText(Page page) {
        return "Autorizo " + page.getDisplayName()
                + " a guardar meu nome e contato para me enviar novidades."
                + " Posso pedir a exclusão quando quiser.";
    }

    @Transactional
    public void submit(Page page, PublicContactRequest req) {
        if (!Boolean.TRUE.equals(req.consent())) {
            throw ApiException.badRequest("É preciso autorizar o uso do contato para receber novidades.");
        }
        String email = normalizeEmail(req.email());
        String phone = normalizePhone(req.phone());
        if (email == null && phone == null) {
            throw ApiException.badRequest("Informe um WhatsApp ou um e-mail para receber as novidades.");
        }
        // Honeypot DEPOIS de toda a validação: assim a resposta depende só de o
        // payload ser válido — 400 idêntico com ou sem honeypot, 202 idêntico
        // para sucesso, duplicado e bot. Curto-circuitar antes das validações
        // abriria o oráculo (400 sem honeypot vs. 202 com) que entregaria ao
        // bot qual campo é a armadilha.
        if (req.website() != null && !req.website().isBlank()) {
            return; // bot: 202 idêntico, nada gravado
        }
        boolean jaExiste = (email != null && contacts.existsByPageIdAndEmailIgnoreCase(page.getId(), email))
                || (phone != null && contacts.existsByPageIdAndPhone(page.getId(), phone));
        if (jaExiste) {
            return; // já inscrito: 202 idêntico — a lista não é enumerável de fora
        }
        contacts.save(new Contact(page.getId(), req.name().trim(), email, phone, consentText(page)));
    }

    @Transactional(readOnly = true)
    public List<ContactResponse> list(UUID userId) {
        Page page = requireOwnPage(userId);
        List<Contact> all = contacts.findByPageIdOrderByCreatedAtDesc(page.getId());
        // Nenhum contato se perde: os que passam do limite entram mascarados (mais novos primeiro na
        // lista) e podem ser excluídos a pedido do titular mesmo sem o plano.
        int hidden = Math.max(0, all.size() - plans.planOf(userId).maxContacts());
        return java.util.stream.IntStream.range(0, all.size())
                .mapToObj(i -> toResponse(all.get(i), i < hidden))
                .toList();
    }

    private static ContactResponse toResponse(Contact c, boolean masked) {
        if (!masked) {
            return new ContactResponse(c.getId().toString(), c.getName(), c.getEmail(), c.getPhone(),
                    c.getConsentText(), c.getCreatedAt(), false);
        }
        String initial = c.getName().substring(0, c.getName().offsetByCodePoints(0, 1));
        return new ContactResponse(c.getId().toString(), initial + "•••••", null, null, null, c.getCreatedAt(), true);
    }

    /** Exclusão a pedido (LGPD): o dono apaga o contato de vez. */
    @Transactional
    public void delete(UUID userId, UUID contactId) {
        Page page = requireOwnPage(userId);
        Contact contact = contacts.findByIdAndPageId(contactId, page.getId())
                .orElseThrow(() -> ApiException.notFound("Contato não encontrado."));
        contacts.delete(contact);
    }

    /** CSV para Excel BR: BOM UTF-8 + separador ';' + data no fuso da página. */
    @Transactional(readOnly = true)
    public byte[] exportCsv(UUID userId) {
        plans.requirePaid(userId, "Baixar a lista de contatos em planilha faz parte do plano Pro.");
        Page page = requireOwnPage(userId);
        int max = plans.planOf(userId).maxContacts();
        ZoneId zone;
        try {
            zone = ZoneId.of(page.getOpenNow().getTimezone());
        } catch (Exception e) {
            zone = ZoneId.of("America/Sao_Paulo");
        }
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
        StringBuilder sb = new StringBuilder("\uFEFF"); // BOM UTF-8: Excel BR abre acentos corretamente
        sb.append("nome;email;telefone;consentimento;data\n");
        List<Contact> all = contacts.findByPageIdOrderByCreatedAtDesc(page.getId());
        for (Contact c : all.subList(Math.max(0, all.size() - max), all.size())) {
            sb.append(csv(c.getName())).append(';')
              .append(csv(c.getEmail())).append(';')
              .append(csv(c.getPhone())).append(';')
              .append(csv(c.getConsentText())).append(';')
              .append(fmt.format(c.getCreatedAt().atZone(zone)))
              .append('\n');
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private Page requireOwnPage(UUID userId) {
        return pages.findByUserId(userId)
                .orElseThrow(() -> ApiException.notFound("Página não encontrada."));
    }

    private static String normalizeEmail(String raw) {
        return (raw == null || raw.isBlank()) ? null : raw.trim().toLowerCase(Locale.ROOT);
    }

    private static String normalizePhone(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String digits = raw.replaceAll("\\D", "");
        if (digits.length() < 10 || digits.length() > 13) {
            throw ApiException.badRequest("Telefone inválido. Use DDD + número, como (11) 99999-0000.");
        }
        return digits;
    }

    /** Caracteres com que o Excel/Sheets começam a avaliar a célula como fórmula. */
    private static final String GATILHOS_DE_FORMULA = "=+-@\t\r";

    private static String csv(String v) {
        if (v == null || v.isEmpty()) return "";
        // O nome vem de um formulário público — nunca é confiável, e este CSV
        // existe justamente para ser aberto no Excel. Sem o apóstrofo, um
        // "=HYPERLINK(...)" enviado por um bot vira fórmula ativa na planilha
        // do dono (as aspas do quoting não protegem: o Excel avalia depois de
        // desfazê-las).
        if (GATILHOS_DE_FORMULA.indexOf(v.charAt(0)) >= 0) {
            v = "'" + v;
        }
        if (v.contains(";") || v.contains("\"") || v.contains("\n")) {
            return '"' + v.replace("\"", "\"\"") + '"';
        }
        return v;
    }
}
