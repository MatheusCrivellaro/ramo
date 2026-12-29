"""Token de acesso (JWT curto), tokens opacos e senhas."""

import hashlib
import secrets
import time
from uuid import UUID

import bcrypt
import jwt

ISSUER = "ramo"
BCRYPT_COST = 12
# Hash de uma senha sorteada e jogada fora: ocupa o lugar do hash real quando a conta não existe.
DECOY_HASH = "$2b$12$eTgQxjaQRUX6x2d7B4YN4u.FreJtiM60rpgeq5HdOrZ0wAG0MT2sm"
SKEW = 60  # segundos de tolerância entre relógios


def issue_access(secret: str, user_id: UUID, email: str, ttl: int) -> str:
    agora = int(time.time())
    claims = {"iss": ISSUER, "sub": str(user_id), "iat": agora, "exp": agora + ttl, "email": email}
    return jwt.encode(claims, secret, algorithm="HS256")


def read_access(secret: str, token: str) -> str | None:
    """O `sub` do token, ou None se assinatura, emissor ou validade não conferem."""
    try:
        claims = jwt.decode(
            token,
            secret,
            algorithms=["HS256"],  # fixo: o cabeçalho do token não escolhe o algoritmo
            issuer=ISSUER,
            leeway=SKEW,
            options={"require": ["exp", "iss", "sub"]},
        )
    except jwt.InvalidTokenError:
        return None
    return claims["sub"]


def opaque() -> str:
    return secrets.token_urlsafe(32)


def sha256_hex(value: str) -> str:
    return hashlib.sha256(value.encode()).hexdigest()


def hash_password(raw: str) -> str:
    return bcrypt.hashpw(raw.encode(), bcrypt.gensalt(BCRYPT_COST)).decode()


def check_password(raw: str, hashed: str) -> bool:
    # O BCrypt só usa 72 bytes; nenhuma senha maior é aceita no cadastro (ver auth.PASSWORD).
    return bcrypt.checkpw(raw.encode()[:72], hashed.encode())
