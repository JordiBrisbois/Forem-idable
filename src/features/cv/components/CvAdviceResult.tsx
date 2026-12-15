"use client";

import { useState } from "react";
import { Check, Copy, Lightbulb, Sparkles, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import type { CvAdviceResult } from "../types";

const MATCH_LABELS = {
  strong: { label: "Bonne correspondance", variant: "success" as const },
  partial: { label: "Correspondance partielle", variant: "warning" as const },
  weak: { label: "Correspondance faible", variant: "outline" as const },
};

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Copié.");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Copie impossible.");
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="xs"
      className="h-7 gap-1 text-xs"
      onClick={() => void copy()}
      aria-label={label}
    >
      {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
      {copied ? "Copié" : "Copier"}
    </Button>
  );
}

export function CvAdviceResultView({
  advice,
  cached,
}: {
  advice: CvAdviceResult;
  cached: boolean;
}) {
  const match = MATCH_LABELS[advice.matchLevel];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge variant={match.variant}>{match.label}</Badge>
        {cached ? (
          <span className="text-xs text-muted-foreground">
            Analyse déjà effectuée pour ce CV et cette offre.
          </span>
        ) : null}
      </div>

      <p className="text-sm leading-6 text-foreground">{advice.summary}</p>

      <div className="grid gap-4 md:grid-cols-2">
        {advice.strengths.length > 0 ? (
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <Sparkles className="size-4 text-primary" />
              Points forts
            </h3>
            <ul className="space-y-2">
              {advice.strengths.map((item) => (
                <li key={`${item.label}-${item.evidence}`} className="rounded-lg bg-muted/40 p-2.5">
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{item.evidence}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {advice.gaps.length > 0 ? (
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <TriangleAlert className="size-4 text-amber-600" />
              Écarts à travailler
            </h3>
            <ul className="space-y-2">
              {advice.gaps.map((item) => (
                <li
                  key={`${item.label}-${item.advice}`}
                  className="rounded-lg bg-amber-500/10 p-2.5"
                >
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{item.advice}</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      {advice.missingKeywords.length > 0 ? (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Mots-clés de l&apos;offre absents du CV</h3>
          <div className="flex flex-wrap gap-1.5">
            {advice.missingKeywords.map((keyword) => (
              <Badge key={keyword} variant="outline">
                {keyword}
              </Badge>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            À n&apos;ajouter que si vous maîtrisez réellement la compétence.
          </p>
        </section>
      ) : null}

      {advice.bulletRewrites.length > 0 ? (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold">Réécritures proposées</h3>
          {advice.bulletRewrites.map((rewrite, index) => (
            <div key={`${rewrite.before}-${index}`} className="rounded-xl border border-border/60">
              <div className="border-b border-border/60 p-3 text-xs text-muted-foreground line-through">
                {rewrite.before}
              </div>
              <div className="flex items-start justify-between gap-2 p-3">
                <p className="text-sm">{rewrite.after}</p>
                <CopyButton text={rewrite.after} label="Copier la réécriture" />
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {advice.advice.length > 0 ? (
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <Lightbulb className="size-4 text-primary" />
            Conseils
          </h3>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {advice.advice.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {advice.coverLetter ? (
        <>
          <Separator />
          <Collapsible>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Message / lettre de motivation</h3>
              <div className="flex items-center gap-1">
                <CopyButton text={advice.coverLetter} label="Copier la lettre" />
                <CollapsibleTrigger asChild>
                  <Button type="button" variant="ghost" size="xs" className="h-7 text-xs">
                    Afficher
                  </Button>
                </CollapsibleTrigger>
              </div>
            </div>
            <CollapsibleContent className="mt-2 whitespace-pre-wrap rounded-xl bg-muted/40 p-3 text-sm">
              {advice.coverLetter}
            </CollapsibleContent>
          </Collapsible>
        </>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Suggestions générées à partir du CV et de l&apos;offre. Vérifiez chaque élément avant de
        l&apos;intégrer ; l&apos;IA ne vérifie ni vos diplômes ni les prérequis réglementaires.
      </p>
    </div>
  );
}
