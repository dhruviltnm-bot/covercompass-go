import { useEffect, useMemo, useState } from "react";
import { History } from "lucide-react";
import type { ActivityArea, ActivityListItem, ActivityScope } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { EmptyState } from "@/components/EmptyState";
import { Select } from "@/components/Select";
import { SegmentedControl } from "@/components/Choice";
import { getErrorMessage } from "@/lib/errors";
import { useAuth } from "@/auth/useAuth";
import { useMyAccess } from "@/auth/useAccess";
import { PANEL } from "@/features/insurer-matching/insurerMatchingModel";
import { useBrokerAccounts } from "@/features/admin/useBrokerAccounts";
import { ActivityRow } from "@/features/activity/ActivityRow";
import { ACTIVITY_AREA } from "@/features/activity/activityModel";
import { useActivity, useMarkActivityRead } from "@/features/activity/useActivity";
import { cn } from "@/lib/cn";

/** "Today", "Yesterday", or "Monday 16 November". */
function dayHeading(iso: string): string {
  const day = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(day, today)) return "Today";
  if (same(day, yesterday)) return "Yesterday";
  return day.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
}

function byDay(items: ActivityListItem[]): [string, ActivityListItem[]][] {
  const groups = new Map<string, ActivityListItem[]>();
  for (const item of items) {
    const key = dayHeading(item.at);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups];
}

/**
 * Activity (2026-11-18, project owner): who did what, for every kind of user. The platform admin
 * sees the whole platform and can narrow it to one organisation; an account owner sees their
 * organisation; a broker or underwriter sees their organisation's activity in the areas they can
 * view, or only their own. Opening the page marks everything as seen, which clears the bell.
 */
export default function ActivityPage() {
  const { user } = useAuth();
  const me = useMyAccess().data;
  const isAdmin = user?.roles.includes("super_admin") ?? false;
  const [scope, setScope] = useState<ActivityScope | undefined>(undefined);
  const [area, setArea] = useState("");
  const [organisation, setOrganisation] = useState("");
  const query = useActivity({ scope, area: area || undefined, organisation: organisation || undefined });
  const markRead = useMarkActivityRead();
  const brokers = useBrokerAccounts("broker", isAdmin);
  const underwriters = useBrokerAccounts("underwriter", isAdmin);
  const data = query.data;
  const loaded = Boolean(data);
  const hasUnread = (data?.unread ?? 0) > 0;
  const { mutate: markAllRead } = markRead;

  // Seen once the feed has loaded; the dots stay on this visit so the new ones are still visible.
  useEffect(() => {
    if (loaded && hasUnread) markAllRead();
  }, [loaded, hasUnread, markAllRead]);

  const organisations = useMemo(
    () =>
      isAdmin
        ? [...(brokers.data?.items ?? []), ...(underwriters.data?.items ?? [])].map((a) => ({
            value: a.id,
            label: a.name || a.owner_invite?.email || "Unnamed organisation",
          }))
        : [],
    [isAdmin, brokers.data, underwriters.data],
  );
  const areas = (Object.keys(ACTIVITY_AREA) as ActivityArea[])
    .filter((a) => a !== "submissions")
    .map((a) => ({ value: a, label: ACTIVITY_AREA[a].label }));
  const currentScope = scope ?? data?.scopes[0];
  const owner = me?.kind === "account_owner";
  const description = isAdmin
    ? "Everything that happens on Cover Compass Go, in every organisation."
    : owner
      ? `Everything that happens at ${me?.firm_name || "your organisation"}.`
      : `What you and ${me?.firm_name || "your organisation"} have been doing, in the areas you can see.`;

  return (
    <AppShell title="Activity">
      <div className="flex flex-col gap-6">
        <PageTitle title="Activity" description={description} />
        <div className="flex flex-wrap items-end justify-between gap-3">
          {data && data.scopes.length > 1 ? (
            <SegmentedControl<ActivityScope>
              label="Whose activity"
              value={currentScope ?? "organisation"}
              onValueChange={setScope}
              options={data.scopes.map((s) => ({
                value: s,
                label: s === "mine" ? "Mine" : owner ? "Organisation" : "My organisation",
              }))}
            />
          ) : (
            <span />
          )}
          <div className="flex flex-wrap gap-3">
            {isAdmin && (
              <Select
                label="Organisation"
                hideLabel
                value={organisation}
                onChange={(e) => setOrganisation(e.target.value)}
                options={[{ value: "", label: "All organisations" }, ...organisations]}
                containerClassName="w-64"
              />
            )}
            <Select
              label="Area"
              hideLabel
              value={area}
              onChange={(e) => setArea(e.target.value)}
              options={[{ value: "", label: "All areas" }, ...areas]}
              containerClassName="w-56"
            />
          </div>
        </div>
        {query.isLoading && <Spinner label="Loading activity…" />}
        {query.isError && <Alert tone="danger">{getErrorMessage(query.error, "Could not load the activity.")}</Alert>}
        {data &&
          (data.items.length === 0 ? (
            <section className={PANEL}>
              <EmptyState
                icon={History}
                title="Nothing here yet"
                description="Activity shows here as people work: comparisons, risk scores, clients, invitations and more."
              />
            </section>
          ) : (
            <div className="flex flex-col gap-4">
              {/* One panel with a heading per day (2026-11-23), rather than a card per day. */}
              <section className={cn(PANEL, "overflow-hidden")}>
                {byDay(data.items).map(([day, items]) => (
                  <div key={day} className="border-t border-slate-200 first:border-t-0">
                    <h2 className="border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-600">
                      {day}
                    </h2>
                    <ul className="divide-y divide-slate-100">
                      {items.map((item) => (
                        <ActivityRow key={item.id} item={item} viewerId={user?.id} forAdmin={isAdmin} />
                      ))}
                    </ul>
                  </div>
                ))}
              </section>
              {data.total > data.items.length && (
                <p className="text-center text-xs text-slate-500">
                  Showing the latest {data.items.length} of {data.total}. Narrow it by area to see older activity.
                </p>
              )}
            </div>
          ))}
      </div>
    </AppShell>
  );
}
