"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Archive, Plus, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requestJson } from "@/lib/api/client";
import { queryKeys } from "@/lib/queryKeys";

interface Settings {
  name: string;
  locale: string;
  timezone: string;
  vocabulary: Record<string, string>;
}

interface Stage {
  key: string;
  label: string;
  position: number;
  category: string;
}

interface Program {
  id: number;
  name: string;
  description: string;
  status: "active" | "archived";
}

const VOCABULARY_FIELDS: Array<{ key: string; label: string }> = [
  { key: "participant", label: "Participant (singulier)" },
  { key: "participantPlural", label: "Participants (pluriel)" },
  { key: "coach", label: "Coach (singulier)" },
  { key: "coachPlural", label: "Coachs (pluriel)" },
  { key: "cohort", label: "Cohorte (singulier)" },
  { key: "cohortPlural", label: "Cohortes (pluriel)" },
  { key: "program", label: "Programme" },
];

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const { data } = await requestJson<T>(url, { cache: "no-store", ...init });
  return data;
}

export function AdminCoachingSection() {
  const queryClient = useQueryClient();
  const settingsQuery = useQuery({
    queryKey: queryKeys.adminCoaching.settings,
    queryFn: () => request<{ settings: Settings }>("/api/admin/coaching/settings"),
  });
  const programsQuery = useQuery({
    queryKey: queryKeys.adminCoaching.programs,
    queryFn: () => request<{ programs: Program[] }>("/api/admin/coaching/programs"),
  });
  const stagesQuery = useQuery({
    queryKey: queryKeys.adminCoaching.stages,
    queryFn: () => request<{ stages: Stage[] }>("/api/admin/coaching/stages"),
  });

  const [settings, setSettings] = useState<Settings | null>(null);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savingStages, setSavingStages] = useState(false);
  const [newProgram, setNewProgram] = useState({ name: "", description: "" });
  const [syncedSettings, setSyncedSettings] = useState(settingsQuery.data);
  const [syncedPrograms, setSyncedPrograms] = useState(programsQuery.data);
  const [syncedStages, setSyncedStages] = useState(stagesQuery.data);

  // A realtime invalidation refetches the three queries; sync fresh server
  // values into the editable drafts during render (derived-state pattern).
  if (settingsQuery.data && settingsQuery.data !== syncedSettings) {
    setSyncedSettings(settingsQuery.data);
    setSettings(settingsQuery.data.settings);
  }
  if (programsQuery.data && programsQuery.data !== syncedPrograms) {
    setSyncedPrograms(programsQuery.data);
    setPrograms(programsQuery.data.programs);
  }
  if (stagesQuery.data && stagesQuery.data !== syncedStages) {
    setSyncedStages(stagesQuery.data);
    setStages(stagesQuery.data.stages);
  }

  const loadError =
    settingsQuery.error instanceof Error
      ? settingsQuery.error.message
      : settingsQuery.error
        ? "Chargement impossible."
        : null;
  const displayError = error ?? loadError;

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    setError(null);
    try {
      const data = await request<{ settings: Settings }>("/api/admin/coaching/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      queryClient.setQueryData(queryKeys.adminCoaching.settings, data);
      setSettings(data.settings);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  };

  const saveStages = async () => {
    if (stages.length === 0) return;
    setSavingStages(true);
    setError(null);
    try {
      const data = await request<{ stages: Stage[] }>("/api/admin/coaching/stages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stages }),
      });
      queryClient.setQueryData(queryKeys.adminCoaching.stages, data);
      setStages(data.stages);
    } catch (stageError) {
      setError(stageError instanceof Error ? stageError.message : "Mise à jour impossible.");
    } finally {
      setSavingStages(false);
    }
  };

  const createProgram = async () => {
    if (!newProgram.name.trim()) return;
    try {
      const data = await request<{ program: Program }>("/api/admin/coaching/programs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newProgram),
      });
      const nextPrograms = [...programs, data.program];
      setPrograms(nextPrograms);
      queryClient.setQueryData(queryKeys.adminCoaching.programs, { programs: nextPrograms });
      setNewProgram({ name: "", description: "" });
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Création impossible.");
    }
  };

  const toggleProgram = async (program: Program) => {
    try {
      const data = await request<{ program: Program }>(
        `/api/admin/coaching/programs/${program.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: program.status === "active" ? "archived" : "active",
          }),
        },
      );
      const nextPrograms = programs.map((entry) =>
        entry.id === program.id ? data.program : entry,
      );
      setPrograms(nextPrograms);
      queryClient.setQueryData(queryKeys.adminCoaching.programs, { programs: nextPrograms });
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : "Mise à jour impossible.");
    }
  };

  if (!settings) {
    return <p className="text-sm text-muted-foreground">{displayError ?? "Chargement…"}</p>;
  }

  return (
    <div className="flex flex-col gap-5">
      {displayError ? <p className="text-sm text-destructive">{displayError}</p> : null}

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>Identité et vocabulaire</CardTitle>
          <CardDescription>
            Adaptez les termes affichés à votre organisation sans modifier le code.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <FieldGroup className="grid gap-6 sm:grid-cols-3">
            <Field>
              <FieldLabel htmlFor="coaching-instance-name">Nom de l’instance</FieldLabel>
              <Input
                id="coaching-instance-name"
                value={settings.name}
                onChange={(event) => setSettings({ ...settings, name: event.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="coaching-locale">Langue</FieldLabel>
              <Input
                id="coaching-locale"
                value={settings.locale}
                onChange={(event) => setSettings({ ...settings, locale: event.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="coaching-timezone">Fuseau horaire</FieldLabel>
              <Input
                id="coaching-timezone"
                value={settings.timezone}
                onChange={(event) => setSettings({ ...settings, timezone: event.target.value })}
              />
            </Field>
          </FieldGroup>

          <FieldGroup className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {VOCABULARY_FIELDS.map((field) => (
              <Field key={field.key}>
                <FieldLabel htmlFor={`vocab-${field.key}`}>{field.label}</FieldLabel>
                <Input
                  id={`vocab-${field.key}`}
                  value={settings.vocabulary[field.key] ?? ""}
                  onChange={(event) =>
                    setSettings({
                      ...settings,
                      vocabulary: { ...settings.vocabulary, [field.key]: event.target.value },
                    })
                  }
                />
              </Field>
            ))}
          </FieldGroup>

          <Button type="button" className="w-fit" onClick={() => void save()} disabled={saving}>
            <Save data-icon="inline-start" />
            {saving ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>Étapes du parcours</CardTitle>
          <CardDescription>
            Adaptez les libellés et l’ordre des étapes affichées aux coachs.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {stages.length === 0 ? (
            <Empty className="rounded-xl border border-dashed p-8">
              <EmptyHeader>
                <EmptyTitle>Aucune étape configurée</EmptyTitle>
                <EmptyDescription>
                  Les étapes du parcours n’ont pas pu être chargées. Rechargez la page ; si le
                  problème persiste, vérifiez la table journey_stages.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <FieldGroup className="gap-4">
              {stages.map((stage) => (
                <div
                  key={stage.key}
                  className="grid items-end gap-4 rounded-xl border border-border/60 p-4 sm:grid-cols-[auto_1fr_96px]"
                >
                  <Badge variant="outline" className="w-fit sm:mb-2">
                    {stage.category}
                  </Badge>
                  <Field>
                    <FieldLabel htmlFor={`stage-${stage.key}`}>{stage.key}</FieldLabel>
                    <Input
                      id={`stage-${stage.key}`}
                      value={stage.label}
                      onChange={(event) =>
                        setStages((current) =>
                          current.map((entry) =>
                            entry.key === stage.key
                              ? { ...entry, label: event.target.value }
                              : entry,
                          ),
                        )
                      }
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`stage-order-${stage.key}`}>Ordre</FieldLabel>
                    <Input
                      id={`stage-order-${stage.key}`}
                      type="number"
                      min={0}
                      value={stage.position}
                      onChange={(event) =>
                        setStages((current) =>
                          current.map((entry) =>
                            entry.key === stage.key
                              ? { ...entry, position: Number(event.target.value) }
                              : entry,
                          ),
                        )
                      }
                    />
                  </Field>
                </div>
              ))}
            </FieldGroup>
          )}

          <Button
            type="button"
            className="w-fit"
            onClick={() => void saveStages()}
            disabled={savingStages || stages.length === 0}
          >
            <Save data-icon="inline-start" />
            {savingStages ? "Enregistrement…" : "Enregistrer les étapes"}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>Programmes</CardTitle>
          <CardDescription>
            Regroupez les cohortes par programme (insertion, numérique, alpha...).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <FieldGroup className="grid gap-4 sm:grid-cols-[1fr_1.5fr_auto] sm:items-end">
            <Field>
              <FieldLabel htmlFor="new-program-name">Nom</FieldLabel>
              <Input
                id="new-program-name"
                value={newProgram.name}
                onChange={(event) => setNewProgram({ ...newProgram, name: event.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="new-program-description">Description</FieldLabel>
              <Input
                id="new-program-description"
                value={newProgram.description}
                onChange={(event) =>
                  setNewProgram({ ...newProgram, description: event.target.value })
                }
              />
            </Field>
            <Button
              type="button"
              onClick={() => void createProgram()}
              disabled={!newProgram.name.trim()}
            >
              <Plus data-icon="inline-start" />
              Créer
            </Button>
          </FieldGroup>

          {programs.length === 0 ? (
            <Empty className="rounded-xl border border-dashed p-8">
              <EmptyHeader>
                <EmptyTitle>Aucun programme</EmptyTitle>
                <EmptyDescription>
                  Créez un programme pour y rattacher vos cohortes.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="overflow-x-auto rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Programme</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="w-12 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {programs.map((program) => (
                    <TableRow key={program.id}>
                      <TableCell>
                        <p className="font-medium">{program.name}</p>
                        <p className="text-xs text-muted-foreground">{program.description}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant={program.status === "active" ? "success" : "outline"}>
                          {program.status === "active" ? "Actif" : "Archivé"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => void toggleProgram(program)}
                        >
                          <Archive data-icon="inline-start" />
                          {program.status === "active" ? "Archiver" : "Réactiver"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
