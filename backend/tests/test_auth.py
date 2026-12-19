from uuid import uuid4

import pytest


def test_inscription_reussie(client):
    email = f"test_{uuid4().hex[:10]}@bizpilot.local"

    response = client.post(
        "/auth/register",
        json={
            "email": email,
            "password": "BizPilotTest2026!",
        },
    )

    assert response.status_code == 201
    assert response.json()["access_token"]
    assert response.json()["token_type"] == "bearer"


def test_inscription_email_deja_utilise(client):
    email = f"test_{uuid4().hex[:10]}@bizpilot.local"
    payload = {
        "email": email,
        "password": "BizPilotTest2026!",
    }

    premiere_reponse = client.post("/auth/register", json=payload)
    seconde_reponse = client.post("/auth/register", json=payload)

    assert premiere_reponse.status_code == 201
    assert seconde_reponse.status_code == 409


def test_inscription_mot_de_passe_trop_court(client):
    response = client.post(
        "/auth/register",
        json={
            "email": f"test_{uuid4().hex[:10]}@bizpilot.local",
            "password": "court",
        },
    )

    assert response.status_code == 422


def test_connexion_mauvais_mot_de_passe(client):
    email = f"test_{uuid4().hex[:10]}@bizpilot.local"

    client.post(
        "/auth/register",
        json={
            "email": email,
            "password": "BizPilotTest2026!",
        },
    )

    response = client.post(
        "/auth/login",
        json={
            "email": email,
            "password": "MauvaisMotDePasse!",
        },
    )

    assert response.status_code == 401


def test_profil_sans_authentification(client):
    response = client.get("/auth/me")

    assert response.status_code == 401


def test_connexion_reussie(client):
    email = f"test_{uuid4().hex[:10]}@bizpilot.local"
    password = "BizPilotTest2026!"

    client.post(
        "/auth/register",
        json={"email": email, "password": password},
    )

    response = client.post(
        "/auth/login",
        json={"email": email, "password": password},
    )

    assert response.status_code == 200
    assert response.json()["access_token"]
    assert response.json()["token_type"] == "bearer"


def test_profil_avec_token_valide(client):
    email = f"test_{uuid4().hex[:10]}@bizpilot.local"
    password = "BizPilotTest2026!"

    inscription = client.post(
        "/auth/register",
        json={"email": email, "password": password},
    )

    token = inscription.json()["access_token"]

    response = client.get(
        "/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.json()["email"] == email
    assert response.json()["id"]
