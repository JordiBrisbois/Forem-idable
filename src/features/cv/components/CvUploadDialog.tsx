"use client";

import { useRef, useState } from "react";
import { FileText, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface CvUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpload: (file: File, label: string, consent: boolean) => Promise<boolean>;
  isUploading: boolean;
  defaultLabel?: string;
}

/** Shared upload dialog for the account CV list and the offer panel. */
export function CvUploadDialog({
  open,
  onOpenChange,
  onUpload,
  isUploading,
  defaultLabel = "",
}: CvUploadDialogProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState(defaultLabel);
  const [consent, setConsent] = useState(false);

  const reset = () => {
    setFile(null);
    setLabel("");
    setConsent(false);
  };

  const submit = async () => {
    if (!file || !consent) return;
    const ok = await onUpload(file, label.trim() || "Mon CV", consent);
    if (ok) {
      reset();
      onOpenChange(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Déposer un CV</DialogTitle>
          <DialogDescription>
            Le PDF n&apos;est pas conservé : seul le texte extrait reste, jusqu&apos;à suppression.
            10 Mo max, 8 pages.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <button
            type="button"
            className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-6 text-center transition-colors hover:bg-muted/40"
            onClick={() => inputRef.current?.click()}
          >
            {file ? (
              <FileText className="size-5 text-muted-foreground" />
            ) : (
              <Upload className="size-5 text-muted-foreground" />
            )}
            <span className="text-sm font-medium">
              {file ? file.name : "Choisir un PDF"}
            </span>
            <span className="text-xs text-muted-foreground">PDF avec texte sélectionnable.</span>
          </button>

          <div className="space-y-1">
            <Label htmlFor="new-cv-label">Nom du CV</Label>
            <Input
              id="new-cv-label"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="Ex. DevOps junior, Support, Général"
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
              J&apos;accepte que ce CV soit analysé par le prestataire d&apos;IA de cette instance.
              Je peux le supprimer à tout moment.
            </span>
          </label>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button
            type="button"
            onClick={() => void submit()}
            disabled={!file || !consent || isUploading}
          >
            {isUploading ? "Enregistrement…" : "Enregistrer le CV"}
          </Button>
        </DialogFooter>

        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          aria-label="Choisir un CV au format PDF"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
      </DialogContent>
    </Dialog>
  );
}
