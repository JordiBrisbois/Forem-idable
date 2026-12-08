"use client";

import { AlertCircleIcon, Download, Upload } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { COACH_IMPORT_FIELDS, CoachImportFieldKey } from "@/features/coach/importUtils";
import {
  CoachImportMapping,
  IMPORT_STATUS_OPTIONS,
  ImportDateFormat,
} from "@/features/coach/coachImportTypes";

interface CoachImportMappingSectionProps {
  headers: string[];
  mapping: CoachImportMapping;
  statusOverrides: Record<string, string>;
  unresolvedStatuses: string[];
  dateFormat: ImportDateFormat;
  onDateFormatChange: (format: ImportDateFormat) => void;
  onFile: (file: File | null) => void;
  onDownloadTemplate: () => void;
  onMappingChange: (key: CoachImportFieldKey, value: string) => void;
  onStatusOverrideChange: (status: string, value: string) => void;
}

export function CoachImportMappingSection({
  headers,
  mapping,
  statusOverrides,
  unresolvedStatuses,
  dateFormat,
  onDateFormatChange,
  onFile,
  onDownloadTemplate,
  onMappingChange,
  onStatusOverrideChange,
}: CoachImportMappingSectionProps) {
  return (
    <>
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/70 bg-muted/10 px-6 py-8 text-center">
        <Upload className="size-5 text-muted-foreground" />
        <span className="text-sm font-medium">Choisir un fichier CSV</span>
        <span className="text-xs text-muted-foreground">
          Un export Excel enregistré en CSV fonctionne très bien.
        </span>
        <input
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(event) => onFile(event.target.files?.[0] ?? null)}
        />
      </label>
      <div className="flex justify-start">
        <Button type="button" variant="outline" size="sm" onClick={onDownloadTemplate}>
          <Download data-icon="inline-start" />
          Télécharger un modèle CSV
        </Button>
      </div>

      {headers.length > 0 ? (
        <label className="flex max-w-xs flex-col gap-2">
          <span className="text-sm font-medium">Format de date</span>
          <Select
            value={dateFormat}
            onValueChange={(value) => onDateFormatChange(value as ImportDateFormat)}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choisir le format de date" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="dmy">JJ-MM-AAAA / JJ/MM/AA</SelectItem>
                <SelectItem value="mdy">MM-DD-YYYY / MM/DD/YY</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </label>
      ) : null}

      {headers.length > 0 ? (
        <Card className="gap-4 py-0">
          <CardHeader className="pt-5 pb-2">
            <CardTitle>Associer les colonnes</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 pb-5 md:grid-cols-2">
            {COACH_IMPORT_FIELDS.map((field) => (
              <label key={field.key} className="flex flex-col gap-1">
                <span className="text-sm font-medium">
                  {field.label}
                  {field.required ? " *" : ""}
                </span>
                <Select
                  value={mapping[field.key] || "__none__"}
                  onValueChange={(value) => onMappingChange(field.key, value)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Ne pas importer" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="__none__">Ne pas importer</SelectItem>
                      {headers.map((header) => (
                        <SelectItem key={header} value={header}>
                          {header}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </label>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {unresolvedStatuses.length > 0 ? (
        <Alert>
          <AlertCircleIcon />
          <AlertTitle>Statuts à confirmer</AlertTitle>
          <AlertDescription className="gap-3">
            <p>
              Certaines valeurs de statut ne sont pas reconnues automatiquement. Choisis leur
              équivalent avant l&apos;import.
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              {unresolvedStatuses.map((status) => (
                <label key={status} className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-foreground">{status}</span>
                  <Select
                    value={statusOverrides[status] || "__unset__"}
                    onValueChange={(value) => onStatusOverrideChange(status, value)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Choisir un statut" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="__unset__">Choisir un statut</SelectItem>
                        {IMPORT_STATUS_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </label>
              ))}
            </div>
          </AlertDescription>
        </Alert>
      ) : null}
    </>
  );
}
