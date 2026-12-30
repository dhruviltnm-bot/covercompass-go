import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useAuth } from "@/auth/useAuth";
import { getInvite } from "@/api/endpoints/access";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { TextField } from "@/components/TextField";
import { SelectWithOther } from "@/components/PickField";
import { jobTitlesFor } from "@/lib/profileOptions";
import { Button } from "@/components/Button";
import { Checkbox } from "@/components/Choice";
import { PlainError } from "@/components/Feedback";
import { Spinner } from "@/components/Spinner";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/utils";
import { homeFor } from "@/features/admin/adminModel";
import { ROLE_META } from "@/features/team/teamModel";

const MIN_LENGTH = 10;

/**
 * `/accept-invite/:token` (2026-11-17): the invite link. Someone invited to a brokerage (as its
 * account owner, by the platform admin, or as a broker, by the account owner) opens it, gives their
 * first and last name (the invitation is only an email), chooses a password and is signed straight
 * in. No code to type: the link carries it.
 */
export default function AcceptInvitePage() {
  const { token = "" } = useParams<{ token: string }>();
  const invite = useQuery({
    queryKey: ["invite", token],
    queryFn: () => getInvite(token),
    enabled: Boolean(token),
    retry: false,
  });
  const data = invite.data;

  const backToSignIn = (
    <Link
      to="/login"
      className="inline-flex items-center gap-1.5 text-callout font-medium text-accent-text hover:underline"
    >
      <ArrowLeft className="size-4" aria-hidden /> Back to sign in
    </Link>
  );

  if (!token || invite.isError || data?.status === "expired") {
    const message = !token
      ? "Open the invitation link you were sent to set up your account."
      : data?.status === "expired"
        ? `This invitation expired on ${formatDate(data.expires_at)}.`
        : getErrorMessage(invite.error, "This invitation link isn't valid.");
    return (
      <AuthLayout
        title="Accept your invitation"
        subtitle="Set up your Cover Compass Go account from your invitation link."
      >
        <PlainError
          whatHappened={message}
          whatToDoNext="Ask whoever invited you for a new invitation link."
        />
        {backToSignIn}
      </AuthLayout>
    );
  }

  if (!data) {
    return (
      <AuthLayout title="Accept your invitation" subtitle="Checking your invitation…">
        <Spinner label="Checking your invitation…" />
      </AuthLayout>
    );
  }

  const newOrganisation = data.needs_organisation_name;
  const underwriting = data.firm_type === "underwriter";
  return (
    <AuthLayout
      title={newOrganisation ? "Welcome to Cover Compass Go" : `Welcome to ${data.firm_name}`}
      subtitle={
        newOrganisation
          ? `${data.invited_by} has invited you to set up your ${underwriting ? "underwriting " : ""}organisation's account, as its account owner. Add your organisation's name, your own name and job title, and choose a password. You can add the rest in My profile once you're signed in.`
          : `${data.invited_by} has invited you to ${data.firm_name} as ${data.role === "company_admin" ? "an account owner" : `a ${ROLE_META[data.role].label.toLowerCase()} user`}. Add your name and job title, and choose a password. You can add the rest in My profile once you're signed in.`
      }
      footer={`This invitation is valid until ${formatDate(data.expires_at)}.`}
    >
      <PasswordForm
        token={token}
        email={data.email}
        askOrganisation={newOrganisation}
        underwriting={underwriting}
      />
      {backToSignIn}
    </AuthLayout>
  );
}

function PasswordForm({
  token,
  email,
  askOrganisation,
  underwriting,
}: {
  token: string;
  email: string;
  askOrganisation: boolean;
  /** Joining an underwriter organisation (2026-11-18): examples to suit. */
  underwriting: boolean;
}) {
  const { acceptInvite } = useAuth();
  const navigate = useNavigate();
  const [organisation, setOrganisation] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const errors = {
    organisation:
      !askOrganisation || organisation.trim() ? undefined : "Enter your organisation's name.",
    firstName: firstName.trim() ? undefined : "Enter your first name.",
    lastName: lastName.trim() ? undefined : "Enter your last name.",
    jobTitle: jobTitle.trim() ? undefined : "Enter your job title.",
    password: password.length >= MIN_LENGTH ? undefined : `Use at least ${MIN_LENGTH} characters.`,
    confirm: confirm === password ? undefined : "The passwords don't match.",
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    setFormError(null);
    if (Object.values(errors).some(Boolean)) return;
    setBusy(true);
    try {
      const user = await acceptInvite({
        token,
        ...(askOrganisation ? { organisation_name: organisation.trim() } : {}),
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        job_title: jobTitle.trim(),
        password,
      });
      navigate(homeFor(user.roles), { replace: true });
    } catch (error) {
      setFormError(getErrorMessage(error, "Could not set up your account."));
      setBusy(false);
    }
  };

  return (
    <>
      {formError && (
        <PlainError
          whatHappened={formError}
          whatToDoNext="Try again, or ask for a new invitation link."
        />
      )}
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4" noValidate>
        <TextField
          label="Email address"
          type="email"
          autoComplete="username"
          value={email}
          readOnly
          disabled
          helperText="You'll sign in with this."
        />
        {askOrganisation && (
          <TextField
            label="Organisation name"
            autoComplete="organization"
            value={organisation}
            onChange={(e) => setOrganisation(e.target.value)}
            placeholder={underwriting ? "e.g. Northgate Underwriting" : "e.g. Hartley Rural Brokers"}
            error={tried ? errors.organisation : undefined}
          />
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="First name"
            autoComplete="given-name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            error={tried ? errors.firstName : undefined}
          />
          <TextField
            label="Last name"
            autoComplete="family-name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            error={tried ? errors.lastName : undefined}
          />
        </div>
        <SelectWithOther
          label="Job title"
          required
          options={jobTitlesFor(underwriting ? "underwriter" : "broker")}
          placeholder="Choose your job title"
          value={jobTitle}
          onChange={setJobTitle}
          error={tried ? errors.jobTitle : undefined}
        />
        <TextField
          label="Choose a password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          helperText={`At least ${MIN_LENGTH} characters. In this demo it's kept in this browser only.`}
          error={tried ? errors.password : undefined}
        />
        <TextField
          label="Confirm password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={tried ? errors.confirm : undefined}
        />
        <Checkbox label="Show password" checked={showPassword} onCheckedChange={setShowPassword} />
        <Button type="submit" size="lg" block loading={busy}>
          {busy ? (
            "Setting up…"
          ) : (
            <>
              Set password and sign in <ArrowRight aria-hidden />
            </>
          )}
        </Button>
      </form>
    </>
  );
}
