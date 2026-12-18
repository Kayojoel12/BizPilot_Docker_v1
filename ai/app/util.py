"""Outils communs : dates au format BizPilot, distances GPS, nombres."""
from __future__ import annotations

import math
import re
import unicodedata
from datetime import date, datetime

MOIS = ["jan", "fev", "mar", "avr", "mai", "juin", "juil", "aout", "sep", "oct", "nov", "dec"]
MOIS_LONGS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout",
              "septembre", "octobre", "novembre", "decembre"]


def _norm(s: str) -> str:
    s = unicodedata.normalize("NFD", s)
    return "".join(c for c in s if unicodedata.category(c) != "Mn").lower().replace(".", "").strip()


def parse_date(value, fallback=None) -> date | None:
    """Lit « 12 Déc 2026, 14:35 », « 2026-12-12 », « 12/12/2026 » ; sinon `fallback` (ex. created_at)."""
    for v in (value, fallback):
        d = _parse_one(v)
        if d:
            return d
    return None


def _parse_one(value) -> date | None:
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    s = str(value).strip()
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", s)
    if m:
        try:
            return date(int(m[1]), int(m[2]), int(m[3]))
        except ValueError:
            return None
    m = re.match(r"^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})", s)
    if m:
        y = int(m[3]) + (2000 if int(m[3]) < 100 else 0)
        try:
            return date(y, int(m[2]), int(m[1]))
        except ValueError:
            return None
    m = re.match(r"^(\d{1,2})\s+([^\s\d,]+)\s+(\d{4})", s)
    if m:
        mo = _norm(m[2])
        idx = MOIS.index(mo) if mo in MOIS else next(
            (i for i, l in enumerate(MOIS_LONGS) if l.startswith(mo) or mo.startswith(l[:3])), -1)
        if idx >= 0:
            try:
                return date(int(m[3]), idx + 1, int(m[1]))
            except ValueError:
                return None
    return None


def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Distance en mètres entre deux points GPS."""
    r = 6_371_000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def num(v, default: float = 0.0) -> float:
    try:
        f = float(v)
        return f if math.isfinite(f) else default
    except (TypeError, ValueError):
        return default


def norm_key(s: str) -> str:
    return re.sub(r"\s+", " ", _norm(s or ""))
