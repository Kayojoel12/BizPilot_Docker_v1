"""Fidélisation : risque de perte de chaque client par réseau de neurones.

Apprentissage sur l'historique de l'entreprise elle-même :
- on se place à une date passée (aujourd'hui − horizon) ;
- pour chaque client, on calcule ses habitudes jusqu'à cette date (récence, fréquence,
  panier, régularité, dettes…) ;
- étiquette = ce client est-il revenu acheter pendant l'horizon qui a suivi ?
Le réseau (perceptron multicouche 32-16-8) apprend ce lien, puis on l'applique aux
habitudes d'aujourd'hui pour prédire qui risque de partir.
Trop peu de clients ou d'historique : score RFM classique, et la méthode est indiquée.
"""
from __future__ import annotations

import math
from collections import defaultdict
from datetime import date, timedelta
from statistics import median

import numpy as np

from .util import norm_key, num, parse_date

CLIENT_COMPTOIR = {"client comptoir", ""}
MIN_CLIENTS_ENTRAINEMENT = 20
MIN_PAR_CLASSE = 4


def _achats_par_client(ventes: list[dict]) -> dict[str, dict]:
    clients: dict[str, dict] = {}
    for v in ventes:
        if v.get("status") == "Annulée":
            continue
        nom = (v.get("client") or "").strip()
        key = norm_key(nom)
        if key in CLIENT_COMPTOIR:
            continue
        d = parse_date(v.get("date"), v.get("created_at"))
        if not d:
            continue
        c = clients.setdefault(key, {"nom": nom, "email": v.get("client_email") or "", "achats": []})
        c["achats"].append((d, num(v.get("amount")), v.get("status") == "En attente"))
    for c in clients.values():
        c["achats"].sort()
    return clients


FEATURES = ["recence_j", "frequence", "montant_total", "panier_moyen", "ecart_moyen_j",
            "retard_relatif", "anciennete_j", "part_impayee", "achats_90j"]


def _features(achats: list[tuple], ref: date, dette: float = 0.0) -> list[float] | None:
    passes = [a for a in achats if a[0] <= ref]
    if not passes:
        return None
    dates = [a[0] for a in passes]
    montants = [a[1] for a in passes]
    recence = (ref - dates[-1]).days
    ecarts = [(b - a).days for a, b in zip(dates, dates[1:])]
    ecart = (sum(ecarts) / len(ecarts)) if ecarts else 60.0
    total = sum(montants)
    impaye = sum(a[1] for a in passes if a[2]) + dette
    return [
        recence,
        len(passes),
        total,
        total / len(passes),
        ecart,
        recence / max(ecart, 1.0),
        (ref - dates[0]).days,
        min(impaye / total, 2.0) if total > 0 else 0.0,
        sum(1 for d in dates if d >= ref - timedelta(days=90)),
    ]


def _transform(X: np.ndarray) -> np.ndarray:
    X = X.copy()
    for j in (0, 1, 2, 3, 4, 6, 8):  # montants et durées : échelle logarithmique
        X[:, j] = np.log1p(np.maximum(X[:, j], 0))
    return X


def _score_rfm(f: list[float]) -> float:
    """Repli sans apprentissage : risque selon le retard par rapport à son rythme habituel."""
    retard = f[5]
    base = 1 / (1 + math.exp(-2.2 * (retard - 1.6)))
    if f[1] <= 1:
        base = max(base, 0.5 if f[0] > 45 else 0.3)
    return min(0.99, base + 0.15 * min(f[7], 1.0))


def segment(f: list[float], risque: float) -> str:
    recence, freq, total = f[0], f[1], f[2]
    if freq <= 1 and recence <= 45:
        return "Nouveau"
    if risque >= 0.75 and recence > 120:
        return "Perdu"
    if risque >= 0.5:
        return "À risque"
    if freq >= 4 and risque < 0.3:
        return "Champion"
    return "Fidèle"


ACTIONS = {
    "Champion": "Remerciez-le : avant-première sur les nouveautés, petit cadeau ou remise fidélité sur son 5e achat. Demandez-lui de recommander la boutique.",
    "Fidèle": "Carte de fidélité (ex. 10e achat −10 %) et message WhatsApp quand ses produits habituels arrivent en stock.",
    "Nouveau": "Appel ou message dans la semaine : satisfait ? Offrez un bon pour le 2e achat dans les 30 jours.",
    "À risque": "Il achète moins souvent que d'habitude : contactez-le maintenant avec une offre personnelle sur ce qu'il achetait.",
    "Perdu": "Message de reconquête (« vous nous manquez ») avec une remise limitée dans le temps ; demandez pourquoi il ne vient plus.",
}


