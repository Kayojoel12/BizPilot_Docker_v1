// Comptes des collaborateurs : le propriétaire crée le compte d'un collaborateur avec un
// mot de passe, ou le change. Le collaborateur pourra le garder ou le changer à sa connexion.
// La clé « service role » n'existe que dans cette fonction, côté serveur Supabase.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Méthode non autorisée." });

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization") ?? "";

  // 1. Qui appelle ? (avec son propre jeton : la RLS s'applique)
  const caller = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const { data: me } = await caller.auth.getUser();
  if (!me.user) return reply(401, { error: "Session expirée : reconnectez-vous." });
  const { data: acces } = await caller.rpc("mon_acces");
  if (!acces?.proprietaire) return reply(403, { error: "Seul le propriétaire peut gérer les mots de passe de l'équipe." });
  const { data: profil } = await caller.from("utilisateurs").select("entreprise_id").eq("id", me.user.id).single();
  const eid = profil?.entreprise_id as string | undefined;
  if (!eid) return reply(403, { error: "Aucune entreprise liée à ce compte." });

  let body: { email?: string; password?: string };
  try { body = await req.json(); } catch { return reply(400, { error: "Requête invalide." }); }
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!email || password.length < 8) return reply(400, { error: "Email et mot de passe d'au moins 8 caractères requis." });
  if (email === (me.user.email ?? "").toLowerCase()) return reply(400, { error: "Changez votre propre mot de passe dans Paramètres › Sécurité." });

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  // 2. Le collaborateur doit avoir été ajouté par ce propriétaire (Équipe & Rôles), avec un espace autorisé
  const { data: emp } = await admin.from("employes").select("id,name,role,invite,active")
    .eq("entreprise_id", eid).ilike("email", email).maybeSingle();
  if (!emp) return reply(404, { error: "Ajoutez d'abord ce collaborateur dans Équipe & Rôles (attendez 2 secondes après l'ajout)." });
  if (emp.role === "Propriétaire" || String(emp.id).startsWith("proprietaire-")) return reply(403, { error: "Le compte du propriétaire ne peut pas être modifié ici." });
  if (!emp.invite || !emp.active) return reply(400, { error: "Autorisez l'espace et réactivez ce collaborateur avant de créer son compte." });

  // 3. Le compte existe-t-il déjà ?
  const { data: existant } = await admin.from("utilisateurs").select("id,entreprise_id").ilike("email", email).maybeSingle();
  const meta = { full_name: emp.name, doit_changer_mdp: true };

  if (!existant) {
    const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: meta });
    if (error) return reply(400, { error: `Création impossible : ${error.message}` });
    return reply(200, { ok: true, action: "cree", message: `Compte de ${emp.name} créé. Il peut se connecter avec ${email}.` });
  }
  // entreprise_id vide = inscription jamais confirmée : la confirmation ci-dessous le rattache à cette entreprise
  if (existant.entreprise_id && existant.entreprise_id !== eid) {
    return reply(409, { error: "Cet email a déjà un compte BizPilot dans une autre entreprise." });
  }
  const { data: u } = await admin.auth.admin.getUserById(existant.id);
  const { error } = await admin.auth.admin.updateUserById(existant.id, {
    password, email_confirm: true, user_metadata: { ...(u.user?.user_metadata ?? {}), ...meta },
  });
  if (error) return reply(400, { error: `Modification impossible : ${error.message}` });
  return reply(200, { ok: true, action: "modifie", message: `Mot de passe de ${emp.name} changé.` });
});
