"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Fingerprint, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/components/auth/AuthProvider";
import { ForgotPasswordDialog } from "@/components/auth/ForgotPasswordDialog";
import { TwoFactorChallenge } from "@/components/auth/TwoFactorChallenge";
import { authClient } from "@/lib/auth-client";
import { canCoach } from "@/lib/authz";
import { runtimeConfig } from "@/config/runtime";
import { toast } from "sonner";

type AuthMode = "signin" | "signup";

interface AuthFlowProps {
  initialMode?: AuthMode;
  onModeChange?: (mode: AuthMode) => void;
  onDone?: () => void;
  /** Hide the heading when the parent dialog already provides one. */
  compact?: boolean;
}

/**
 * The single sign-in / sign-up surface.
 *
 * Passkeys come first when the browser supports them (they are phishing-resistant
 * and faster), password second, and the 2FA challenge replaces the form once the
 * password step succeeds. The same component powers the sidebar dialog and the
 * account settings panel, so the two cannot drift apart again.
 */
export function AuthFlow({ initialMode = "signin", onModeChange, onDone, compact }: AuthFlowProps) {
  const router = useRouter();
  const { refresh } = useAuth();
  const registrationEnabled = runtimeConfig.features.publicRegistration;

  const [mode, setMode] = useState<AuthMode>(
    initialMode === "signup" && !registrationEnabled ? "signin" : initialMode,
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPasskeyBusy, setIsPasskeyBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [twoFactorMethods, setTwoFactorMethods] = useState<string[] | null>(null);
  const [isForgotOpen, setIsForgotOpen] = useState(false);
  const [passkeySupported, setPasskeySupported] = useState(false);

  useEffect(() => {
    // WebAuthn is browser-only; render the password form first and promote the
    // passkey button once support is known. The microtask avoids a synchronous
    // state write inside the effect.
    const frame = requestAnimationFrame(() => {
      setPasskeySupported(
        typeof window !== "undefined" && typeof window.PublicKeyCredential !== "undefined",
      );
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const switchMode = (next: AuthMode) => {
    if (next === "signup" && !registrationEnabled) return;
    setMode(next);
    onModeChange?.(next);
    setError(null);
    setPassword("");
    setConfirmPassword("");
  };

  const finish = async () => {
    const me = (await fetch("/api/auth/me", { cache: "no-store" })
      .then((response) => response.json())
      .catch(() => null)) as {
      user?: { role?: string; mfaMethod?: string };
    } | null;

    await refresh();
    onDone?.();

    const isStaff = canCoach(me?.user?.role as Parameters<typeof canCoach>[0]);
    const method = me?.user?.mfaMethod;
    if (isStaff && (!method || method === "password")) {
      toast.warning("Ajoutez une passkey ou activez la double authentification.");
      router.push("/account#securite");
      return;
    }

    router.refresh();
  };

  const submitPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (mode === "signup" && password !== confirmPassword) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload =
        mode === "signin" ? { email, password } : { email, password, firstName, lastName };

      const response = await fetch(`/api/auth/${mode === "signin" ? "login" : "register"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        error?: string;
        twoFactorRedirect?: boolean;
        twoFactorMethods?: string[];
        user?: { twoFactorEnabled?: boolean };
      };

      if (data.twoFactorRedirect) {
        setTwoFactorMethods(data.twoFactorMethods ?? ["totp"]);
        return;
      }

      if (!response.ok || !data.user) {
        setError(data.error || "Connexion impossible.");
        return;
      }

      await finish();
    } catch {
      setError("Connexion impossible. Réessayez.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitPasskey = async () => {
    setError(null);
    setIsPasskeyBusy(true);
    try {
      const { error: passkeyError } = await authClient.signIn.passkey();
      if (passkeyError) {
        // Cancelling the browser prompt is not an error worth shouting about.
        if (!/cancel|abort/i.test(passkeyError.message ?? "")) {
          setError("Cette clé d'accès n'a pas pu vous connecter.");
        }
        return;
      }

      await finish();
    } catch {
      setError("Connexion par clé d'accès impossible.");
    } finally {
      setIsPasskeyBusy(false);
    }
  };

  const emailValid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());
  const canSubmit =
    !isSubmitting &&
    emailValid &&
    password.length >= 8 &&
    (mode === "signin" ||
      (firstName.trim().length > 0 &&
        lastName.trim().length > 0 &&
        confirmPassword.length >= 8 &&
        password === confirmPassword));

  if (twoFactorMethods) {
    return (
      <TwoFactorChallenge
        methods={twoFactorMethods}
        email={email}
        onCancel={() => {
          setTwoFactorMethods(null);
          setPassword("");
        }}
        onVerified={() => finish()}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {!compact ? (
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold tracking-tight">
            {mode === "signin" ? "Connexion" : "Créer un compte"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {mode === "signin"
              ? "Accédez à vos candidatures, votre historique et vos alertes."
              : "Quelques secondes suffisent pour conserver vos recherches et suivre vos candidatures."}
          </p>
        </div>
      ) : null}

      {mode === "signin" && passkeySupported ? (
        <>
          <Button
            type="button"
            className="h-11 w-full"
            onClick={() => void submitPasskey()}
            disabled={isPasskeyBusy || isSubmitting}
          >
            {isPasskeyBusy ? (
              <Loader2 data-icon="inline-start" className="animate-spin" />
            ) : (
              <Fingerprint data-icon="inline-start" />
            )}
            Se connecter avec une clé d&apos;accès
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            Touch ID, Windows Hello ou clé de sécurité. Sans clé enregistrée, utilisez votre mot de
            passe ci-dessous.
          </p>
          <div className="flex items-center gap-3">
            <Separator className="flex-1" />
            <span className="text-xs uppercase tracking-wide text-muted-foreground">
              ou avec votre mot de passe
            </span>
            <Separator className="flex-1" />
          </div>
        </>
      ) : null}

      <form className="flex flex-col gap-3" onSubmit={(event) => void submitPassword(event)}>
        {mode === "signup" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="auth-first-name">Prénom</Label>
              <Input
                id="auth-first-name"
                name="given-name"
                autoComplete="given-name"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="auth-last-name">Nom</Label>
              <Input
                id="auth-last-name"
                name="family-name"
                autoComplete="family-name"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                required
              />
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="auth-email">Adresse email</Label>
          <Input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="username"
            inputMode="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="vous@example.com"
            required
            autoFocus
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="auth-password">Mot de passe</Label>
            {mode === "signin" && runtimeConfig.auth.passwordResetEnabled ? (
              <button
                type="button"
                className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                onClick={() => setIsForgotOpen(true)}
              >
                Mot de passe oublié ?
              </button>
            ) : null}
          </div>
          <div className="relative">
            <Input
              id="auth-password"
              name={mode === "signin" ? "current-password" : "new-password"}
              type={showPassword ? "text" : "password"}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="8 caractères minimum"
              required
              minLength={8}
              className="pr-10"
            />
            <button
              type="button"
              className="absolute inset-y-0 right-2 flex items-center text-muted-foreground hover:text-foreground"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        {mode === "signup" ? (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="auth-confirm-password">Confirmer le mot de passe</Label>
            <Input
              id="auth-confirm-password"
              name="new-password-confirmation"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              minLength={8}
            />
          </div>
        ) : null}

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <Button type="submit" className="h-11 w-full" disabled={!canSubmit}>
          {isSubmitting ? <Loader2 data-icon="inline-start" className="animate-spin" /> : null}
          {mode === "signin" ? "Se connecter" : "Créer mon compte"}
        </Button>
      </form>

      {registrationEnabled ? (
        <p className="text-center text-sm text-muted-foreground">
          {mode === "signin" ? "Pas encore de compte ?" : "Vous avez déjà un compte ?"}{" "}
          <button
            type="button"
            className="font-medium text-foreground underline-offset-2 hover:underline"
            onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}
          >
            {mode === "signin" ? "Créer un compte" : "Se connecter"}
          </button>
        </p>
      ) : null}

      <ForgotPasswordDialog open={isForgotOpen} onOpenChange={setIsForgotOpen} />
    </div>
  );
}
