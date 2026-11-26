#!/usr/bin/env python3
"""
Descobre a próxima versão de marketing (CFBundleShortVersionString) do iOS.

Consulta o App Store Connect (versões da loja + trains do TestFlight) e devolve
uma versão estritamente maior que a mais alta já usada. Assim cada build do
Codemagic sobe sozinho (1.1 -> 1.2 -> 1.3 ...) e nunca repete um train fechado.

Se a API não estiver disponível, cai num fallback SEMPRE maior que o piso
$IOS_MARKETING_VERSION: major.(minor + BUILD_NUMBER), que é monotônico porque o
Codemagic incrementa BUILD_NUMBER a cada build.
Imprime SOMENTE a versão final no stdout; logs vão para stderr.
"""
import json
import os
import re
import sys
import time
import urllib.request

APP_ID = os.environ.get("APP_STORE_APPLE_ID", "").strip()
FLOOR = os.environ.get("IOS_MARKETING_VERSION", "1.0").strip() or "1.0"


def log(msg):
    print(msg, file=sys.stderr)


def parse(v):
    parts = re.findall(r"\d+", v or "")
    nums = [int(p) for p in parts[:3]]
    while len(nums) < 3:
        nums.append(0)
    return tuple(nums)


def fmt(t):
    return f"{t[0]}.{t[1]}" if t[2] == 0 else f"{t[0]}.{t[1]}.{t[2]}"


def bump(t):
    return (t[0], t[1] + 1, 0)


def token():
    key_id = os.environ.get("APP_STORE_CONNECT_KEY_IDENTIFIER")
    issuer = os.environ.get("APP_STORE_CONNECT_ISSUER_ID")
    private_key = os.environ.get("APP_STORE_CONNECT_PRIVATE_KEY")
    if not (key_id and issuer and private_key):
        return None
    try:
        import jwt  # PyJWT
    except ImportError:
        os.system(f"{sys.executable} -m pip install --quiet PyJWT cryptography")
        import jwt
    now = int(time.time())
    return jwt.encode(
        {"iss": issuer, "iat": now, "exp": now + 600, "aud": "appstoreconnect-v1"},
        private_key.replace("\\n", "\n"),
        algorithm="ES256",
        headers={"kid": key_id, "typ": "JWT"},
    )


def fetch(path, tok):
    req = urllib.request.Request(
        "https://api.appstoreconnect.apple.com" + path,
        headers={"Authorization": f"Bearer {tok}"},
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def main():
    highest = parse(FLOOR)
    log(f"piso configurado: {fmt(highest)}")
    tok = None
    try:
        tok = token()
    except Exception as e:  # noqa: BLE001
        log(f"aviso: nao foi possivel gerar o token da API ({e})")

    api_ok = False
    if tok and APP_ID:
        for path in (
            f"/v1/apps/{APP_ID}/appStoreVersions?limit=200&fields[appStoreVersions]=versionString",
            f"/v1/apps/{APP_ID}/preReleaseVersions?limit=200&fields[preReleaseVersions]=version",
        ):
            try:
                data = fetch(path, tok)
            except Exception as e:  # noqa: BLE001
                log(f"aviso: consulta falhou ({path.split('/')[-1][:20]}): {e}")
                continue
            api_ok = True
            for item in data.get("data", []):
                attrs = item.get("attributes", {})
                v = attrs.get("versionString") or attrs.get("version")
                if not v:
                    continue
                p = parse(v)
                log(f"  versao existente na Apple: {v}")
                if p > highest:
                    highest = p

    if api_ok:
        nxt = bump(highest)
    else:
        # Nunca reutilizar o piso: o train dessa versão já está fechado na Apple
        # (erros 90062 / 90186). BUILD_NUMBER cresce a cada build do Codemagic,
        # então major.(minor + BUILD_NUMBER) é sempre novo e crescente.
        try:
            build_number = int(os.environ.get("BUILD_NUMBER", "1") or "1")
        except ValueError:
            build_number = 1
        build_number = max(build_number, 1)
        nxt = (highest[0], highest[1] + build_number, 0)
        log(
            "API do App Store Connect indisponivel; usando fallback "
            f"baseado em BUILD_NUMBER={build_number}."
        )

    log(f"proxima versao iOS: {fmt(nxt)}")
    print(fmt(nxt))


main()
