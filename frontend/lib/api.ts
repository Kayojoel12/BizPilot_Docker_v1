const API_BASE = "http://localhost:8000";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("bizpilot_token");
}

export function setToken(token: string) {
  localStorage.setItem("bizpilot_token", token);
}

export function clearToken() {
  localStorage.removeItem("bizpilot_token");
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> || {}),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401) {
    clearToken();
    throw new Error("Session expirée, reconnectez-vous.");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Erreur inconnue" }));
    throw new Error(err.detail || `Erreur ${res.status}`);
  }

  if (res.status === 204) return {} as T;
  return res.json();
}

function unwrapList<T>(data: any): T[] {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.value)) return data.value;
  return [];
}

// Types
export interface Entreprise {
  id: string;
  nom: string;
  secteur: string;
  adresse: string;
  telephone: string;
  devise: string;
  pays: string | null;
  fuseau_horaire: string | null;
}

export interface Produit {
  id: string;
  entreprise_id: string;
  reference: string;
  nom: string;
  prix_unitaire: number;
  quantite_stock: number;
  seuil_alerte: number;
}

export interface Client {
  id: string;
  entreprise_id: string;
  nom: string;
  telephone: string;
  email: string;
}

export interface Fournisseur {
  id: string;
  entreprise_id: string;
  nom: string;
  telephone: string;
  email: string;
}

export interface LigneAchat {
  id: string;
  produit_id: string;
  quantite: string;
  cout_unitaire: string;
}

export interface Achat {
  id: string;
  entreprise_id: string;
  fournisseur_id: string;
  cree_par_membre_id: string;
  date_achat: string;
  montant_total: string;
  statut: string;
  lignes: LigneAchat[];
}

export interface LigneVente {
  id: string;
  produit_id: string;
  quantite: string;
  prix_unitaire: string;
}

export interface Vente {
  id: string;
  entreprise_id: string;
  client_id: string;
  date_vente: string;
  montant_total: string;
  statut: string;
  lignes: LigneVente[];
}

export interface Depense {
  id: string;
  entreprise_id: string;
  libelle: string;
  montant: number;
  categorie: string;
  date: string;
}

export interface Tache {
  id: string;
  entreprise_id: string;
  titre: string;
  description: string;
  priorite: string;
  statut: string;
}

export interface Role {
  id: string;
  entreprise_id: string;
  nom: string;
  description?: string;
  est_systeme: boolean;
  permissions: string[];
}

export interface User {
  id: string;
  email: string;
  nom?: string;
  prenom?: string;
}

