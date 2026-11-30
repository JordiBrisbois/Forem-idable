"use client";

import { Suspense, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { Building2, History, MapPin, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/components/auth/AuthProvider";
import { ScoutForm } from "@/features/scout/components/ScoutForm";
import { ScoutProgressPanel } from "@/features/scout/components/ScoutProgressPanel";
import { ScoutResultsTable } from "@/features/scout/components/ScoutResultsTable";
import { ScoutJobHistoryDrawer } from "@/features/scout/components/ScoutJobHistoryDrawer";
import { SharedCompaniesSheet } from "@/features/scout/components/SharedCompaniesSheet";
import { useScoutPageState } from "@/features/scout/hooks/useScoutPageState";
import { ScoutResult } from "@/features/scout/scoutSchemas";
import { scrapeCompanyEmails } from "@/features/scout/scoutApi";

const ScoutResultsMap = dynamic(
  () => import("@/features/scout/components/ScoutResultsMap"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] items-center justify-center rounded-2xl border border-border/60 text-sm text-muted-foreground">
        Chargement de la carte…
      </div>
    ),
  }
);

function ScoutPageContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const missionParam = Number(searchParams.get("mission"));
  const initialJobId =
    Number.isInteger(missionParam) && missionParam > 0 ? missionParam : undefined;
  const page = useScoutPageState(initialJobId);
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [isCompaniesOpen, setIsCompaniesOpen] = useState(false);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-8">
        <Card>
          <CardContent className="p-8 text-center">
            <h1 className="text-2xl font-bold">Connexion requise</h1>
            <p className="mt-2 text-muted-foreground">
              Connectez-vous pour utiliser le Scout.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleApply = (result: ScoutResult) => {
    const params = new URLSearchParams({
      company: result.name,
      url: result.website ?? "",
      location: result.address ?? result.town ?? "",
    });
    window.open(`/applications?${params.toString()}`, "_blank");
  };

  const handleScrape = async (result: ScoutResult) => {
    if (!result.companyId) return;
    try {
      const { emails } = await scrapeCompanyEmails(result.companyId);
      if (emails.length === 0) {
        toast.info("Aucun email trouvé sur ce site.");
        return;
      }
      toast.success(
        `${emails.length} email${emails.length > 1 ? "s" : ""} trouvé${emails.length > 1 ? "s" : ""}.`
      );
      if (page.activeJob) await page.loadJobDetail(page.activeJob.id);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Recherche d'emails impossible."
      );
    }
  };

  const showResults =
    Boolean(page.activeJob) &&
    (page.results.length > 0 || page.activeJob?.status === "completed");

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <MapPin className="size-6 text-primary" />
            <h1 className="text-2xl font-black tracking-tight">Scout</h1>
          </div>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Trouvez les entreprises autour d&apos;une zone. Les contacts déjà explorés sont
            partagés entre les utilisateurs.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setIsComposerOpen(true)} className="w-fit gap-2">
            <Plus className="size-4" />
            Nouvelle mission
          </Button>
          <Button variant="outline" onClick={page.openHistory} className="w-fit gap-2">
            <History className="size-4" />
            Missions
            <Badge variant="secondary">{page.jobs.length}</Badge>
          </Button>
          <Button variant="outline" onClick={() => setIsCompaniesOpen(true)} className="w-fit gap-2">
            <Building2 className="size-4" />
            Entreprises
          </Button>
        </div>
      </header>

      <div className="flex min-w-0 flex-col gap-4">
        {page.activeJob ? (
          <Card className="border-border/60">
            <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 text-sm">
              <span className="font-semibold">{page.activeJob.query}</span>
              <span className="text-muted-foreground">
                {page.activeJob.radius >= 1000
                  ? `${(page.activeJob.radius / 1000).toFixed(1)} km`
                  : `${page.activeJob.radius} m`}
              </span>
              <Badge variant={page.activeJob.status === "completed" ? "secondary" : "outline"}>
                {page.activeJob.status === "completed"
                  ? "Terminée"
                  : page.activeJob.status === "running"
                    ? "En cours"
                    : "En file"}
              </Badge>
              <span className="text-muted-foreground">
                {page.activeJob.resultCount} entreprise
                {page.activeJob.resultCount > 1 ? "s" : ""}
              </span>
            </CardContent>
          </Card>
        ) : null}

        {page.progress ? (
          <ScoutProgressPanel
            step={page.progress.step}
            total={page.progress.total}
            found={page.progress.found}
            message={page.progress.message}
          />
        ) : null}

        {showResults ? (
          <Tabs defaultValue="list" className="gap-3">
            <TabsList>
              <TabsTrigger value="list">Liste</TabsTrigger>
              <TabsTrigger value="map">Carte</TabsTrigger>
            </TabsList>
            <TabsContent value="list">
              <ScoutResultsTable
                results={page.results}
                onApply={handleApply}
                onScrape={handleScrape}
              />
            </TabsContent>
            <TabsContent value="map">
              <ScoutResultsMap
                results={page.results}
                center={[
                  Number(page.activeJob?.lat) || 50.5,
                  Number(page.activeJob?.lon) || 4.5,
                ]}
                radiusMeters={page.activeJob?.radius ?? 5000}
              />
            </TabsContent>
          </Tabs>
        ) : page.activeJob ? null : (
          <Card className="border-dashed">
            <CardContent className="flex min-h-48 flex-col items-center justify-center gap-2 p-8 text-center">
              <MapPin className="size-6 text-muted-foreground" />
              <p className="font-medium">Choisissez une zone pour commencer.</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                La découverte utilise OpenStreetMap. Le scraping des emails est une étape
                séparée, plus lente et limitée.
              </p>
              <Button onClick={() => setIsComposerOpen(true)} className="mt-2 gap-2">
                <Plus className="size-4" />
                Lancer une mission
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={isComposerOpen} onOpenChange={setIsComposerOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Nouvelle mission</DialogTitle>
            <DialogDescription>
              Choisissez une zone. La découverte et le scraping des emails sont deux étapes
              distinctes.
            </DialogDescription>
          </DialogHeader>
          <ScoutForm
            onSubmit={(input) => {
              setIsComposerOpen(false);
              void page.startJob(input);
            }}
            isLoading={page.isSubmitting}
          />
        </DialogContent>
      </Dialog>

      <SharedCompaniesSheet open={isCompaniesOpen} onOpenChange={setIsCompaniesOpen} />

      <ScoutJobHistoryDrawer
        open={page.isHistoryOpen}
        onOpenChange={page.closeHistory}
        jobs={page.jobs}
        activeJobId={page.activeJob?.id}
        onSelect={(job) => page.loadJobDetail(job.id)}
        onDelete={(jobId) => page.removeJob(jobId)}
      />
    </div>
  );
}

export default function ScoutPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-6 text-sm text-muted-foreground">
          Chargement…
        </div>
      }
    >
      <ScoutPageContent />
    </Suspense>
  );
}
