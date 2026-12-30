import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { FileText, FolderOpen, Search } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { Select } from "@/components/Select";
import { TextField } from "@/components/TextField";
import { EmptyState } from "@/components/EmptyState";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatBytes, formatDate } from "@/lib/utils";
import type { LibraryDocumentFeature } from "@/api/types";
import { PANEL } from "@/features/insurer-matching/insurerMatchingModel";
import { FEATURE_NAME } from "@/features/fact-finder-autofill/factFinderModel";
import { useLibraryDocuments } from "@/features/documents/useDocuments";

const TH = "px-4 py-3 text-left text-xs font-medium text-slate-500";

const FEATURE_LABEL: Record<LibraryDocumentFeature, string> = {
  quote_comparison: "Quote Comparison",
  fact_finder: FEATURE_NAME,
  template: "Settings (templates)",
  risk_scoring: "Risk Scoring",
  appetite_guide: "Insurer Matching",
  attack_intelligence: "Attack Intelligence",
  presentation_builder: "Presentation Builder",
  cover_adequacy: "Cover Adequacy Checker",
};

const ALL = "";
const NO_CLIENT = "__none__";

/**
 * `/documents` (2026-11-17), from the original Cover Compass's Document Management: one place to
 * find every file uploaded anywhere in the app, by client, kind and feature. The demo keeps only
 * file names, so a file opens the record it was uploaded to rather than the file itself.
 */
export default function DocumentsPage() {
  const query = useLibraryDocuments();
  const [search, setSearch] = useState("");
  const [client, setClient] = useState(ALL);
  const [kind, setKind] = useState(ALL);
  const [feature, setFeature] = useState(ALL);

  const items = useMemo(() => query.data?.items ?? [], [query.data]);
  const clients = useMemo(() => [...new Set(items.map((d) => d.client_name).filter((c): c is string => Boolean(c)))].sort(), [items]);
  const kinds = useMemo(() => [...new Set(items.map((d) => d.kind))].sort(), [items]);
  const features = useMemo(() => [...new Set(items.map((d) => d.feature))], [items]);

  const shown = useMemo(() => {
    const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter((d) => {
      if (client === NO_CLIENT ? d.client_name : client && d.client_name !== client) return false;
      if (kind && d.kind !== kind) return false;
      if (feature && d.feature !== feature) return false;
      const haystack = [d.name, d.kind, d.client_name, d.used_in, d.uploaded_by].filter(Boolean).join(" ").toLowerCase();
      return words.every((w) => haystack.includes(w));
    });
  }, [items, search, client, kind, feature]);

  const filtered = Boolean(search.trim() || client || kind || feature);

  return (
    <AppShell title="Documents">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="Documents"
          description="Every document uploaded anywhere in Cover Compass Go: quotes, policy wordings, fact finders, templates, appetite guides and incumbent policies."
        />

        <Alert tone="info">
          In this demo, files stay on your computer and only their names are kept, so they can't be downloaded again. Open a document's
          record to see what was read from it.
        </Alert>

        {query.isLoading && <Spinner label="Loading documents…" />}
        {query.isError && <Alert tone="danger">{getErrorMessage(query.error, "Could not load the documents.")}</Alert>}

        {query.data && (
          <section className={cn(PANEL, "overflow-hidden")}>
            <div className="flex flex-col gap-4 border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">All documents</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {filtered ? `${shown.length} of ${items.length}` : items.length} document{items.length === 1 ? "" : "s"}, newest first
                </p>
              </div>
              <div className="grid gap-3 md:grid-cols-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
                  <TextField
                    label="Search documents"
                    hideLabel
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by name, client or broker"
                    className="pl-9"
                  />
                </div>
                <Select
                  label="Client"
                  hideLabel
                  value={client}
                  onChange={(e) => setClient(e.target.value)}
                  options={[{ value: ALL, label: "All clients" }, ...clients.map((c) => ({ value: c, label: c })), { value: NO_CLIENT, label: "Not for a client" }]}
                />
                <Select
                  label="Kind"
                  hideLabel
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                  options={[{ value: ALL, label: "All kinds" }, ...kinds.map((k) => ({ value: k, label: k }))]}
                />
                <Select
                  label="Uploaded in"
                  hideLabel
                  value={feature}
                  onChange={(e) => setFeature(e.target.value)}
                  options={[{ value: ALL, label: "Every feature" }, ...features.map((f) => ({ value: f, label: FEATURE_LABEL[f] }))]}
                />
              </div>
            </div>

            {shown.length === 0 ? (
              <EmptyState
                icon={FolderOpen}
                title={filtered ? "No documents match" : "No documents yet"}
                description={filtered ? "Try a different search or filter." : "Documents appear here as soon as you upload them in any feature."}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[880px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className={TH}>Document</th>
                      <th className={TH}>Client</th>
                      <th className={TH}>Used in</th>
                      <th className={TH}>Uploaded</th>
                      <th className={cn(TH, "text-right")}>Size</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {shown.map((d) => (
                      <tr key={d.id} className="transition-colors hover:bg-slate-50/60">
                        <td className="px-4 py-3.5">
                          <span className="flex items-start gap-2.5">
                            <FileText className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
                            <span className="min-w-0">
                              <span className="block max-w-[26rem] truncate font-medium text-slate-900" title={d.name}>
                                {d.name}
                              </span>
                              <span className="block text-xs text-slate-500">{d.kind}</span>
                            </span>
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">{d.client_name ?? <span className="text-slate-400">—</span>}</td>
                        <td className="px-4 py-3.5">
                          <Link to={d.link} className="font-medium text-accent-text hover:underline">
                            {d.used_in}
                          </Link>
                          <div className="text-xs text-slate-500">{FEATURE_LABEL[d.feature]}</div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500">
                          {formatDate(d.uploaded_at)}
                          {d.uploaded_by && <> · {d.uploaded_by}</>}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-500">{d.size_bytes ? formatBytes(d.size_bytes) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
