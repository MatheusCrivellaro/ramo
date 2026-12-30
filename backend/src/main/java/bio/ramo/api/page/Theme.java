package bio.ramo.api.page;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/** Visual theme configuration for a page. */
@Embeddable
public class Theme {

    @Column(name = "theme_preset", nullable = false)
    private String preset = "mata";

    @Column(name = "theme_accent_color", nullable = false)
    private String accentColor = "#D8517E";

    @Column(name = "theme_button_shape", nullable = false)
    private String buttonShape = "arredondado";

    @Column(name = "theme_font_pair", nullable = false)
    private String fontPair = "organico";

    @Column(name = "theme_show_stem", nullable = false)
    private boolean showStem = false;

    @Column(name = "theme_living", nullable = false)
    private boolean livingTheme = true;

    @Column(name = "theme_stem_style")
    private String stemStyle;

    @Column(name = "theme_button_style")
    private String buttonStyle;

    @Column(name = "theme_button_hover")
    private String buttonHover;

    @Column(name = "theme_button_size")
    private String buttonSize;

    @Column(name = "theme_accent_color_2")
    private String accentColor2;

    @Column(name = "theme_card_color")
    private String cardColor;

    @Column(name = "theme_card_text_color")
    private String cardTextColor;

    @Column(name = "theme_text_color")
    private String textColor;

    @Column(name = "theme_avatar_shape")
    private String avatarShape;

    @Column(name = "theme_avatar_frame", nullable = false)
    private boolean avatarFrame = false;

    @Column(name = "theme_named_theme")
    private String namedTheme;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "theme_background")
    private PageBackground background;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "theme_cover")
    private PageCover cover;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "theme_details")
    private PageDetails details;

    public String getPreset() { return preset; }
    public void setPreset(String v) { this.preset = v; }
    public String getAccentColor() { return accentColor; }
    public void setAccentColor(String v) { this.accentColor = v; }
    public String getButtonShape() { return buttonShape; }
    public void setButtonShape(String v) { this.buttonShape = v; }
    public String getFontPair() { return fontPair; }
    public void setFontPair(String v) { this.fontPair = v; }
    public boolean isShowStem() { return showStem; }
    public void setShowStem(boolean v) { this.showStem = v; }
    public boolean isLivingTheme() { return livingTheme; }
    public void setLivingTheme(boolean v) { this.livingTheme = v; }
    public String getStemStyle() { return stemStyle; }
    public void setStemStyle(String v) { this.stemStyle = v; }
    public String getButtonStyle() { return buttonStyle; }
    public void setButtonStyle(String v) { this.buttonStyle = v; }
    public String getButtonHover() { return buttonHover; }
    public void setButtonHover(String v) { this.buttonHover = v; }
    public String getButtonSize() { return buttonSize; }
    public void setButtonSize(String v) { this.buttonSize = v; }
    public String getAccentColor2() { return accentColor2; }
    public void setAccentColor2(String v) { this.accentColor2 = v; }
    public String getCardColor() { return cardColor; }
    public void setCardColor(String v) { this.cardColor = v; }
    public String getCardTextColor() { return cardTextColor; }
    public void setCardTextColor(String v) { this.cardTextColor = v; }
    public String getTextColor() { return textColor; }
    public void setTextColor(String v) { this.textColor = v; }
    public String getAvatarShape() { return avatarShape; }
    public void setAvatarShape(String v) { this.avatarShape = v; }
    public boolean isAvatarFrame() { return avatarFrame; }
    public void setAvatarFrame(boolean v) { this.avatarFrame = v; }
    public String getNamedTheme() { return namedTheme; }
    public void setNamedTheme(String v) { this.namedTheme = v; }
    public PageBackground getBackground() { return background; }
    public void setBackground(PageBackground v) { this.background = v; }
    public PageCover getCover() { return cover; }
    public void setCover(PageCover v) { this.cover = v; }
    public PageDetails getDetails() { return details; }
    public void setDetails(PageDetails v) { this.details = v; }
}
