"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { CoachGroupSummary } from "@/types/coach";

export function CoachExportsSection({ groups }: { groups: CoachGroupSummary[] }) {
  const [cohort, setCohort] = useState("all");
  const [format, setFormat] = useState<"xlsx" | "csv">("xlsx");
  const [isDownloading, setIsDownloading] = useState(false);

  const download = async () => {
    setIsDownloading(true);
    try {
      const params = new URLSearchParams({ format });
      if (cohort !== "all") params.set("cohortId", cohort);
      const response = await fetch(`/api/coach/exports?${params.toString()}`, {
        cache: "no-store",
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        toast.error(data?.error ?? "Export impossible.");
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download =
        response.headers
          .get("Content-Disposition")
          ?.match(/filename="([^"]+)"/)?.[1] ?? `export.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success("Export généré.");
    } catch {
      toast.error("Export impossible.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-semibold">Exports</h2>
        <p className="text-sm text-muted-foreground">
          Exportez les participants, candidatures et suivis dans un classeur Excel ou un CSV.
        </p>
      </div>

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="size-4 text-primary" />
            Classeur de suivi
          </CardTitle>
          <CardDescription>
            Le fichier reprend les mêmes participants que la vue coach, avec les feuilles
            Synthèse, Participants, Candidatures et Suivi.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Périmètre</p>
              <Select value={cohort} onValueChange={setCohort}>
                <SelectTrigger aria-label="Cohorte à exporter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les participants</SelectItem>
                  {groups.map((group) => (
                    <SelectItem key={group.id} value={String(group.id)}>
                      {group.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Format</p>
              <Select value={format} onValueChange={(value) => setFormat(value as "xlsx" | "csv")}>
                <SelectTrigger aria-label="Format d'export">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="xlsx">Excel (.xlsx)</SelectItem>
                  <SelectItem value="csv">CSV UTF-8</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={() => void download()} disabled={isDownloading}>
              {isDownloading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              {isDownloading ? "Génération…" : "Télécharger l'export"}
            </Button>
            <Badge variant="outline">Notes privées exclues</Badge>
            <Badge variant="outline">Audité</Badge>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle className="text-base">API et intégrations</CardTitle>
          <CardDescription>
            Les mêmes données peuvent être lues par API avec une clé dédiée, pour un CRM,
            un tableur connecté ou un script d&apos;import.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Les clés et la documentation sont gérées dans l&apos;administration de l&apos;instance.
        </CardContent>
      </Card>
    </div>
  );
}
