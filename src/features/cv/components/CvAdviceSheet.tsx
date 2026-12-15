"use client";

import { useRef, useState } from "react";
import { FileText, Loader2, Sparkles, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Sheet, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import {
  SheetPanel,
  SheetPanelBody,
  SheetPanelHeader,
  SheetPanelSection,
} from "@/components/ui/sheet-panel";
import { CvAdviceResultView } from "./CvAdviceResult";
import type { useCvAdvisor } from "../hooks/useCvAdvisor";

type Advisor = ReturnType<typeof useCvAdvisor>;

interface CvAdviceSheetProps {
  advisor: Advisor;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("fr-BE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function CvAdviceSheet({ advisor, open, onOpenChange }: CvAdviceSheetProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [consent, setConsent] = useState(false);
  const [includeLetter, setIncludeLetter] = useState(false);

  const status = advisor.status;
  const profiles = status?.profiles ?? [];
  const profile = profiles.find((item) => item.id === advisor.selectedProfileId) ?? null;
  const quota = status?.quota;
  const canAnalyze =
    Boolean(profile) &&
    status?.configured === true &&
    !advisor.isAnalyzing &&
    (quota?.daily.remaining ?? 0) > 0 &&
    (quota?.monthly.remaining ?? 0) > 0;

  const saveProfile = async () => {
    if (!file || !consent) return;
    const saved = await advisor.upload(file, consent, label.trim() || "Mon CV");
    if (saved) {
      toast.success("CV enregistré. Il sera réutilisé pour les prochaines offres.");
      setFile(null);
      setLabel("");
      setShowUpload(false);
      setConsent(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetPanel size="xl">
        <SheetPanelHeader>
          <SheetTitle className="flex items-center gap-2 pr-8 text-lg">
            <Sparkles className="size-5 text-primary" />
            Conseil CV pour cette offre
          </SheetTitle>
          <SheetDescription>
            Un retour concret sur votre CV, adapté à cette annonce. Votre PDF n&apos;est pas
            conservé : seul le texte extrait l&apos;est, jusqu&apos;à suppression.
          </SheetDescription>
        </SheetPanelHeader>

        <SheetPanelBody className="space-y-4">
          {advisor.isLoadingStatus && !status ? (
            <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Chargement…
            </div>
          ) : null}

          {status && !status.configured ? (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
              Le conseil CV n&apos;est pas encore activé sur cette instance.
            </div>
          ) : null}

          {advisor.error ? (
            <div
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
            >
              {advisor.error}
            </div>
          ) : null}

          {status?.configured ? (
            <>
              <SheetPanelSection
                title="Votre CV"
                description="Jusqu'à 5 CV par compte. Le CV par défaut est présélectionné."
              >
                {profiles.length > 0 ? (
                  <div className="flex flex-col gap-3">
                    <Select
                      value={profile ? String(profile.id) : ""}
                      onValueChange={(value) => advisor.selectProfile(Number(value))}
                    >
                      <SelectTrigger aria-label="CV à utiliser">
                        <SelectValue placeholder="Choisir un CV" />
                      </SelectTrigger>
                      <SelectContent>
                        {profiles.map((item) => (
                          <SelectItem key={item.id} value={String(item.id)}>
                            {item.label}
                            {item.isDefault ? " (par défaut)" : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    {profile ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText className="size-4 shrink-0 text-muted-foreground" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{profile.label}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {profile.fileName} ·{" "}
                              {profile.pages > 0
                                ? `${profile.pages} page${profile.pages > 1 ? "s" : ""} · `
                                : ""}
                              {formatDate(profile.updatedAt)}
                              {profile.isDefault ? " · par défaut" : ""}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label="Supprimer mon CV"
                                disabled={advisor.isUploading}
                              >
                                <Trash2 className="size-4 text-destructive" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Supprimer ce CV ?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Le texte de ce CV et ses conseils seront supprimés. Cette action
                                  est définitive.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Annuler</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() =>
                                    void advisor.remove(profile.id).then((ok) => {
                                      if (ok) toast.success("CV supprimé.");
                                    })
                                  }
                                >
                                  Supprimer
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                    ) : null}

                    {profiles.length < 5 ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-fit"
                        onClick={() => setShowUpload(true)}
                        disabled={advisor.isUploading}
                      >
                        <Upload className="size-3.5" />
                        Ajouter un CV
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                {!profile || showUpload ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-6 text-center transition-colors hover:bg-muted/40"
                      onClick={() => inputRef.current?.click()}
                    >
                      <Upload className="size-5 text-muted-foreground" />
                      <span className="text-sm font-medium">
                        {file ? file.name : "Déposer ou choisir un PDF"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        10 Mo max, 8 pages, PDF avec texte sélectionnable.
                      </span>
                    </button>

                    <div className="space-y-1">
                      <Label htmlFor="cv-label">Nom du CV</Label>
                      <Input
                        id="cv-label"
                        value={label}
                        onChange={(event) => setLabel(event.target.value)}
                        placeholder="Ex. DevOps junior"
                        maxLength={60}
                      />
                    </div>

                    <label className="flex items-start gap-2 text-xs text-muted-foreground">
                      <Checkbox
                        checked={consent}
                        onCheckedChange={(checked) => setConsent(checked === true)}
                        className="mt-0.5"
                      />
                      <span>
                        J&apos;accepte que mon CV soit analysé par le prestataire d&apos;IA de cette
                        instance. Je peux supprimer mon CV à tout moment.
                      </span>
                    </label>

                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void saveProfile()}
                      disabled={!file || !consent || advisor.isUploading}
                    >
                      {advisor.isUploading ? <Loader2 className="size-4 animate-spin" /> : null}
                      Enregistrer mon CV
                    </Button>
                  </div>
                ) : null}

                <input
                  ref={inputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="sr-only"
                  aria-label="Choisir un CV au format PDF"
                  onChange={(event) => {
                    setFile(event.target.files?.[0] ?? null);
                    setShowUpload(true);
                    setConsent(false);
                  }}
                />
              </SheetPanelSection>

              {profile ? (
                <SheetPanelSection
                  title="Analyser pour cette offre"
                  description="Le CV est confronté au titre, au métier et à la description de l'annonce."
                >
                  <div className="flex items-start gap-2">
                    <Checkbox
                      id="cv-include-letter"
                      checked={includeLetter}
                      onCheckedChange={(checked) => {
                        setIncludeLetter(checked === true);
                        advisor.clearAdvice();
                      }}
                    />
                    <Label htmlFor="cv-include-letter" className="text-sm font-normal leading-5">
                      Inclure un message / lettre de motivation court
                      <span className="block text-xs text-muted-foreground">
                        Optionnel : souvent moins utile via une agence, qui peut reformater la
                        candidature.
                      </span>
                    </Label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="outline">
                        {quota?.daily.remaining ?? 0} analyse
                        {(quota?.daily.remaining ?? 0) > 1 ? "s" : ""} aujourd&apos;hui
                      </Badge>
                      <Badge variant="outline">{quota?.monthly.remaining ?? 0} ce mois</Badge>
                      {quota?.source ? <Badge variant="secondary">{quota.source}</Badge> : null}
                    </div>
                    <Button
                      type="button"
                      onClick={() =>
                        void advisor.analyze(includeLetter).then((ok) => {
                          if (!ok) return;
                          toast.success("Conseil CV généré.");
                        })
                      }
                      disabled={!canAnalyze}
                    >
                      {advisor.isAnalyzing ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Sparkles className="size-4" />
                      )}
                      {advisor.isAnalyzing ? "Analyse en cours…" : "Analyser mon CV"}
                    </Button>
                  </div>

                  {quota?.globalBlocked ? (
                    <p className="text-xs text-destructive">
                      Service momentanément indisponible : quota global atteint.
                    </p>
                  ) : (quota?.daily.remaining ?? 0) === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Quota journalier atteint. Revenez demain ou réutilisez une analyse déjà
                      générée pour cette offre.
                    </p>
                  ) : null}
                </SheetPanelSection>
              ) : null}

              {advisor.advice ? (
                <div className="rounded-xl border border-border/60 p-4">
                  <CvAdviceResultView
                    advice={advisor.advice.advice}
                    cached={advisor.advice.cached}
                  />
                </div>
              ) : null}
            </>
          ) : null}
        </SheetPanelBody>
      </SheetPanel>
    </Sheet>
  );
}
