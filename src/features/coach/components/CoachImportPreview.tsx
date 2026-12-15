"use client";

import { AlertCircleIcon, CheckCircle2Icon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Upload } from "lucide-react";
import type { CoachImportSummary, CsvRecord } from "@/features/coach/coachImportTypes";

interface CoachImportPreviewProps {
  headers: string[];
  rows: CsvRecord[];
  previewRows: CsvRecord[];
  duplicateCount: number;
  summary: CoachImportSummary | null;
  feedback: string | null;
}

export function CoachImportPreview({
  headers,
  rows,
  previewRows,
  duplicateCount,
  summary,
  feedback,
}: CoachImportPreviewProps) {
  return (
    <>
      {rows.length > 0 ? (
        <Alert>
          <AlertCircleIcon />
          <AlertTitle>Résumé du fichier</AlertTitle>
          <AlertDescription>
            <p>
              {rows.length} ligne{rows.length > 1 ? "s" : ""} détectée
              {rows.length > 1 ? "s" : ""}.
              {duplicateCount > 0
                ? ` ${duplicateCount} doublon${duplicateCount > 1 ? "s" : ""} dans ce fichier CSV sera${duplicateCount > 1 ? "ont" : ""} ignoré${duplicateCount > 1 ? "s" : ""}.`
                : " Aucun doublon dans ce fichier CSV."}
            </p>
          </AlertDescription>
        </Alert>
      ) : null}

      {previewRows.length > 0 ? (
        <Card className="gap-4 py-0">
          <CardHeader className="pt-5 pb-2">
            <CardTitle>Aperçu ({rows.length} lignes détectées)</CardTitle>
          </CardHeader>
          <CardContent className="pb-5">
            <div className="overflow-x-auto rounded-xl border">
              <table className="min-w-full text-sm">
                <thead className="bg-muted/40">
                  <tr>
                    {headers.map((header) => (
                      <th key={header} className="border-b px-3 py-2 text-left font-medium">
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((row, index) => (
                    <tr key={`${index}-${row[headers[0]] ?? "row"}`}>
                      {headers.map((header) => (
                        <td
                          key={header}
                          className="border-b px-3 py-2 align-top text-muted-foreground"
                        >
                          {row[header] ?? ""}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Empty className="min-h-48 border bg-muted/10">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Upload />
            </EmptyMedia>
            <EmptyTitle>Aucun CSV chargé</EmptyTitle>
            <EmptyDescription>
              Ajoute un fichier pour voir l&apos;aperçu, détecter les doublons et préparer le
              mapping.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}

      {summary ? (
        <Alert>
          <CheckCircle2Icon />
          <AlertTitle>Dernier import terminé</AlertTitle>
          <AlertDescription>
            <p>
              {summary.createdCount} créée{summary.createdCount > 1 ? "s" : ""} •{" "}
              {summary.updatedCount} mise{summary.updatedCount > 1 ? "s" : ""} à jour •{" "}
              {summary.ignoredCount} ignorée{summary.ignoredCount > 1 ? "s" : ""}.
            </p>
          </AlertDescription>
        </Alert>
      ) : null}

      {feedback ? (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Import impossible</AlertTitle>
          <AlertDescription>{feedback}</AlertDescription>
        </Alert>
      ) : null}
    </>
  );
}
