"use client";

import { useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface OfferFeedbackProps {
  offerId: string;
  className?: string;
  isAuthenticated?: boolean;
  onRequireAuth?: () => void;
}

type Verdict = "relevant" | "irrelevant";

/** Two lightweight relevance votes; the API upserts one verdict per offer. */
export function OfferFeedback({
  offerId,
  className,
  isAuthenticated = true,
  onRequireAuth,
}: OfferFeedbackProps) {
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const vote = async (next: Verdict) => {
    if (isSaving) return;
    if (!isAuthenticated) {
      onRequireAuth?.();
      if (!onRequireAuth) toast.error("Connectez-vous pour donner votre avis.");
      return;
    }
    setIsSaving(true);
    try {
      const response = await fetch("/api/offers/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerId, verdict: next }),
      });

      if (response.status === 401) {
        toast.error("Connectez-vous pour donner votre avis.");
        return;
      }
      if (!response.ok) {
        toast.error("Avis non enregistré.");
        return;
      }

      setVerdict(next);
      toast.success("Merci, avis enregistré.");
    } catch {
      toast.error("Avis non enregistré.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={cn("size-6 text-muted-foreground", verdict === "relevant" && "text-primary")}
        aria-label="Offre pertinente"
        aria-pressed={verdict === "relevant"}
        disabled={isSaving}
        onClick={(event) => {
          event.stopPropagation();
          void vote("relevant");
        }}
      >
        <ThumbsUp className="size-3.5" aria-hidden />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className={cn(
          "size-6 text-muted-foreground",
          verdict === "irrelevant" && "text-destructive"
        )}
        aria-label="Offre non pertinente"
        aria-pressed={verdict === "irrelevant"}
        disabled={isSaving}
        onClick={(event) => {
          event.stopPropagation();
          void vote("irrelevant");
        }}
      >
        <ThumbsDown className="size-3.5" aria-hidden />
      </Button>
    </span>
  );
}