// API
export const api = {
  auth: {
    login: (email: string, password: string) =>
      apiFetch<{ access_token: string; token_type?: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),
    me: () => apiFetch<User>("/auth/me"),
  },

  entreprises: {
    list: async (): Promise<Entreprise[]> => {
      const data = await apiFetch<any>("/entreprises/");
      return unwrapList<Entreprise>(data);
    },
  },

  produits: {
    list: async (entrepriseId: string): Promise<Produit[]> => {
      const data = await apiFetch<any>(`/entreprises/${entrepriseId}/produits/`);
      return unwrapList<Produit>(data);
    },
    create: (entrepriseId: string, data: Partial<Produit>) =>
      apiFetch<Produit>(`/entreprises/${entrepriseId}/produits/`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (entrepriseId: string, produitId: string, data: Partial<Produit>) =>
      apiFetch<Produit>(`/entreprises/${entrepriseId}/produits/${produitId}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    delete: (entrepriseId: string, produitId: string) =>
      apiFetch<void>(`/entreprises/${entrepriseId}/produits/${produitId}`, {
        method: "DELETE",
      }),
  },

  clients: {
    list: async (entrepriseId: string): Promise<Client[]> => {
      const data = await apiFetch<any>(`/entreprises/${entrepriseId}/clients/`);
      return unwrapList<Client>(data);
    },
    create: (entrepriseId: string, data: Partial<Client>) =>
      apiFetch<Client>(`/entreprises/${entrepriseId}/clients/`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (entrepriseId: string, clientId: string, data: Partial<Client>) =>
      apiFetch<Client>(`/entreprises/${entrepriseId}/clients/${clientId}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    delete: (entrepriseId: string, clientId: string) =>
      apiFetch<void>(`/entreprises/${entrepriseId}/clients/${clientId}`, {
        method: "DELETE",
      }),
  },

  fournisseurs: {
    list: async (entrepriseId: string): Promise<Fournisseur[]> => {
      const data = await apiFetch<any>(`/entreprises/${entrepriseId}/fournisseurs/`);
      return unwrapList<Fournisseur>(data);
    },
    create: (entrepriseId: string, data: Partial<Fournisseur>) =>
      apiFetch<Fournisseur>(`/entreprises/${entrepriseId}/fournisseurs/`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (entrepriseId: string, fournisseurId: string, data: Partial<Fournisseur>) =>
      apiFetch<Fournisseur>(`/entreprises/${entrepriseId}/fournisseurs/${fournisseurId}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    delete: (entrepriseId: string, fournisseurId: string) =>
      apiFetch<void>(`/entreprises/${entrepriseId}/fournisseurs/${fournisseurId}`, {
        method: "DELETE",
      }),
  },

  ventes: {
    list: async (entrepriseId: string): Promise<Vente[]> => {
      const data = await apiFetch<any>(`/entreprises/${entrepriseId}/ventes/`);
      return unwrapList<Vente>(data);
    },
    get: (entrepriseId: string, venteId: string) =>
      apiFetch<Vente>(`/entreprises/${entrepriseId}/ventes/${venteId}`),
    create: (entrepriseId: string, data: any) =>
      apiFetch<Vente>(`/entreprises/${entrepriseId}/ventes/`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    valider: (entrepriseId: string, venteId: string) =>
      apiFetch<Vente>(`/entreprises/${entrepriseId}/ventes/${venteId}/valider`, {
        method: "POST",
      }),
    annuler: (entrepriseId: string, venteId: string) =>
      apiFetch<Vente>(`/entreprises/${entrepriseId}/ventes/${venteId}/annuler`, {
        method: "POST",
      }),
  },

  achats: {
    list: async (entrepriseId: string): Promise<Achat[]> => {
      const data = await apiFetch<any>(`/entreprises/${entrepriseId}/achats/`);
      return unwrapList<Achat>(data);
    },
    get: (entrepriseId: string, achatId: string) =>
      apiFetch<Achat>(`/entreprises/${entrepriseId}/achats/${achatId}`),
    create: (entrepriseId: string, data: any) =>
      apiFetch<Achat>(`/entreprises/${entrepriseId}/achats/`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    valider: (entrepriseId: string, achatId: string) =>
      apiFetch<Achat>(`/entreprises/${entrepriseId}/achats/${achatId}/valider`, {
        method: "POST",
      }),
    annuler: (entrepriseId: string, achatId: string) =>
      apiFetch<Achat>(`/entreprises/${entrepriseId}/achats/${achatId}/annuler`, {
        method: "POST",
      }),
  },

  depenses: {
    list: async (entrepriseId: string): Promise<Depense[]> => {
      const data = await apiFetch<any>(`/entreprises/${entrepriseId}/depenses/`);
      return unwrapList<Depense>(data);
    },
    get: (entrepriseId: string, depenseId: string) =>
      apiFetch<Depense>(`/entreprises/${entrepriseId}/depenses/${depenseId}`),
    create: (entrepriseId: string, data: Partial<Depense>) =>
      apiFetch<Depense>(`/entreprises/${entrepriseId}/depenses/`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (entrepriseId: string, depenseId: string, data: Partial<Depense>) =>
      apiFetch<Depense>(`/entreprises/${entrepriseId}/depenses/${depenseId}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    delete: (entrepriseId: string, depenseId: string) =>
      apiFetch<void>(`/entreprises/${entrepriseId}/depenses/${depenseId}`, {
        method: "DELETE",
      }),
  },

  taches: {
    list: async (entrepriseId: string): Promise<Tache[]> => {
      const data = await apiFetch<any>(`/entreprises/${entrepriseId}/taches/`);
      return unwrapList<Tache>(data);
    },
    get: (entrepriseId: string, tacheId: string) =>
      apiFetch<Tache>(`/entreprises/${entrepriseId}/taches/${tacheId}`),
    create: (entrepriseId: string, data: Partial<Tache>) =>
      apiFetch<Tache>(`/entreprises/${entrepriseId}/taches/`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    update: (entrepriseId: string, tacheId: string, data: Partial<Tache>) =>
      apiFetch<Tache>(`/entreprises/${entrepriseId}/taches/${tacheId}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    delete: (entrepriseId: string, tacheId: string) =>
      apiFetch<void>(`/entreprises/${entrepriseId}/taches/${tacheId}`, {
        method: "DELETE",
      }),
    commentaires: {
      list: (entrepriseId: string, tacheId: string) =>
        apiFetch<any[]>(`/entreprises/${entrepriseId}/taches/${tacheId}/commentaires/`),
      add: (entrepriseId: string, tacheId: string, data: any) =>
        apiFetch<any>(`/entreprises/${entrepriseId}/taches/${tacheId}/commentaires/`, {
          method: "POST",
          body: JSON.stringify(data),
        }),
    },
  },

  roles: {
    list: async (entrepriseId: string): Promise<Role[]> => {
      const data = await apiFetch<any>(`/entreprises/${entrepriseId}/roles/`);
      return unwrapList<Role>(data);
    },
    create: (entrepriseId: string, data: Partial<Role>) =>
      apiFetch<Role>(`/entreprises/${entrepriseId}/roles/`, {
        method: "POST",
        body: JSON.stringify(data),
      }),
    updatePermissions: (entrepriseId: string, roleId: string, data: { permissions: string[] }) =>
      apiFetch<Role>(`/entreprises/${entrepriseId}/roles/${roleId}/permissions`, {
        method: "PATCH",
        body: JSON.stringify(data),
      }),
    delete: (entrepriseId: string, roleId: string) =>
      apiFetch<void>(`/entreprises/${entrepriseId}/roles/${roleId}`, {
        method: "DELETE",
      }),
  },

  notifications: {
    list: async (): Promise<any[]> => {
      const data = await apiFetch<any>("/notifications/");
      return unwrapList<any>(data);
    },
    unreadCount: () => apiFetch<{ count: number }>("/notifications/non-lues/count"),
    markRead: (notificationId: string) =>
      apiFetch<any>(`/notifications/${notificationId}/lire`, { method: "PATCH" }),
  },

  admin: {
    audit: async (limit = 200, offset = 0) => {
      const data = await apiFetch<any>(`/plateforme/admin/audit?limit=${limit}&offset=${offset}`);
      return unwrapList<any>(data);
    },
  },
};