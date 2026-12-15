"use client";

import { useState } from "react";
import { KeyRound, Mail, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

type Method = "totp" | "otp" | "backup";

const ENDPOINTS: Record<Method, string> = {
  totp: "/api/auth/two-factor/verify-totp",
  otp: "/api/auth/two-factor/verify-otp",
  backup: "/api/auth/two-factor/verify-backup-code",
};

/**
 * Second-factor step shown after a password login when 2FA is enabled.
 *
 * TOTP is the default; email OTP is offered only when the account has it, and
 * backup codes are the last resort if the authenticator is lost.
 */
export function TwoFactorChallenge({
  methods,
  email,
  onVerified,
  onCancel,
}: {
  methods: string[];
  email?: string;
  onVerified: () => Promise<void> | void;
  onCancel?: () => void;
}) {
  const [method, setMethod] = useState<Method>(methods.includes("totp") ? "totp" : "otp");
  const [code, setCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasSentEmail, setHasSentEmail] = useState(false);
  const [trustDevice, setTrustDevice] = useState(false);
  const [showBackup, setShowBackup] = useState(false);

  const sendEmailCode = async () => {
    try {
      const response = await fetch("/api/auth/two-factor/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!response.ok) {
        toast.error("Impossible d'envoyer le code par email.");
        return;
      }
      setHasSentEmail(true);
      setMethod("otp");
      toast.success(`Code envoyé${email ? ` à ${email}` : ""}.`);
    } catch {
      toast.error("Impossible d'envoyer le code par email.");
    }
  };

  const verify = async () => {
    const cleaned = code.trim();
    if (!cleaned) {
      toast.error("Saisissez le code.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(ENDPOINTS[method], {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: cleaned, trustDevice }),
      });

      if (!response.ok) {
        toast.error(
          method === "backup"
            ? "Code de secours invalide ou déjà utilisé."
            : "Code invalide ou expiré.",
        );
        return;
      }

      await onVerified();
    } catch {
      toast.error("Vérification impossible.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <ShieldCheck className="size-4 text-primary" aria-hidden />
        Vérification en deux étapes
      </div>

      <p className="text-sm text-muted-foreground">
        {showBackup
          ? "Saisissez l'un de vos codes de secours."
          : method === "otp"
            ? hasSentEmail
              ? "Saisissez le code reçu par email."
              : "Recevez un code à usage unique par email."
            : "Saisissez le code à 6 chiffres de votre application d'authentification."}
      </p>

      {showBackup || method !== "otp" || hasSentEmail ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="two-factor-code">
            {showBackup ? "Code de secours" : "Code de vérification"}
          </Label>
          <Input
            id="two-factor-code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            autoComplete="one-time-code"
            inputMode={showBackup ? "text" : "numeric"}
            placeholder={showBackup ? "XXXXX-XXXXX" : "123456"}
            onKeyDown={(event) => {
              if (event.key === "Enter") void verify();
            }}
          />
        </div>
      ) : null}

      <div className="flex items-start gap-2">
        <Checkbox
          id="trust-device"
          checked={trustDevice}
          onCheckedChange={(value) => setTrustDevice(value === true)}
        />
        <Label
          htmlFor="trust-device"
          className="text-xs font-normal leading-5 text-muted-foreground"
        >
          Se souvenir de cet appareil pendant 14 jours. À éviter sur un ordinateur partagé.
        </Label>
      </div>

      <div className="flex flex-wrap gap-2">
        {!showBackup ? (
          <Button type="button" onClick={() => void verify()} disabled={isSubmitting}>
            Vérifier
          </Button>
        ) : (
          <Button type="button" onClick={() => void verify()} disabled={isSubmitting}>
            Utiliser ce code
          </Button>
        )}

        {methods.includes("otp") && !hasSentEmail && !showBackup ? (
          <Button type="button" variant="outline" onClick={() => void sendEmailCode()}>
            <Mail data-icon="inline-start" />
            Recevoir un code par email
          </Button>
        ) : null}

        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setShowBackup((value) => !value);
            setCode("");
          }}
        >
          <KeyRound data-icon="inline-start" />
          {showBackup ? "Revenir au code" : "Code de secours"}
        </Button>
      </div>

      {onCancel ? (
        <Button type="button" variant="link" className="w-fit px-0" onClick={onCancel}>
          Annuler
        </Button>
      ) : null}
    </div>
  );
}
