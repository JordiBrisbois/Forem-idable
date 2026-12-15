"use client";

import { Check, ShieldQuestion, X } from "lucide-react";
import { runtimeConfig } from "@/config/runtime";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  setAnalyticsConsentChoice,
  useAnalyticsConsentChoice,
} from "@/features/consent/analyticsConsent";

const STATUS_COPY = {
  accepted: {
    label: "Activée",
    description: "La mesure d'audience anonyme est active.",
    className: "text-emerald-700 dark:text-emerald-300",
  },
  rejected: {
    label: "Désactivée",
    description: "Aucune mesure d'audience n'est chargée.",
    className: "text-muted-foreground",
  },
  null: {
    label: "Non définie",
    description: "Le bandeau de choix s'affiche tant qu'aucun choix n'est fait.",
    className: "text-amber-700 dark:text-amber-300",
  },
} as const;

export function PrivacyConsentControls() {
  const analyticsConsent = useAnalyticsConsentChoice();
  const providerName = runtimeConfig.analytics.providerName;
  const status = STATUS_COPY[analyticsConsent ?? "null"];

  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-muted/20 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">Mesure d&apos;audience ({providerName})</p>
          <p className="text-xs text-muted-foreground">{status.description}</p>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
            status.className,
          )}
        >
          {analyticsConsent === "accepted" ? (
            <Check className="size-3" />
          ) : analyticsConsent === "rejected" ? (
            <X className="size-3" />
          ) : (
            <ShieldQuestion className="size-3" />
          )}
          {status.label}
        </span>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Choix de consentement">
        <Button
          type="button"
          size="sm"
          variant={analyticsConsent === "accepted" ? "default" : "outline"}
          aria-pressed={analyticsConsent === "accepted"}
          onClick={() => setAnalyticsConsentChoice("accepted")}
        >
          Autoriser
        </Button>
        <Button
          type="button"
          size="sm"
          variant={analyticsConsent === "rejected" ? "default" : "outline"}
          aria-pressed={analyticsConsent === "rejected"}
          onClick={() => setAnalyticsConsentChoice("rejected")}
        >
          Refuser
        </Button>
      </div>
    </div>
  );
}
