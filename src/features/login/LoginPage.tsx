import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "react-router-dom";
import { homeFor } from "@/features/admin/adminModel";
import { useAuth } from "@/auth/useAuth";
import { loginSchema, type LoginFormValues } from "@/features/login/loginSchema";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { Checkbox } from "@/components/Choice";
import { PlainError } from "@/components/Feedback";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { ArrowRight, Mail } from "lucide-react";
import { getErrorMessage } from "@/lib/errors";

export default function LoginPage() {
  const { login, sessionMessage, clearSessionMessage } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  // Show the "session expired" banner once, then clear it so it doesn't linger on re-visits.
  useEffect(() => {
    return () => clearSessionMessage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = async (values: LoginFormValues) => {
    setFormError(null);
    try {
      const user = await login(values.email, values.password);
      // Always land on the role's home screen — never resume a previous deep link (CLAUDE.md's
      // in-memory-only token means every fresh login is effectively a new visit; the project
      // owner wants that to always start from the same place, not the last-viewed step).
      navigate(homeFor(user.roles), { replace: true });
    } catch (error) {
      setFormError(getErrorMessage(error, "Invalid email or password."));
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in with your work email to start comparing insurer documents and place smarter."
      footer="Trouble signing in? Contact your administrator."
    >
      {sessionMessage && <Alert tone="warning">{sessionMessage}</Alert>}
      {formError && (
        <PlainError whatHappened={formError} whatToDoNext="Check your details and try again." />
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <TextField
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="name@company.co.uk"
          error={errors.email?.message}
          {...register("email")}
        />
        <TextField
          label="Password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          placeholder="Enter your password"
          error={errors.password?.message}
          {...register("password")}
        />
        <Checkbox label="Show password" checked={showPassword} onCheckedChange={setShowPassword} />
        <Button type="submit" size="lg" block loading={isSubmitting}>
          {isSubmitting ? (
            "Signing in…"
          ) : (
            <>
              Sign in <ArrowRight aria-hidden />
            </>
          )}
        </Button>
      </form>

      <div className="flex gap-3 rounded-control border border-separator bg-bg-elevated p-4">
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-tint-accent text-accent-text"
        >
          <Mail className="size-4" strokeWidth={2} />
        </span>
        <div className="flex flex-col gap-0.5">
          <p className="text-headline text-label">First time here?</p>
          <p className="text-callout text-label-secondary">
            Open the invitation link you were sent to choose your password.
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
