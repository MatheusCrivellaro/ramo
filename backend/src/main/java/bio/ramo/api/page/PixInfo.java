package bio.ramo.api.page;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** PIX payment data shown on the public page. */
@Embeddable
public class PixInfo {

    @Column(name = "pix_enabled", nullable = false)
    private boolean enabled = false;

    @Column(name = "pix_key_type")
    private String keyType;

    @Column(name = "pix_key")
    private String key;

    @Column(name = "pix_merchant_name")
    private String merchantName;

    /** CSV normalizado "10.00,25.00" (até 3 sugestões de valor do BR Code). */
    @Column(name = "pix_suggested_amounts", length = 60)
    private String suggestedAmounts;

    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean v) { this.enabled = v; }
    public String getKeyType() { return keyType; }
    public void setKeyType(String v) { this.keyType = v; }
    public String getKey() { return key; }
    public void setKey(String v) { this.key = v; }
    public String getMerchantName() { return merchantName; }
    public void setMerchantName(String v) { this.merchantName = v; }
    public String getSuggestedAmounts() { return suggestedAmounts; }

    public void setSuggestedAmounts(String suggestedAmounts) { this.suggestedAmounts = suggestedAmounts; }

    public java.util.List<String> suggestedAmountsList() {
        return suggestedAmounts == null || suggestedAmounts.isBlank()
                ? java.util.List.of()
                : java.util.List.of(suggestedAmounts.split(","));
    }
}
