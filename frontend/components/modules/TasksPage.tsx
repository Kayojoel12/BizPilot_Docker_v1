"use client";

import React, { useMemo, useState } from "react";
import { CalendarClock, CheckCircle2, Circle, ClipboardCheck, Lock, MessageSquare, Plus, PlayCircle, Trash2, Users } from "lucide-react";
import { formatFrDate, parseFrDate, toIsoDate } from "@/lib/dates";

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  poste: string;
  assigneeEmail: string;
  assigneeName: string;
  priority: "Basse" | "Normale" | "Haute" | "Urgente";
  status: "À faire" | "En cours" | "Terminée";
  dueDate: string;
  createdBy: string;
  comment: string;
}

interface Member { id: string; name: string; email: string; poste?: string; role: string; active: boolean; invite?: boolean }

interface Props {
  tasks: TaskItem[];
  setTasks: (v: TaskItem[]) => void;
  employees: Member[];
  canManage: boolean;
  myEmail: string;
  myName: string;
  toast: (m: string) => void;
}

const PRIORITES: Record<TaskItem["priority"], string> = {
  Basse: "bg-slate-100 text-slate-600",
  Normale: "bg-blue-50 text-blue-700",
  Haute: "bg-amber-50 text-amber-700",
  Urgente: "bg-rose-50 text-rose-700",
};
const STATUTS: TaskItem["status"][] = ["À faire", "En cours", "Terminée"];
const ICONES = { "À faire": Circle, "En cours": PlayCircle, "Terminée": CheckCircle2 };

function echeance(t: TaskItem) {
  if (!t.dueDate) return { text: "Sans échéance", late: false };
  const d = parseFrDate(t.dueDate);
  if (!d) return { text: t.dueDate, late: false };
  const late = t.status !== "Terminée" && d.getTime() < new Date(new Date().toDateString()).getTime();
  return { text: formatFrDate(d), late };
}

