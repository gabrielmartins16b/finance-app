import jwt
from jwt import PyJWKClient

from app.core.config import get_settings


class InvalidToken(Exception):
    pass


def decode_supabase_token(token: str) -> dict:
    """Valida o JWT emitido pelo Supabase Auth e devolve os claims.

    - HS256: usa o JWT Secret do projeto (chave legada).
    - RS256/ES256: busca a chave publica no JWKS do projeto.
    """
    settings = get_settings()
    try:
        alg = jwt.get_unverified_header(token).get("alg")
        if alg == "HS256":
            key = settings.supabase_jwt_secret
            algorithms = ["HS256"]
        else:
            jwks_url = f"{settings.supabase_url}/auth/v1/.well-known/jwks.json"
            key = PyJWKClient(jwks_url).get_signing_key_from_jwt(token).key
            algorithms = [alg]
        return jwt.decode(token, key, algorithms=algorithms, audience="authenticated")
    except Exception as exc:
        raise InvalidToken(str(exc)) from exc
