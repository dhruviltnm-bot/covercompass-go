import { useState } from "react";
import type { PlanTier, PlatformSettings } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { TextArea } from "@/components/TextArea";
import { Select } from "@/components/Select";
import { Switch } from "@/components/Choice";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { PANEL } from "@/features/insurer-matching/insurerMatchingModel";
import { usePlatformSettings, useSavePlatformSettings } from "@/features/admin/useBrokerAccounts";
import { TIER_OPTIONS, limitFromText } from "@/features/admin/adminModel";

/**
 * Platform settings (2026-11-18). The live Cover Compass has a System Settings page that saves
 * nothing; here every setting is kept and changes how the demo behaves.
 */
export default function SystemSettingsPage() {
  const query = usePlatformSettings();
  return (
    <AppShell title="System settings">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="System settings"
          description="Apply to everyone on Cover Compass Go. Each one takes effect as soon as it's saved."
        />
        {query.isLoading && <Spinner label="Loading settings…" />}
        {query.isError && <Alert tone="danger">{getErrorMessage(query.error, "Could not load the settings.")}</Alert>}
        {query.data && <SettingsForm settings={query.data} />}
      </div>
    </AppShell>
  );
}

function SettingsForm({ settings }: { settings: PlatformSettings }) {
  const save = useSavePlatformSettings();
  const showToast = useToast();
  const [inviteDays, setInviteDays] = useState(String(settings.invite_days));
  const [minPassword, setMinPassword] = useState(String(settings.min_password_length));
  const [maintenanceOn, setMaintenanceOn] = useState(settings.maintenance.on);
  const [message, setMessage] = useState(settings.maintenance.message);
  const [tier, setTier] = useState<PlanTier>(settings.default_plan.tier);
  const [limit, setLimit] = useState(
    settings.default_plan.max_users === null ? "" : String(settings.default_plan.max_users),
  );

  return (
    <div className="flex flex-col gap-6">
      <section className={cn(PANEL, "flex flex-col gap-4 p-5")}>
        <h2 className="text-sm font-semibold text-slate-900">Sign-in and invitations</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:max-w-3xl">
          <TextField
            label="Invitation links last (days)"
            type="number"
            min={1}
            max={30}
            value={inviteDays}
            onChange={(e) => setInviteDays(e.target.value)}
            helperText="For every new invitation and every new link, from you or an account owner. Links already sent keep their date."
          />
          <TextField
            label="Shortest password (characters)"
            type="number"
            min={10}
            max={64}
            value={minPassword}
            onChange={(e) => setMinPassword(e.target.value)}
            helperText="Checked when someone accepts an invitation or changes their password. At least 10."
          />
        </div>
      </section>

      <section className={cn(PANEL, "flex flex-col gap-4 p-5")}>
        <h2 className="text-sm font-semibold text-slate-900">Maintenance</h2>
        <Switch
          label="Close Cover Compass Go for maintenance"
          checked={maintenanceOn}
          onCheckedChange={setMaintenanceOn}
        />
        <p className="text-xs text-slate-500">
          While it's on, only you can sign in or accept an invitation. Everyone else sees the message
          below. People already signed in keep working until they sign out.
        </p>
        <TextArea
          label="Message"
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="lg:max-w-3xl"
        />
        {settings.maintenance.on && (
          <Alert tone="warning">Maintenance is on. Only the platform admin can sign in.</Alert>
        )}
      </section>

      <section className={cn(PANEL, "flex flex-col gap-4 p-5")}>
        <h2 className="text-sm font-semibold text-slate-900">New organisations</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:max-w-3xl">
          <Select
            label="Starting tier"
            value={tier}
            onChange={(e) => setTier(e.target.value as PlanTier)}
            options={TIER_OPTIONS}
          />
          <TextField
            label="Starting user limit"
            type="number"
            min={1}
            max={500}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            helperText="Pre-filled when you invite a new account owner. Blank for no limit."
          />
        </div>
      </section>

      {save.isError && <Alert tone="danger">{getErrorMessage(save.error, "Could not save the settings.")}</Alert>}
      <div className="flex justify-end">
        <Button
          loading={save.isPending}
          onClick={() =>
            save.mutate(
              {
                invite_days: Number(inviteDays),
                min_password_length: Number(minPassword),
                maintenance: { on: maintenanceOn, message },
                default_plan: { tier, max_users: limitFromText(limit) },
              },
              { onSuccess: () => showToast("Settings saved") },
            )
          }
        >
          Save settings
        </Button>
      </div>
    </div>
  );
}
