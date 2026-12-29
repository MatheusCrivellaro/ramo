"""Configuração por variáveis de ambiente. Os nomes são os mesmos de sempre (ver README)."""

import os
from dataclasses import dataclass, field
from urllib.parse import urlsplit

SEGREDO_DEV = "dev-only-insecure-secret-change-me-please-32b!"
SAL_DEV = "dev-analytics-salt-change-me"


@dataclass
class Config:
    prod: bool = False
    db_url: str = "postgresql://localhost:5432/ramo"
    db_username: str = "ramo"
    db_password: str = "ramo"
    jwt_secret: str = SEGREDO_DEV
    access_ttl: int = 900
    refresh_ttl: int = 60 * 60 * 24 * 30
    cookie_secure: bool = False
    analytics_salt: str = SAL_DEV
    # Para o CORS, localhost e 127.0.0.1 são origens distintas.
    cors_origins: list[str] = field(default_factory=lambda: ["http://localhost:5173", "http://127.0.0.1:5173"])
    public_base_url: str = "http://localhost:5173"
    uploads_dir: str = "./data/arquivos"
    uploads_base_url: str = "http://localhost:8080"
    trust_forwarded_headers: bool = False
    trusted_proxies: list[str] = field(default_factory=list)
    # Atrás do Caddy: X-Forwarded-* só vale quando a conexão vem de rede privada.
    behind_private_proxy: bool = False
    guardian_enabled: bool = True
    guardian_timeout_ms: int = 4000
    billing_provider: str = "simulado"
    mp_access_token: str = ""
    mp_webhook_secret: str = ""
    mp_api_base_url: str = "https://api.mercadopago.com"
    grace_days: int = 5
    mail_enabled: bool = False
    mail_from: str = "Ramo <oi@ramo.bio>"
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_username: str = ""
    smtp_password: str = ""
    seed: bool = True
    # Quem vende (Decreto 7.962/2013): sai nos recibos e no fim de todo e-mail.
    legal_name: str = ""
    legal_id: str = ""
    legal_address: str = ""
    support_email: str = ""
    # Plantão das denúncias: e-mails e, para as urgentes, um endereço que recebe o aviso (ntfy, por exemplo).
    oncall_emails: list[str] = field(default_factory=list)
    oncall_webhook: str = ""

    def __post_init__(self):
        if len(self.jwt_secret.encode()) < 32:
            raise RuntimeError("APP_JWT_SECRET deve ter ao menos 32 bytes para HS256.")
        if self.billing_provider not in ("simulado", "mercadopago"):
            raise RuntimeError("APP_BILLING_PROVIDER deve ser simulado ou mercadopago.")
        if self.billing_provider == "mercadopago" and not (
            self.mp_access_token.strip() and self.mp_webhook_secret.strip()
        ):
            # Melhor não subir do que vender sem conseguir confirmar o pagamento.
            raise RuntimeError("Mercado Pago sem chaves: defina APP_MP_ACCESS_TOKEN e APP_MP_WEBHOOK_SECRET.")

    @property
    def base(self) -> str:
        """Endereço público, sem a barra final."""
        return self.public_base_url.removesuffix("/")

    @property
    def legal(self) -> str:
        """Nome, CNPJ e endereço de quem vende, em uma linha."""
        return " · ".join(v for v in (self.legal_name, self.legal_id, self.legal_address) if v)

    @property
    def base_sem_protocolo(self) -> str:
        return self.base.removeprefix("https://").removeprefix("http://")

    @property
    def site_host(self) -> str:
        return urlsplit(self.public_base_url).hostname or ""


def _lista(valor: str) -> list[str]:
    return [v.strip() for v in valor.split(",") if v.strip()]


def _sim(valor: str) -> bool:
    return valor.strip().lower() in ("true", "1", "yes", "on")


def from_env(env=None) -> Config:
    """Lê o ambiente. Em prod, a falta de qualquer variável obrigatória impede a subida."""
    env = os.environ if env is None else env
    prod = env.get("SPRING_PROFILES_ACTIVE", "dev").strip() == "prod"

    faltando = []

    def ler(nome: str, padrao_dev: str | None) -> str:
        valor = env.get(nome)
        if prod and (valor is None or not valor.strip()):
            faltando.append(nome)
            return "?" * 32
        return valor if valor is not None else (padrao_dev or "")

    base = env.get("APP_PUBLIC_BASE_URL", "http://localhost:5173")
    suporte = ler("APP_SUPPORT_EMAIL", "")
    cfg = dict(
        prod=prod,
        db_url=ler("DB_URL", "postgresql://localhost:5432/ramo"),
        db_username=ler("DB_USERNAME", "ramo"),
        db_password=ler("DB_PASSWORD", "ramo"),
        jwt_secret=ler("APP_JWT_SECRET", SEGREDO_DEV),
        analytics_salt=ler("APP_ANALYTICS_SALT", SAL_DEV),
        mp_access_token=ler("APP_MP_ACCESS_TOKEN", ""),
        mp_webhook_secret=ler("APP_MP_WEBHOOK_SECRET", ""),
        mail_from=ler("APP_MAIL_FROM", "Ramo <oi@ramo.bio>"),
        smtp_host=ler("SMTP_HOST", ""),
        smtp_username=ler("SMTP_USERNAME", ""),
        smtp_password=ler("SMTP_PASSWORD", ""),
        legal_name=ler("APP_LEGAL_NAME", ""),
        legal_id=ler("APP_LEGAL_ID", ""),
        legal_address=ler("APP_LEGAL_ADDRESS", ""),
        support_email=suporte,
        oncall_emails=_lista(env.get("APP_ONCALL_EMAILS") or suporte),
        oncall_webhook=env.get("APP_ONCALL_WEBHOOK", "").strip(),
        smtp_port=int(env.get("SMTP_PORT") or 587),
        cookie_secure=prod,
        behind_private_proxy=prod,
        seed=not prod and _sim(env.get("APP_SEED_ENABLED", "true")),
        mail_enabled=prod,
        # O simulador libera plano sem dinheiro: em produção ele não existe, nem por engano.
        billing_provider="mercadopago" if prod else env.get("APP_BILLING_PROVIDER", "simulado"),
        public_base_url=base,
        uploads_dir=env.get("APP_UPLOADS_DIR", "./data/arquivos"),
        uploads_base_url=env.get("APP_UPLOADS_BASE_URL", "" if prod else "http://localhost:8080") or base,
        cors_origins=_lista(
            env.get("APP_CORS_ALLOWED_ORIGINS")
            or ("http://localhost:5173" if prod else "http://localhost:5173,http://127.0.0.1:5173")
        ),
        trust_forwarded_headers=_sim(env.get("APP_TRUST_FORWARDED_HEADERS", "false")),
        trusted_proxies=_lista(env.get("APP_TRUSTED_PROXIES", "")),
        guardian_enabled=_sim(env.get("APP_GUARDIAN_ENABLED", "true")),
        guardian_timeout_ms=int(env.get("APP_GUARDIAN_TIMEOUT_MS") or 4000),
        mp_api_base_url=env.get("APP_BILLING_API_BASE_URL", "https://api.mercadopago.com"),
        grace_days=int(env.get("APP_BILLING_GRACE_DAYS") or 5),
    )
    if faltando:
        raise RuntimeError("Faltam variáveis de ambiente obrigatórias em produção: " + ", ".join(faltando))
    return Config(**cfg)
