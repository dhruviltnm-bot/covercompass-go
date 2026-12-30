import { useEffect, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { ComparisonChecklist } from "@/api/types";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/utils";
import {
  useChecklists,
  useCreateChecklist,
  useDeleteChecklist,
  useUpdateChecklist,
} from "@/features/quote-comparison/usePlacements";

/**
 * Settings → Comparison checklists (2026-11-11): the key areas every comparison for a class of
 * business should cover, agreed by the team (e.g. Farm Combined: working dogs, livestock straying,
 * vet fees…). Stage 3 of each comparison checks these first and flags any no quote mentions.
 */
export function ChecklistsSection() {
  const query = useChecklists();
  const create = useCreateChecklist();
  const showToast = useToast();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newClass, setNewClass] = useState("");
  const checklists = query.data?.items ?? [];
  const selected = checklists.find((c) => c.id === selectedId) ?? checklists[0] ?? null;

  const addClass = (event: FormEvent) => {
    event.preventDefault();
    if (!newClass.trim()) return;
    create.mutate(newClass.trim(), {
      onSuccess: (checklist) => {
        setSelectedId(checklist.id);
        setNewClass("");
        showToast(`Checklist added for ${checklist.class_of_business}`);
      },
    });
  };

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
      <div className="border-b border-slate-200 px-6 py-4">
        <h2 className="text-sm font-bold text-slate-900">Comparison checklists</h2>
        <p className="mt-0.5 max-w-2xl text-xs text-slate-500">
          The key areas the team agrees every quote comparison for a class of business should cover. Stage 3 of each
          comparison checks these first, and flags any that none of the quotes mentions.
        </p>
      </div>
      {query.isLoading && (
        <div className="p-6">
          <Spinner label="Loading checklists…" />
        </div>
      )}
      {query.isError && (
        <div className="p-6">
          <Alert tone="danger">{getErrorMessage(query.error, "Could not load the checklists.")}</Alert>
        </div>
      )}
      {query.data && (
        <div className="grid md:grid-cols-[16rem_minmax(0,1fr)]">
          <div className="flex flex-col gap-1 border-b border-slate-200 p-3 md:border-b-0 md:border-r">
            {checklists.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={cn(
                  "flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm",
                  selected?.id === c.id ? "bg-slate-900 font-semibold text-white" : "text-slate-700 hover:bg-slate-50",
                )}
              >
                <span className="truncate">{c.class_of_business}</span>
                <span className={cn("font-mono text-xs", selected?.id === c.id ? "text-white/70" : "text-slate-400")}>{c.areas.length}</span>
              </button>
            ))}
            <form onSubmit={addClass} className="mt-2 flex gap-2 px-1">
              <label className="sr-only" htmlFor="new-checklist-class">
                New class of business
              </label>
              <input
                id="new-checklist-class"
                value={newClass}
                onChange={(e) => setNewClass(e.target.value)}
                placeholder="Add a class…"
                className="h-8 min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 text-xs focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100"
              />
              <button
                type="submit"
                aria-label="Add class of business"
                disabled={create.isPending}
                className="flex size-8 items-center justify-center rounded-lg bg-accent-fill text-white hover:bg-accent-fill-hover disabled:opacity-60"
              >
                <Plus className="size-4" aria-hidden />
              </button>
            </form>
            {create.isError && <p className="px-1 text-xs text-rose-600">{getErrorMessage(create.error, "Could not add it.")}</p>}
          </div>
          {selected ? (
            <ChecklistEditor key={selected.id} checklist={selected} onDeleted={() => setSelectedId(null)} />
          ) : (
            <p className="p-6 text-sm text-slate-500">Add a class of business to start a checklist.</p>
          )}
        </div>
      )}
    </section>
  );
}

function ChecklistEditor({ checklist, onDeleted }: { checklist: ComparisonChecklist; onDeleted: () => void }) {
  const update = useUpdateChecklist();
  const remove = useDeleteChecklist();
  const showToast = useToast();
  const [areas, setAreas] = useState(checklist.areas);
  const [newArea, setNewArea] = useState("");
  useEffect(() => setAreas(checklist.areas), [checklist.areas]);
  const dirty = JSON.stringify(areas) !== JSON.stringify(checklist.areas);

  const move = (index: number, by: number) =>
    setAreas((current) => {
      const next = [...current];
      const [item] = next.splice(index, 1);
      next.splice(index + by, 0, item);
      return next;
    });

  const add = (event: FormEvent) => {
    event.preventDefault();
    const area = newArea.trim();
    if (!area || areas.some((a) => a.toLowerCase() === area.toLowerCase())) return;
    setAreas((current) => [...current, area]);
    setNewArea("");
  };

  return (
    <div className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">{checklist.class_of_business}: key areas</h3>
        <span className="text-xs text-slate-400">Updated {formatDate(checklist.updated_at)}</span>
      </div>
      {areas.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-xs text-slate-500">No key areas yet. Add the first below.</p>
      ) : (
        <ol className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {areas.map((area, index) => (
            <li key={area} className="flex items-center gap-3 px-3 py-2 text-sm text-slate-800">
              <span className="w-5 font-mono text-xs text-slate-400">{index + 1}.</span>
              <span className="min-w-0 flex-1">{area}</span>
              <button
                type="button"
                aria-label={`Move ${area} up`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
              >
                <ArrowUp className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                aria-label={`Move ${area} down`}
                disabled={index === areas.length - 1}
                onClick={() => move(index, 1)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
              >
                <ArrowDown className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                aria-label={`Remove ${area}`}
                onClick={() => setAreas((current) => current.filter((a) => a !== area))}
                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            </li>
          ))}
        </ol>
      )}
      <form onSubmit={add} className="flex gap-2">
        <label className="sr-only" htmlFor="new-area">
          New key area
        </label>
        <input
          id="new-area"
          value={newArea}
          onChange={(e) => setNewArea(e.target.value)}
          placeholder="Add a key area, e.g. Theft of tools"
          className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100"
        />
        <Button type="submit" variant="secondary" size="sm">
          <Plus aria-hidden /> Add
        </Button>
      </form>
      {(update.isError || remove.isError) && (
        <Alert tone="danger">{getErrorMessage(update.error ?? remove.error, "Could not save the checklist.")}</Alert>
      )}
      <div className="flex flex-wrap justify-between gap-2">
        <Button
          variant="destructive-plain"
          size="sm"
          loading={remove.isPending}
          onClick={() =>
            remove.mutate(checklist.id, {
              onSuccess: () => {
                showToast("Checklist deleted");
                onDeleted();
              },
            })
          }
        >
          Delete checklist
        </Button>
        <div className="flex gap-2">
          {dirty && (
            <Button variant="secondary" size="sm" onClick={() => setAreas(checklist.areas)}>
              Undo changes
            </Button>
          )}
          <Button
            size="sm"
            disabled={!dirty}
            loading={update.isPending}
            onClick={() => update.mutate({ id: checklist.id, areas }, { onSuccess: () => showToast("Checklist saved") })}
          >
            Save checklist
          </Button>
        </div>
      </div>
    </div>
  );
}