def analyser_retention(ventes: list[dict], clients_rows: list[dict], today: date | None = None) -> dict:
    today = today or date.today()
    clients = _achats_par_client(ventes)
    dettes = {norm_key(c.get("name") or ""): num(c.get("balance_debt")) for c in clients_rows}

    toutes_dates = sorted(a[0] for c in clients.values() for a in c["achats"])
    ecarts_globaux = [e for c in clients.values() for e in
                      [(b[0] - a[0]).days for a, b in zip(c["achats"], c["achats"][1:])] if e > 0]
    horizon = int(min(120, max(30, 2 * median(ecarts_globaux)))) if ecarts_globaux else 60
    cutoff = today - timedelta(days=horizon)

    # Jeu d'entraînement : habitudes à la date « cutoff », étiquette = parti pendant l'horizon
    X_train, y_train = [], []
    for c in clients.values():
        f = _features(c["achats"], cutoff)
        if f is None:
            continue
        revenu = any(cutoff < a[0] <= today for a in c["achats"])
        X_train.append(f)
        y_train.append(0 if revenu else 1)

    methode, precision = "score RFM (pas assez d'historique pour entraîner le réseau)", None
    modele = None
    n_pos, n_neg = sum(y_train), len(y_train) - sum(y_train)
    if len(X_train) >= MIN_CLIENTS_ENTRAINEMENT and n_pos >= MIN_PAR_CLASSE and n_neg >= MIN_PAR_CLASSE:
        from sklearn.model_selection import cross_val_score
        from sklearn.neural_network import MLPClassifier
        from sklearn.pipeline import make_pipeline
        from sklearn.preprocessing import StandardScaler

        X = _transform(np.array(X_train, dtype=float))
        y = np.array(y_train)
        modele = make_pipeline(StandardScaler(), MLPClassifier(
            hidden_layer_sizes=(32, 16, 8), activation="relu", alpha=1e-3,
            max_iter=2000, early_stopping=len(X) >= 60, random_state=42))
        cv = min(5, n_pos, n_neg)
        if cv >= 2:
            precision = float(np.mean(cross_val_score(modele, X, y, cv=cv, scoring="roc_auc")))
        modele.fit(X, y)
        methode = "réseau de neurones (perceptron multicouche 32-16-8)"

    resultats = []
    for key, c in clients.items():
        f = _features(c["achats"], today, dettes.get(key, 0.0))
        if f is None:
            continue
        if modele is not None:
            risque = float(modele.predict_proba(_transform(np.array([f], dtype=float)))[0][1])
        else:
            risque = _score_rfm(f)
        seg = segment(f, risque)
        resultats.append({
            "client": c["nom"], "email": c["email"],
            "risque": round(risque, 3), "segment": seg,
            "dernier_achat_jours": int(f[0]), "nb_achats": int(f[1]),
            "total_achats": round(f[2], 2), "panier_moyen": round(f[3], 2),
            "rythme_habituel_jours": round(f[4]), "part_impayee": round(f[7], 2),
            "action": ACTIONS[seg],
        })
    resultats.sort(key=lambda r: (-r["risque"], -r["total_achats"]))

    par_segment: dict[str, int] = defaultdict(int)
    for r in resultats:
        par_segment[r["segment"]] += 1
    ca_a_risque = sum(r["total_achats"] for r in resultats if r["segment"] in ("À risque", "Perdu"))

    return {
        "methode": methode,
        "precision_auc": round(precision, 3) if precision is not None else None,
        "horizon_jours": horizon,
        "nb_clients": len(resultats),
        "historique_depuis": toutes_dates[0].isoformat() if toutes_dates else None,
        "segments": dict(par_segment),
        "ca_clients_a_risque": round(ca_a_risque, 2),
        "clients": resultats,
        "strategies": strategies_retention(resultats, par_segment, ventes),
    }


def strategies_retention(res: list[dict], seg: dict[str, int], ventes: list[dict]) -> list[dict]:
    s: list[dict] = []
    comptoir = sum(1 for v in ventes if norm_key(v.get("client") or "") in CLIENT_COMPTOIR)
    if ventes and comptoir / len(ventes) > 0.5:
        s.append({"titre": "Identifiez vos clients", "priorite": "haute",
                  "texte": f"{comptoir / len(ventes) * 100:.0f} % des ventes sont « Client comptoir » : l'IA ne peut pas les suivre. "
                           "Demandez nom et numéro WhatsApp à la caisse en échange de points fidélité."})
    if seg.get("À risque"):
        s.append({"titre": f"Relancez {seg['À risque']} client(s) à risque cette semaine", "priorite": "haute",
                  "texte": "Commencez par ceux qui achètent le plus (en haut de la liste) : un appel personnel vaut mieux qu'une promotion générale."})
    if seg.get("Perdu"):
        s.append({"titre": "Campagne de reconquête", "priorite": "moyenne",
                  "texte": f"{seg['Perdu']} client(s) ne viennent plus. Un message unique avec une offre limitée (7 jours) récupère souvent 10 à 20 % d'entre eux."})
    if seg.get("Nouveau"):
        s.append({"titre": "Transformez les nouveaux en habitués", "priorite": "moyenne",
                  "texte": "Le 2e achat est décisif : bon de réduction valable 30 jours remis au premier passage."})
    dettes = [r for r in res if r["part_impayee"] > 0.3]
    if dettes:
        s.append({"titre": "Encadrez le crédit client", "priorite": "moyenne",
                  "texte": f"{len(dettes)} client(s) ont plus de 30 % d'impayés. Fixez un plafond de crédit et un échéancier avant de leur revendre à crédit."})
    s.append({"titre": "Programme de fidélité simple", "priorite": "basse",
              "texte": "Carte à tampons ou points sur WhatsApp : 1 point par tranche d'achat, une remise au palier. Facile à expliquer, facile à suivre."})
    return s
