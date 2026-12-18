"use client";

import { createClient } from "@supabase/supabase-js";
import { useCallback, useRef, useState } from "react";

// Les clés viennent de frontend/.env.local (jamais écrites dans le code).
const directUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabaseConfigured = Boolean(directUrl && anonKey);

/**
 * En ligne, le navigateur parle à Supabase via le site lui-même (/sb/…, relayé par Netlify,
 * voir public/_redirects). Ainsi l'application marche aussi dans les pays ou chez les
 * opérateurs où *.supabase.co est bloqué ou injoignable (ex. Cameroun) : seul le domaine
 * du site doit être accessible. En local (localhost), on garde l'adresse Supabase directe.
 */
function resolveUrl(): string {
  if (!directUrl || typeof window === "undefined") return directUrl;
  if (process.env.NEXT_PUBLIC_SUPABASE_PROXY === "off") return directUrl;
  const h = window.location.hostname;
  if (h === "localhost" || h === "127.0.0.1" || h.endsWith(".local")) return directUrl;
  return `${window.location.origin}/sb`;
}

// Même clé de session qu'avant le relais : les personnes déjà connectées le restent.
const storageKey = directUrl ? `sb-${new URL(directUrl).hostname.split(".")[0]}-auth-token` : undefined;

export const supabase = createClient(resolveUrl() || "https://example.supabase.co", anonKey || "public-anon-key", {
  auth: { persistSession: true, autoRefreshToken: true, storageKey },
});

// --- conversion camelCase (interface) <-> snake_case (colonnes SQL) ---
const toSnake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const toCamel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

const SYSTEM_COLUMNS = new Set(["entreprise_id", "ordre", "created_at"]);
const NUMERIC_KEYS = new Set([
  "amount", "total", "unitCost", "purchasePrice", "salePrice",
  "totalPurchased", "totalPaid", "balanceDebt", "debtDue",
  "amountHt", "amountTva", "amountTtc", "gapValue", "debit", "credit", "itemsCount", "scanCount",
]);

function rowToItem<T>(row: Record<string, unknown>): T {
  const item: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (SYSTEM_COLUMNS.has(k)) continue;
    const key = toCamel(k);
    if (v === null) continue;
    item[key] = NUMERIC_KEYS.has(key) ? Number(v) : v;
  }
  return item as T;
}

function itemToRow(item: Record<string, unknown>, entrepriseId: string, ordre: number) {
  const row: Record<string, unknown> = { entreprise_id: entrepriseId, ordre };
  for (const [k, v] of Object.entries(item)) row[toSnake(k)] = v === undefined ? null : v;
  return row;
}

type Updater<T> = T[] | ((prev: T[]) => T[]);

/**
 * Liste synchronisée avec une table Supabase.
 * S'utilise comme useState : chaque appel au setter enregistre les ajouts,
 * modifications et suppressions dans la table (filtrée par RLS).
 */
export function useCloudList<T extends { id: string }>(
  table: string,
  onError: (msg: string) => void
) {
  const [list, setListState] = useState<T[]>([]);
  const current = useRef<T[]>([]);
  const ordres = useRef(new Map<string, number>());
  const eidRef = useRef<string | null>(null);

  const load = useCallback(
    async (eid: string) => {
      eidRef.current = eid;
      const { data, error } = await supabase
        .from(table)
        .select("*")
        .eq("entreprise_id", eid)
        .order("ordre", { ascending: true });
      if (error) {
        onError(`Chargement ${table} impossible : ${error.message}`);
        return [] as T[];
      }
      ordres.current = new Map((data ?? []).map((r) => [String(r.id), Number(r.ordre)]));
      const items = (data ?? []).map((r) => rowToItem<T>(r));
      current.current = items;
      setListState(items);
      return items;
    },
    [table, onError]
  );

  const reset = useCallback(() => {
    eidRef.current = null;
    current.current = [];
    ordres.current = new Map();
    setListState([]);
  }, []);

  const setList = useCallback(
    (next: Updater<T>) => {
      const prev = current.current;
      const value = typeof next === "function" ? (next as (p: T[]) => T[])(prev) : next;
      current.current = value;
      setListState(value);
      const entrepriseId = eidRef.current;
      if (!entrepriseId) return;

      const prevById = new Map(prev.map((p) => [p.id, JSON.stringify(p)]));
      const nextIds = new Set(value.map((v) => v.id));
      const known = [...ordres.current.values()];
      let min = known.length ? Math.min(...known) : 0;
      let max = known.length ? Math.max(...known) : 0;

      const inserts: Record<string, unknown>[] = [];
      const updates: Record<string, unknown>[] = [];
      value.forEach((item, index) => {
        let ordre = ordres.current.get(item.id);
        if (ordre === undefined) {
          if (ordres.current.size === 0) ordre = index;
          else if (index === 0) ordre = --min;
          else if (index === value.length - 1) ordre = ++max;
          else ordre = (ordres.current.get(value[index - 1].id) ?? index) + 0.001;
          ordres.current.set(item.id, ordre);
          max = Math.max(max, ordre);
          min = Math.min(min, ordre);
        }
        const before = prevById.get(item.id);
        if (before !== JSON.stringify(item)) {
          const row = itemToRow(item as unknown as Record<string, unknown>, entrepriseId, ordre);
          (before === undefined ? inserts : updates).push(row);
        }
      });
      const deletes = prev.filter((p) => !nextIds.has(p.id)).map((p) => p.id);
      deletes.forEach((id) => ordres.current.delete(id));

      void (async () => {
        // Ajouts, modifications et suppressions séparés : chacun dépend de son propre droit.
        if (inserts.length) {
          const { error } = await supabase.from(table).insert(inserts);
          if (error) onError(error.code === "42501" ? `Ajout refusé (${table}) : vous n'avez pas le droit « Ajouter ».` : `Enregistrement ${table} échoué : ${error.message}`);
        }
        if (updates.length) {
          const results = await Promise.all(
            updates.map((row) => supabase.from(table).update(row).eq("entreprise_id", entrepriseId).eq("id", row.id as string).select("id"))
          );
          const failed = results.find((r) => r.error);
          if (failed?.error) onError(`Modification ${table} échouée : ${failed.error.message}`);
          else if (results.some((r) => (r.data ?? []).length === 0)) onError(`Modification refusée (${table}) : vous n'avez pas le droit « Modifier ».`);
        }
        if (deletes.length) {
          const { data, error } = await supabase
            .from(table)
            .delete()
            .eq("entreprise_id", entrepriseId)
            .in("id", deletes)
            .select("id");
          if (error) onError(`Suppression ${table} échouée : ${error.message}`);
          else if ((data ?? []).length < deletes.length) onError(`Suppression refusée (${table}) : vous n'avez pas le droit « Supprimer ».`);
        }
      })();
    },
    [table, onError]
  );

  return { list, setList, load, reset };
}
