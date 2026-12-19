"use client";
import React, { useState, useEffect } from "react";
import { Plus, X, ClipboardCheck, CheckCircle2, Clock, AlertCircle, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import type { Tache } from "@/lib/api";

interface TasksPageProps {
  entrepriseId: string;
  triggerToast: (msg: string) => void;
}

const PRIORITY: Record<string, string> = {
  haute: "bg-rose-50 text-rose-700",
  moyenne: "bg-amber-50 text-amber-700",
  basse: "bg-slate-100 text-slate-700",
};

const STATUT: Record<string, { label: string; icon: any }> = {
  a_faire: { label: "À faire", icon: Clock },
  en_cours: { label: "En cours", icon: AlertCircle },
  terminee: { label: "Terminée", icon: CheckCircle2 },
};

export function TasksPage({ entrepriseId, triggerToast }: TasksPageProps) {
  const [tasks, setTasks] = useState<Tache[]>([]);
  const [loading, setLoading] = useState(true);
  const [createModal, setCreateModal] = useState(false);

  const reload = () => {
    setLoading(true);
    api.taches.list(entrepriseId)
      .then(setTasks)
      .catch((err) => triggerToast(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { reload(); }, [entrepriseId]);

  const toggleComplete = async (t: Tache) => {
    const newStatut = t.statut === "terminee" ? "a_faire" : "terminee";
    try {
      await api.taches.update(entrepriseId, t.id, { statut: newStatut });
      setTasks(tasks.map((x) => x.id === t.id ? { ...x, statut: newStatut } : x));
      triggerToast(newStatut === "terminee" ? "Tâche terminée !" : "Tâche réactivée.");
    } catch (err: any) { triggerToast(err.message); }
  };

  const handleDelete = async (t: Tache) => {
    if (!confirm(`Supprimer "${t.titre}" ?`)) return;
    try { await api.taches.delete(entrepriseId, t.id); setTasks(tasks.filter((x) => x.id !== t.id)); triggerToast("Tâche supprimée."); }
    catch (err: any) { triggerToast(err.message); }
  };

  const columns = [
    { key: "a_faire", label: "À faire" },
    { key: "en_cours", label: "En cours" },
    { key: "terminee", label: "Terminée" },
  ];

  return (
    <div className="p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
      {createModal && <CreateTaskModal entrepriseId={entrepriseId} onClose={() => setCreateModal(false)} onCreated={() => { setCreateModal(false); reload(); }} triggerToast={triggerToast} />}

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Tâches</h2>
          <p className="text-sm text-slate-500">Suivez vos actions par statut et priorité</p>
        </div>
        <button onClick={() => setCreateModal(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1d63ed] to-[#1a56db] text-xs font-bold text-white shadow-md"><Plus className="w-4 h-4" /> Nouvelle tâche</button>
      </div>

      {loading ? <p className="text-sm text-slate-500 text-center py-8">Chargement…</p> : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {columns.map((col) => {
            const items = tasks.filter((t) => t.statut === col.key);
            return (
              <div key={col.key} className="bg-white rounded-2xl p-4 shadow-xs border border-slate-100">
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
                  <h3 className="text-sm font-bold text-slate-800">{col.label}</h3>
                  <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">{items.length}</span>
                </div>
                <div className="space-y-2 min-h-[200px]">
                  {items.length === 0 ? <p className="text-xs text-slate-400 italic text-center py-6">Aucune tâche</p> : items.map((t) => (
                    <div key={t.id} className="p-3 rounded-xl border border-slate-100 bg-slate-50 hover:bg-white transition group">
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <p className={`text-xs font-bold text-slate-800 ${t.statut === "terminee" ? "line-through text-slate-400" : ""}`}>{t.titre}</p>
                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition">
                          <button onClick={() => toggleComplete(t)} className="p-1 rounded hover:bg-emerald-100 text-emerald-600"><CheckCircle2 className="w-3 h-3" /></button>
                          <button onClick={() => handleDelete(t)} className="p-1 rounded hover:bg-rose-100 text-rose-600"><Trash2 className="w-3 h-3" /></button>
                        </div>
                      </div>
                      {t.description && <p className="text-[10px] text-slate-500 mb-1.5 line-clamp-2">{t.description}</p>}
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${PRIORITY[t.priorite?.toLowerCase()] || PRIORITY.basse}`}>{t.priorite || "basse"}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CreateTaskModal({ entrepriseId, onClose, onCreated, triggerToast }: any) {
  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");
  const [priorite, setPriorite] = useState("moyenne");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setLoading(true);
    try {
      await api.taches.create(entrepriseId, { titre, description, priorite, statut: "a_faire" });
      triggerToast("Tâche créée !"); onCreated();
    } catch (err: any) { triggerToast(err.message); } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-2xl max-w-md w-full shadow-2xl">
        <div className="flex justify-between p-5 border-b"><h3 className="text-base font-bold">Nouvelle tâche</h3><button type="button" onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button></div>
        <div className="p-5 space-y-3">
          <div><label className="text-xs font-bold block mb-1">Titre *</label><input required value={titre} onChange={(e) => setTitre(e.target.value)} className="w-full px-3 py-2 rounded-xl border text-sm" /></div>
          <div><label className="text-xs font-bold block mb-1">Description</label><textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="w-full px-3 py-2 rounded-xl border text-sm" /></div>
          <div><label className="text-xs font-bold block mb-1">Priorité</label><select value={priorite} onChange={(e) => setPriorite(e.target.value)} className="w-full px-3 py-2 rounded-xl border text-sm bg-white"><option value="haute">Haute</option><option value="moyenne">Moyenne</option><option value="basse">Basse</option></select></div>
        </div>
        <div className="flex justify-end gap-2 p-5 border-t"><button type="button" onClick={onClose} className="px-4 py-2 text-xs text-slate-600">Annuler</button><button type="submit" disabled={loading} className="px-5 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-60">{loading ? "…" : "Créer"}</button></div>
      </form>
    </div>
  );
}