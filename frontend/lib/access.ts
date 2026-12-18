// Rubriques de l'application et droits d'accès par rôle.

export const MODULES = [
  "Tableau de bord",
  "Ventes",
  "Achats",
  "Stock",
  "Inventaire",
  "Produits",
  "Scan QR",
  "Clients",
  "Fournisseurs",
  "Dépenses",
  "Comptabilité",
  "Rapports",
  "BizPilot IA",
  "Tâches",
  "Gestion des tâches",
  "Notifications",
] as const;

export type ModuleName = (typeof MODULES)[number];

export const ROLES = ["Propriétaire", "Gestionnaire Stock", "Commercial", "Comptable"] as const;
export type RoleName = (typeof ROLES)[number];

/** Actions détaillées : "Ventes" = voir, "Ventes:ajouter" / ":modifier" / ":supprimer". */
export const ACTIONS = ["ajouter", "modifier", "supprimer"] as const;
export type ActionName = (typeof ACTIONS)[number];
/** Rubriques qui n'ont que la lecture (pas de données à modifier). */
export const VIEW_ONLY = new Set<string>(["Tableau de bord", "Rapports", "Notifications", "Tâches", "Gestion des tâches", "Scan QR"]);

const full = (...mods: string[]) => mods.flatMap((m) => (VIEW_ONLY.has(m) ? [m] : [m, ...ACTIONS.map((a) => `${m}:${a}`)]));

// Permissions proposées quand on choisit un rôle (modifiables ensuite case par case)
export const ROLE_PRESETS: Record<RoleName, string[]> = {
  "Propriétaire": full(...MODULES),
  "Commercial": [...full("Tableau de bord", "Clients", "Tâches", "Notifications", "Scan QR"), "Ventes", "Ventes:ajouter", "Ventes:modifier", "Produits"],
  "Gestionnaire Stock": full("Tableau de bord", "Stock", "Inventaire", "Achats", "Produits", "Fournisseurs", "Scan QR", "Tâches", "Notifications"),
  "Comptable": [...full("Tableau de bord", "Comptabilité", "Dépenses", "Rapports", "Tâches", "Notifications"), "Ventes", "Achats"],
};

/** Le propriétaire peut tout ; un collaborateur selon ses cases. */
export function can(access: Access, module: string, action?: ActionName): boolean {
  if (access.proprietaire) return true;
  return access.permissions.includes(action ? `${module}:${action}` : module);
}

export interface Access {
  loaded: boolean;
  adminPlateforme: boolean;
  proprietaire: boolean;
  role: string;
  poste: string;
  permissions: string[];
}

export const NO_ACCESS: Access = {
  loaded: false,
  adminPlateforme: false,
  proprietaire: false,
  role: "",
  poste: "",
  permissions: [],
};

/** Rubriques de la barre latérale visibles pour cet utilisateur. */
export function canSeeNav(access: Access, label: string): boolean {
  if (label === "Administration") return access.adminPlateforme;
  if (label === "Paramètres") return true;
  if (access.proprietaire) return true;
  if (label === "Scan QR") return ["Scan QR", "Produits:modifier", "Stock:modifier"].some((p) => access.permissions.includes(p));
  if (label === "Tâches") return access.permissions.includes("Tâches") || access.permissions.includes("Gestion des tâches");
  return access.permissions.includes(label);
}

export function canManageTasks(access: Access): boolean {
  return access.proprietaire || access.permissions.includes("Gestion des tâches");
}

export function roleLabel(access: Access): string {
  if (access.proprietaire) return "Propriétaire";
  if (access.role) return access.poste ? `${access.role} · ${access.poste}` : access.role;
  if (access.adminPlateforme) return "Administrateur plateforme";
  return "Employé";
}
