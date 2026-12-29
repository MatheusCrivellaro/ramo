"""Aberto agora: calcula a etiqueta a partir dos horários e do fuso da página."""

from datetime import datetime, time

MEIA_NOITE = time(0, 0)
DIAS = ["", "segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"]


def compute(enabled: bool, timezone: str, hours: list, now: datetime) -> dict:
    """`hours` tem day_of_week (1 = segunda), opens_at e closes_at; `now` já vem no fuso da página."""

    def resposta(aberto: bool, etiqueta: str | None) -> dict:
        return {"enabled": enabled, "open": aberto, "label": etiqueta, "timezone": timezone}

    if not enabled:
        return resposta(False, None)
    hoje, hora = now.isoweekday(), now.time().replace(tzinfo=None)

    for h in hours:
        if h["day_of_week"] == hoje and hora >= h["opens_at"]:
            if h["opens_at"] == h["closes_at"]:
                return resposta(True, "Aberto o dia todo")
            # Fechar antes da hora de abrir é fechar na madrugada do dia seguinte; 00:00, no fim do dia.
            if h["closes_at"] < h["opens_at"] or hora < h["closes_at"]:
                return resposta(True, "Aberto · fecha às " + _hora(h["closes_at"]))
    ontem = (hoje - 2) % 7 + 1
    for h in hours:
        if h["day_of_week"] == ontem and hora < h["closes_at"] < h["opens_at"]:
            return resposta(True, "Aberto · fecha às " + _hora(h["closes_at"]))

    for adiante in range(8):
        dia = (hoje - 1 + adiante) % 7 + 1
        aberturas = [h["opens_at"] for h in hours if h["day_of_week"] == dia and (adiante or h["opens_at"] > hora)]
        if aberturas:
            quando = {0: "abre às", 1: "abre amanhã às"}.get(adiante, f"abre {DIAS[dia]} às")
            return resposta(False, f"Fechado · {quando} {_hora(min(aberturas))}")
    return resposta(False, "Fechado")


def _hora(t: time) -> str:
    return f"{t.hour}h{t.minute:02d}" if t.minute else f"{t.hour}h"
