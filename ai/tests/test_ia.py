import random
from datetime import date, timedelta

from app.pricing import analyser_prix
from app.retention import analyser_retention
from app.util import haversine_m, parse_date

TODAY = date(2026, 12, 19)
MOIS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep", "Oct", "Nov", "Déc"]


def fr(d: date) -> str:
    return f"{d.day:02d} {MOIS[d.month - 1]} {d.year}, 10:00"


def test_parse_date_formats():
    assert parse_date("11 Déc 2026, 17:45") == date(2026, 12, 11)
    assert parse_date("2026-03-05") == date(2026, 3, 5)
    assert parse_date("05/03/2026") == date(2026, 3, 5)
    assert parse_date("n'importe quoi", "2026-01-02T10:00:00+00:00") == date(2026, 1, 2)


def test_haversine_douala():
    # ~1,1 km entre deux points de Douala
    assert 1000 < haversine_m(4.0511, 9.7679, 4.0611, 9.7679) < 1200


ENT = {"id": "e1", "latitude": 4.0511, "longitude": 9.7679, "rayon_concurrence_m": 2000, "marge_minimale": 15}


def _releve(sku, prix, dlat, jours=5):
    return {"sku": sku, "produit": sku, "prix": prix, "latitude": 4.0511 + dlat, "longitude": 9.7679,
            "date_releve": (TODAY - timedelta(days=jours)).isoformat(), "concurrent": f"C{dlat}"}


def test_prix_aligne_et_plancher():
    produits = [
        {"id": "p1", "sku": "RIZ", "name": "Riz 5kg", "purchase_price": 2500, "sale_price": 3500},
        {"id": "p2", "sku": "HUILE", "name": "Huile 1L", "purchase_price": 1500, "sale_price": 1400},
        {"id": "p3", "sku": "SAVON", "name": "Savon", "purchase_price": 200, "sale_price": 300},
    ]
    ventes = [{"client": "A", "date": fr(TODAY - timedelta(days=10)), "amount": 100000, "status": "Payée",
               "lignes": [{"id": "p1", "qty": 30}]}]
    depenses = [{"date": fr(TODAY - timedelta(days=20)), "amount": 10000}]  # 10 % du CA
    releves = [_releve("RIZ", 3800, 0.001), _releve("RIZ", 3900, 0.003), _releve("RIZ", 3700, 0.005),
               _releve("RIZ", 2000, 0.5)]  # à ~55 km : hors rayon, ignoré
    r = analyser_prix(produits, ventes, depenses, releves, [], ENT, TODAY)
    lignes = {l["id"]: l for l in r["produits"]}
    riz = lignes["p1"]
    assert riz["marche"]["nb_releves"] == 3
    assert riz["marche"]["min"] == 3700
    assert riz["position"] == "Aligné marché"  # se vend bien
    assert riz["prix_conseille"] >= riz["prix_plancher"]
    # Huile vendue sous son coût : jamais conseillée sous le plancher
    assert lignes["p2"]["prix_conseille"] >= lignes["p2"]["prix_plancher"] > 1400
    assert any(s["titre"] == "Arrêtez de vendre à perte" for s in r["strategies"])
    assert abs(r["frais"]["ratio"] - 0.1) < 1e-6


def test_prix_differenciation_si_couts_trop_hauts():
    produits = [{"id": "p1", "sku": "X", "name": "X", "purchase_price": 1000, "sale_price": 1100}]
    releves = [_releve("X", 900, 0.001), _releve("X", 950, 0.002)]
    r = analyser_prix(produits, [], [], releves, [], ENT, TODAY)
    assert r["produits"][0]["position"] == "Différenciation"


def _historique(n_clients=40, seed=1):
    rnd = random.Random(seed)
    ventes = []
    for i in range(n_clients):
        fidele = i % 2 == 0
        rythme = rnd.randint(7, 20)
        d = TODAY - timedelta(days=360)
        fin = TODAY if fidele else TODAY - timedelta(days=rnd.randint(100, 200))
        while d <= fin:
            ventes.append({"client": f"Client {i}", "date": fr(d), "amount": rnd.randint(2000, 9000), "status": "Payée"})
            d += timedelta(days=rythme + rnd.randint(-3, 3))
    ventes.append({"client": "Client comptoir", "date": fr(TODAY), "amount": 500, "status": "Payée"})
    return ventes


def test_retention_reseau_de_neurones():
    r = analyser_retention(_historique(), [], TODAY)
    assert r["methode"].startswith("réseau de neurones")
    assert r["nb_clients"] == 40  # « Client comptoir » exclu
    par_nom = {c["client"]: c for c in r["clients"]}
    risque_fideles = sum(par_nom[f"Client {i}"]["risque"] for i in range(0, 40, 2)) / 20
    risque_partis = sum(par_nom[f"Client {i}"]["risque"] for i in range(1, 40, 2)) / 20
    assert risque_partis > risque_fideles + 0.3
    assert r["precision_auc"] is not None and r["precision_auc"] > 0.8


def test_retention_repli_rfm_peu_de_clients():
    r = analyser_retention(_historique(6), [], TODAY)
    assert r["methode"].startswith("score RFM")
    assert r["nb_clients"] == 6
