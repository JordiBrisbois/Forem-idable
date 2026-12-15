"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import Script from "next/script";
import { runtimeConfig } from "@/config/runtime";
import { Button } from "@/components/ui/button";
import {
  setAnalyticsConsentChoice,
  useAnalyticsConsentChoice,
} from "@/features/consent/analyticsConsent";

interface AnalyticsConsentProps {
  analyticsEnabled: boolean;
  analyticsWebsiteId: string;
  analyticsScriptUrl: string;
  analyticsProviderName: string;
}

function subscribeHydration() {
  return () => {};
}

export function AnalyticsConsent({
  analyticsEnabled,
  analyticsWebsiteId,
  analyticsScriptUrl,
  analyticsProviderName,
}: AnalyticsConsentProps) {
  const effectiveChoice = useAnalyticsConsentChoice();
  const isHydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  );

  const shouldShowBanner = isHydrated && analyticsEnabled && effectiveChoice === null;
  const shouldLoadAnalytics =
    isHydrated &&
    analyticsEnabled &&
    effectiveChoice === "accepted" &&
    analyticsWebsiteId.length > 0 &&
    analyticsScriptUrl.length > 0;

  const handleAccept = () => {
    setAnalyticsConsentChoice("accepted");
  };

  const handleReject = () => {
    setAnalyticsConsentChoice("rejected");
  };

  return (
    <>
      {shouldLoadAnalytics ? (
        <Script
          src={analyticsScriptUrl}
          data-website-id={analyticsWebsiteId}
          strategy="afterInteractive"
        />
      ) : null}

      {shouldShowBanner ? (
        <section
          role="dialog"
          aria-live="polite"
          aria-label="Consentement des statistiques"
          className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-3xl rounded-xl border bg-card/95 p-4 shadow-2xl backdrop-blur supports-[backdrop-filter]:bg-card/85"
        >
          <div className="space-y-2">
            <p className="text-sm leading-relaxed text-card-foreground">
              {runtimeConfig.app.name} enregistre dans votre navigateur ce qui est nécessaire à son
              fonctionnement : préférences d&apos;interface et choix de consentement. Si vous vous
              connectez, vos candidatures et votre historique de recherche sont liés à votre compte.
            </p>
            <p className="text-sm leading-relaxed text-card-foreground">
              La mesure d&apos;audience via {analyticsProviderName} est facultative et anonyme.
              L&apos;accepter nous aide à améliorer l&apos;expérience ; la refuser n&apos;enlève
              aucune fonctionnalité.
            </p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="default" onClick={handleAccept}>
              Accepter
            </Button>
            <Button type="button" variant="outline" onClick={handleReject}>
              Refuser
            </Button>
            <Button asChild type="button" variant="ghost">
              <Link href="/privacy">En savoir plus</Link>
            </Button>
          </div>
        </section>
      ) : null}
    </>
  );
}
