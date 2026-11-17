#!/usr/bin/env python3
"""Abre e restaura a origem da política 128 durante a validação do certificado."""

import json
import os
import ssl
import sys
import urllib.error
import urllib.request
from pathlib import Path

POLITICA = "128"
ESTADO = Path("/var/lib/cantina/origem-politica.json")


def chamar(method, path, data=None):
    base = os.environ["FGT_URL"].rstrip("/")
    token = os.environ["FGT_TOKEN"]
    body = None if data is None else json.dumps(data).encode()
    req = urllib.request.Request(
        base + path,
        data=body,
        method=method,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "User-Agent": "cantina-renovacao",
        },
    )
    ctx = ssl._create_unverified_context()
    try:
        with urllib.request.urlopen(req, timeout=30, context=ctx) as resp:
            return json.loads(resp.read().decode())
    except urllib.error.HTTPError as erro:
        detalhe = erro.read().decode("utf-8", "replace")[:300]
        raise SystemExit(f"fortigate {erro.code} {detalhe}") from None


def politica():
    return chamar("GET", f"/api/v2/cmdb/firewall/policy/{POLITICA}?vdom=root")["results"][0]


def gravar_origem(nomes):
    chamar(
        "PUT",
        f"/api/v2/cmdb/firewall/policy/{POLITICA}?vdom=root",
        {**politica(), "srcaddr": [{"name": nome} for nome in nomes]},
    )


def abrir():
    atual = [item.get("name") for item in politica().get("srcaddr", [])]
    if not ESTADO.exists():
        ESTADO.parent.mkdir(parents=True, exist_ok=True)
        ESTADO.write_text(json.dumps(atual))
        os.chmod(ESTADO, 0o600)
    if atual != ["all"]:
        gravar_origem(["all"])
    print("origem", ["all"])


def restaurar():
    if not ESTADO.exists():
        print("origem_sem_alteracao")
        return
    nomes = json.loads(ESTADO.read_text())
    gravar_origem(nomes)
    ESTADO.unlink()
    print("origem", nomes)


def main():
    if len(sys.argv) != 2 or sys.argv[1] not in ("abrir", "restaurar"):
        raise SystemExit("uso: cantina-firewall.py abrir|restaurar")
    if sys.argv[1] == "abrir":
        abrir()
    else:
        restaurar()


if __name__ == "__main__":
    main()
