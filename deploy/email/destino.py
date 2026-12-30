"""Define para onde vão os e-mails de ajuda@ramo.bio. Uso: python deploy/email/destino.py ENDERECO [regiao]"""

import json
import re
import subprocess
import sys

NOME = "ramo-recebe-email"


def define(endereco: str, regiao: str = "us-east-2") -> None:
    if not re.fullmatch(r"[\w.+-]+@[\w-]+(\.[\w-]+)+", endereco):
        sys.exit("Endereço inválido.")
    aws = ["aws", "lambda", "--region", regiao]
    atual = json.loads(
        subprocess.check_output([*aws, "get-function-configuration", "--function-name", NOME, "--output", "json"])
    )["Environment"]["Variables"]
    ambiente = json.dumps({"Variables": {**atual, "DESTINO": endereco}})
    subprocess.run(
        [*aws, "update-function-configuration", "--function-name", NOME, "--environment", ambiente,
         "--query", "LastUpdateStatus", "--output", "text"],
        check=True, stdout=subprocess.DEVNULL,
    )  # fmt: skip
    print("Destino definido.")


if __name__ == "__main__":
    if len(sys.argv) not in (2, 3):
        sys.exit(__doc__)
    define(*sys.argv[1:])
