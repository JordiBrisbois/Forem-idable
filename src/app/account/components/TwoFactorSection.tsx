"use client";

import { useState } from "react";
import QRCode from "react-qr-code";
import { CheckCircle2, Copy, ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/components/auth/AuthProvider";
import { canCoach, isBeneficiary } from "@/lib/authz";
import { toast } from "sonner";
import type { UserRole } from "@/types/auth";

interface Enrollment {
  totpURI: string;
  backupCodes: string[];
}

function extractSecret(uri: string): string | null {
  try {
    return new URL(uri).searchParams.get("secret");
  } catch {
    return null;
  }
}

/**
 * Enrolment and removal of the second factor.
 *
 * TOTP first (works without email quota), backup codes shown once, and removal
 * refused for staff roles in the UI — the server enforces the same rule.
 */
export function TwoFactorSection() {
  const { user, refresh } = useAuth();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [showDisable, setShowDisable] = useState(false);

  if (!user) return null;

  const isStaff = canCoach(user.role);
  const enabled = Boolean(user.twoFactorEnabled);
  const hasPasskey = Boolean(user.hasPasskey);

  const startEnrollment = async () => {
    if (!password) {
      toast.error("Saisissez votre mot de passe.");
      return;
    }

    setIsBusy(true);
    try {
      const response = await fetch("/api/auth/two-factor/enable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, method: "totp" }),
      });

      if (!response.ok) {
        toast.error("Activation impossible. Vérifiez votre mot de passe.");
        return;
      }

      const data = (await response.json()) as Enrollment;
      setEnrollment({ totpURI: data.totpURI, backupCodes: data.backupCodes ?? [] });
      setPassword("");
    } catch {
      toast.error("Activation impossible.");
    } finally {
      setIsBusy(false);
    }
  };

  const confirmEnrollment = async () => {
    setIsBusy(true);
    try {
      const response = await fetch("/api/auth/two-factor/verify-totp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });

      if (!response.ok) {
        toast.error("Code invalide. Réessayez.");
        return;
      }

      toast.success("Double authentification activée.");
      setEnrollment(null);
      setCode("");
      await refresh();
    } catch {
      toast.error("Vérification impossible.");
    } finally {
      setIsBusy(false);
    }
  };

  const forgetDevices = async () => {
    setIsBusy(true);
    try {
      const response = await fetch("/api/account/trusted-devices/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!response.ok) {
        toast.error("Révocation impossible.");
        return;
      }
      toast.success("Appareils de confiance oubliés.");
    } catch {
      toast.error("Révocation impossible.");
    } finally {
      setIsBusy(false);
    }
  };

  const disable = async () => {
    setIsBusy(true);
    try {
      const response = await fetch("/api/auth/two-factor/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (!response.ok) {
        toast.error("Désactivation impossible. Vérifiez votre mot de passe.");
        return;
      }

      toast.success("Double authentification désactivée.");
      setShowDisable(false);
      setPassword("");
      await refresh();
    } catch {
      toast.error("Désactivation impossible.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Card id="securite" className="scroll-mt-24 shadow-sm">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-1">
            <CardTitle className="flex items-center gap-2 text-xl">
              <ShieldCheck className="size-5 text-muted-foreground" aria-hidden />
              Double authentification
            </CardTitle>
            <CardDescription>
              Un code supplémentaire à la connexion, ou une passkey enregistrée.
              {isStaff
                ? " Une passkey ou la 2FA est obligatoire pour les comptes coach et administrateur."
                : " Fortement recommandée, facultative pour votre compte."}
            </CardDescription>
          </div>
          <Badge variant={enabled || hasPasskey ? "default" : "outline"}>
            {enabled ? "TOTP activée" : hasPasskey ? "Passkey active" : "Non configurée"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {enabled ? (
          <div className="flex flex-col gap-3">
            <p className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="size-4" aria-hidden />
              Votre compte demande un code à chaque connexion.
            </p>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-fit px-0"
              onClick={() => void forgetDevices()}
              disabled={isBusy}
            >
              Oublier les appareils de confiance
            </Button>

            {isStaff ? (
              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                La désactivation est refusée aux rôles coach et administrateur. Un administrateur
                peut réinitialiser votre 2FA en cas de perte de l&apos;appareil.
              </p>
            ) : showDisable ? (
              <div className="flex flex-col gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                <Label htmlFor="two-factor-disable-password">Mot de passe du compte</Label>
                <Input
                  id="two-factor-disable-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                />
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => void disable()}
                    disabled={isBusy || !password}
                  >
                    Confirmer la désactivation
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setShowDisable(false)}>
                    Annuler
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="w-fit"
                onClick={() => setShowDisable(true)}
              >
                Désactiver la double authentification
              </Button>
            )}
          </div>
        ) : enrollment ? (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-5">
              <div className="w-fit rounded-xl bg-white p-3">
                <QRCode value={enrollment.totpURI} size={148} />
              </div>
              <div className="flex flex-col gap-2 text-sm">
                <p className="font-medium">1. Scannez ce QR code</p>
                <p className="text-muted-foreground">
                  avec votre application d&apos;authentification (Google Authenticator, 1Password,
                  Aegis…).
                </p>
                {extractSecret(enrollment.totpURI) ? (
                  <p className="break-all text-xs text-muted-foreground">
                    Ou saisissez la clé : <code>{extractSecret(enrollment.totpURI)}</code>
                  </p>
                ) : null}
                <p className="font-medium">2. Saisissez le code affiché</p>
                <div className="flex flex-wrap items-end gap-2">
                  <Input
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="123456"
                    className="w-32"
                  />
                  <Button
                    type="button"
                    onClick={() => void confirmEnrollment()}
                    disabled={isBusy || code.trim().length < 6}
                  >
                    Activer
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setEnrollment(null)}>
                    Annuler
                  </Button>
                </div>
              </div>
            </div>

            {enrollment.backupCodes.length > 0 ? (
              <div className="flex flex-col gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
                <p className="text-sm font-medium">Codes de secours — affichés une seule fois</p>
                <p className="text-xs text-muted-foreground">
                  Conservez-les hors ligne. Ils remplacent le code de l&apos;application si vous
                  perdez votre téléphone.
                </p>
                <div className="grid grid-cols-2 gap-1 font-mono text-xs sm:grid-cols-3">
                  {enrollment.backupCodes.map((backup) => (
                    <span key={backup}>{backup}</span>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-fit"
                  onClick={() => {
                    void navigator.clipboard.writeText(enrollment.backupCodes.join("\n"));
                    toast.success("Codes copiés.");
                  }}
                >
                  <Copy data-icon="inline-start" />
                  Copier les codes
                </Button>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">
              Activez la double authentification avec une application d&apos;authentification. Des
              codes de secours vous seront fournis.
            </p>
            <div className="flex flex-col gap-2 sm:max-w-sm">
              <Label htmlFor="two-factor-enable-password">Mot de passe du compte</Label>
              <Input
                id="two-factor-enable-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
              />
            </div>
            <Button
              type="button"
              className="w-fit"
              onClick={() => void startEnrollment()}
              disabled={isBusy || !password}
            >
              Activer la double authentification
            </Button>
          </div>
        )}

        {isStaff && hasPasskey && !enabled ? (
          <p className="rounded-lg border border-border/60 bg-muted/30 p-3 text-xs text-muted-foreground">
            Votre passkey satisfait la double authentification. Activez aussi la 2FA si vous voulez
            une méthode de secours sans appareil.
          </p>
        ) : null}

        {isStaff && !enabled && !hasPasskey ? (
          <p className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-800 dark:text-amber-300">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            Ajoutez une passkey (section Clés d&apos;accès) ou activez la 2FA ci-dessus. Sans
            l&apos;un des deux, les pages et API coach/administration refusent l&apos;accès.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

/** Kept for callers that need the role label; the section itself handles the rest. */
export function twoFactorLabel(role: UserRole): string {
  return isBeneficiary(role) ? "Facultative" : "Obligatoire";
}