export default function TasksPage({ tasks, setTasks, employees, canManage, myEmail, myName, toast }: Props) {
  const team = employees.filter((e) => e.active && e.invite);
  const postes = useMemo(() => [...new Set(team.map((e) => e.poste || "Sans poste"))].sort(), [team]);
  const [form, setForm] = useState({ title: "", description: "", poste: "", assignee: "", priority: "Normale" as TaskItem["priority"], dueDate: toIsoDate(new Date(Date.now() + 86400000)) });
  const [statusFilter, setStatusFilter] = useState<"Toutes" | TaskItem["status"]>("Toutes");
  const [posteFilter, setPosteFilter] = useState("Tous");
  const [personFilter, setPersonFilter] = useState("Toutes");
  const [commentDraft, setCommentDraft] = useState<Record<string, string>>({});

  const me = myEmail.toLowerCase();
  const visible = canManage ? tasks : tasks.filter((t) => t.assigneeEmail.toLowerCase() === me);
  const filtered = visible.filter(
    (t) =>
      (statusFilter === "Toutes" || t.status === statusFilter) &&
      (posteFilter === "Tous" || (t.poste || "Sans poste") === posteFilter) &&
      (personFilter === "Toutes" || t.assigneeEmail === personFilter)
  );

  const candidats = team.filter((e) => !form.poste || (e.poste || "Sans poste") === form.poste);

  const create = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!form.title.trim()) return toast("Donnez un titre à la tâche.");
    const cibles = form.assignee === "__poste__" ? candidats : team.filter((e) => e.email === form.assignee);
    if (!cibles.length) return toast("Choisissez la personne (ou tout le poste) qui recevra la tâche.");
    const stamp = Date.now();
    const created: TaskItem[] = cibles.map((e, i) => ({
      id: `tache-${stamp}-${i}`,
      title: form.title.trim(),
      description: form.description.trim(),
      poste: e.poste || form.poste || "",
      assigneeEmail: e.email.toLowerCase(),
      assigneeName: e.name,
      priority: form.priority,
      status: "À faire",
      dueDate: form.dueDate,
      createdBy: myName || myEmail,
      comment: "",
    }));
    setTasks([...created, ...tasks]);
    setForm({ ...form, title: "", description: "" });
    toast(created.length > 1 ? `${created.length} tâches attribuées au poste ${form.poste}` : `Tâche attribuée à ${created[0].assigneeName}`);
  };

  const update = (id: string, patch: Partial<TaskItem>) => setTasks(tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  const stats = STATUTS.map((s) => ({ s, n: visible.filter((t) => t.status === s).length }));
  const retard = visible.filter((t) => echeance(t).late).length;

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">{canManage ? "Tâches & délégation par poste" : "Mes tâches"}</h2>
        <p className="text-sm text-slate-500">
          {canManage
            ? "Définissez les tâches de chaque poste et attribuez-les : chaque collaborateur ne voit que les siennes."
            : "Les tâches qui vous sont attribuées. Vous seul(e) et votre responsable les voyez."}
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map(({ s, n }) => {
          const Icon = ICONES[s];
          return (
            <button key={s} onClick={() => setStatusFilter(statusFilter === s ? "Toutes" : s)} className={`text-left bg-white rounded-2xl p-5 shadow-xs border ${statusFilter === s ? "border-blue-400" : "border-slate-100"}`}>
              <div className="flex items-center justify-between"><p className="text-xs font-semibold text-slate-500">{s}</p><Icon className="w-4 h-4 text-blue-600" /></div>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">{n}</p>
            </button>
          );
        })}
        <div className="bg-white rounded-2xl p-5 shadow-xs border border-slate-100">
          <div className="flex items-center justify-between"><p className="text-xs font-semibold text-slate-500">En retard</p><CalendarClock className="w-4 h-4 text-rose-600" /></div>
          <p className={`text-2xl font-extrabold mt-1 ${retard ? "text-rose-600" : "text-slate-900"}`}>{retard}</p>
        </div>
      </div>

      {canManage && (
        <form onSubmit={create} className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100 space-y-3 text-xs">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2"><Plus className="w-4 h-4 text-blue-600" />Nouvelle tâche</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Titre de la tâche *" className="px-3 py-2 rounded-lg border border-slate-200 lg:col-span-2" />
            <select value={form.poste} onChange={(e) => setForm({ ...form, poste: e.target.value, assignee: "" })} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="">Tous les postes</option>
              {postes.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <select value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
              <option value="">Attribuer à…</option>
              {form.poste && <option value="__poste__">Tout le poste « {form.poste} » ({candidats.length})</option>}
              {candidats.map((e) => <option key={e.id} value={e.email}>{e.name}{e.poste ? ` — ${e.poste}` : ""}</option>)}
            </select>
            <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as TaskItem["priority"] })} className="px-3 py-2 rounded-lg border border-slate-200 bg-white">
              {Object.keys(PRIORITES).map((p) => <option key={p}>{p}</option>)}
            </select>
            <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200" />
          </div>
          <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Consignes (facultatif)" rows={2} className="w-full px-3 py-2 rounded-lg border border-slate-200" />
          <div className="flex items-center justify-between gap-2">
            <p className="text-slate-400 flex items-center gap-1.5"><Lock className="w-3.5 h-3.5" />Seule la personne désignée (et les responsables des tâches) verra cette tâche.</p>
            <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 text-white font-bold">Attribuer</button>
          </div>
          {team.length === 0 && <p className="text-amber-600">Aucun collaborateur avec un espace : créez-les d&apos;abord dans Paramètres › Équipe &amp; Rôles.</p>}
        </form>
      )}

      {canManage && postes.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          <button onClick={() => setPosteFilter("Tous")} className={`px-3 py-1.5 rounded-lg font-semibold ${posteFilter === "Tous" ? "bg-[#07193d] text-white" : "bg-white border border-slate-200"}`}>Tous les postes</button>
          {postes.map((p) => (
            <button key={p} onClick={() => setPosteFilter(p)} className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 ${posteFilter === p ? "bg-[#07193d] text-white" : "bg-white border border-slate-200"}`}>
              <Users className="w-3 h-3" />{p} ({tasks.filter((t) => (t.poste || "Sans poste") === p && t.status !== "Terminée").length})
            </button>
          ))}
          <select value={personFilter} onChange={(e) => setPersonFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white">
            <option value="Toutes">Toutes les personnes</option>
            {team.map((e) => <option key={e.id} value={e.email.toLowerCase()}>{e.name}</option>)}
          </select>
        </div>
      )}

      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-100 space-y-3 text-xs">
        {filtered.length === 0 ? (
          <p className="text-slate-400 py-6 text-center flex flex-col items-center gap-2"><ClipboardCheck className="w-6 h-6" />Aucune tâche{statusFilter !== "Toutes" ? ` « ${statusFilter} »` : ""}.</p>
        ) : (
          filtered.map((t) => {
            const e = echeance(t);
            const mine = t.assigneeEmail.toLowerCase() === me;
            return (
              <div key={t.id} className={`p-4 rounded-xl border ${t.status === "Terminée" ? "border-slate-100 bg-slate-50/60" : e.late ? "border-rose-200" : "border-slate-100"}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-[220px] flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={`font-bold text-sm ${t.status === "Terminée" ? "text-slate-400 line-through" : "text-slate-800"}`}>{t.title}</p>
                      <span className={`px-2 py-0.5 rounded-full font-semibold ${PRIORITES[t.priority]}`}>{t.priority}</span>
                      {t.poste && <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-semibold">{t.poste}</span>}
                    </div>
                    {t.description && <p className="text-slate-500">{t.description}</p>}
                    <p className="text-slate-400">
                      {canManage && <>Pour <span className="font-semibold text-slate-600">{t.assigneeName}</span> · </>}
                      <span className={e.late ? "text-rose-600 font-semibold" : ""}>{e.late ? "En retard — " : ""}{e.text}</span>
                      {t.createdBy && <> · par {t.createdBy}</>}
                    </p>
                    {t.comment && <p className="text-slate-600 flex items-center gap-1"><MessageSquare className="w-3 h-3" />{t.comment}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {STATUTS.map((s) => {
                      const Icon = ICONES[s];
                      return (
                        <button key={s} disabled={!canManage && !mine} onClick={() => update(t.id, { status: s })} className={`px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1 ${t.status === s ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                          <Icon className="w-3.5 h-3.5" />{s}
                        </button>
                      );
                    })}
                    {canManage && (
                      <button onClick={() => { if (window.confirm(`Supprimer la tâche « ${t.title} » ?`)) setTasks(tasks.filter((x) => x.id !== t.id)); }} className="p-1.5 rounded-lg bg-rose-50 text-rose-600" title="Supprimer"><Trash2 className="w-3.5 h-3.5" /></button>
                    )}
                  </div>
                </div>
                {(mine || canManage) && t.status !== "Terminée" && (
                  <div className="mt-2 flex gap-2">
                    <input
                      value={commentDraft[t.id] ?? ""}
                      onChange={(ev) => setCommentDraft({ ...commentDraft, [t.id]: ev.target.value })}
                      placeholder="Ajouter un commentaire / compte rendu"
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200"
                    />
                    <button
                      onClick={() => {
                        const c = (commentDraft[t.id] ?? "").trim();
                        if (!c) return;
                        update(t.id, { comment: c });
                        setCommentDraft({ ...commentDraft, [t.id]: "" });
                        toast("Commentaire enregistré");
                      }}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 font-semibold"
                    >
                      Envoyer
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
