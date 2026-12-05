"use client";

import { useState } from "react";
import { FileUp, Sparkles } from "lucide-react";
import { AuthRequiredDialog } from "@/components/auth/AuthRequiredDialog";
import { useAuth } from "@/components/auth/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useCvAdvisor } from "../hooks/useCvAdvisor";
import { CvAdviceSheet } from "./CvAdviceSheet";

/** Entry point on the offer page: opens the CV coach side panel. */
export function OfferCvAdvice({ offerId }: { offerId: string }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const advisor = useCvAdvisor(offerId, Boolean(user));
  const isUnavailable = advisor.status !== null && !advisor.status.configured;

  const start = () => {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    setOpen(true);
  };

  return (
    <>
      <Card className="border-primary/25 bg-primary/[0.03] shadow-sm">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <FileUp className="size-5" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold">Conseil CV pour cette offre</h2>
                <Badge variant="secondary" className="text-[10px]">
                  Bêta
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Points forts, écarts, mots-clés et réécritures ciblées — sans inventer
                d&apos;expérience.
              </p>
              {advisor.status?.configured ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {advisor.status.quota.daily.remaining} analyse
                  {advisor.status.quota.daily.remaining > 1 ? "s" : ""} restante
                  {advisor.status.quota.daily.remaining > 1 ? "s" : ""} aujourd&apos;hui.
                </p>
              ) : null}
            </div>
          </div>

          <Button
            onClick={start}
            disabled={isUnavailable}
            className="shrink-0 gap-2 self-start sm:self-auto"
          >
            <Sparkles className="size-4" />
            {isUnavailable ? "Bientôt disponible" : "Analyser mon CV"}
          </Button>
        </CardContent>
      </Card>

      <CvAdviceSheet advisor={advisor} open={open} onOpenChange={setOpen} />

      <AuthRequiredDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        title="Connexion requise"
        description="Connectez-vous pour analyser votre CV et conserver vos analyses."
        onSuccess={() => {
          setAuthOpen(false);
          setOpen(true);
        }}
      />
    </>
  );
}
