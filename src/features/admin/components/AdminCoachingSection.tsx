"use client";

import { useCallback, useEffect, useState } from "react";
import { Archive, Plus, Save } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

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
  const response = await fetch(url, { cache: "no-store", ...init });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Requête impossible.");
  return data as T;
}

export function AdminCoachingSection() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [stages, setStages] = useState<Stage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [newProgram, setNewProgram] = useState({ name: "", description: "" });

  const load = useCallback(async () => {
    try {
      const [settingsData, programsData] = await Promise.all([
        request<{ settings: Settings }>("/api/admin/coaching/settings"),
        request<{ programs: Program[] }>("/api/admin/coaching/programs"),
      ]);
      setSettings(settingsData.settings);
      setPrograms(programsData.programs);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Chargement impossible.");
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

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
      setSettings(data.settings);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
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
      setPrograms((current) => [...current, data.program]);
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
        }
      );
      setPrograms((current) =>
        current.map((entry) => (entry.id === program.id ? data.program : entry))
      );
    } catch (toggleError) {
      setError(toggleError instanceof Error ? toggleError.message : "Mise à jour impossible.");
    }
  };

  if (!settings) {
    return <p className="text-sm text-muted-foreground">{error ?? "Chargement…"}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>Identité et vocabulaire</CardTitle>
          <CardDescription>
            Adaptez les termes affichés à votre ASBL sans modifier le code.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="coaching-instance-name">Nom de l’instance</Label>
              <Input
                id="coaching-instance-name"
                value={settings.name}
                onChange={(event) => setSettings({ ...settings, name: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="coaching-locale">Langue</Label>
              <Input
                id="coaching-locale"
                value={settings.locale}
                onChange={(event) => setSettings({ ...settings, locale: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="coaching-timezone">Fuseau horaire</Label>
              <Input
                id="coaching-timezone"
                value={settings.timezone}
                onChange={(event) => setSettings({ ...settings, timezone: event.target.value })}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {VOCABULARY_FIELDS.map((field) => (
              <div key={field.key}>
                <Label htmlFor={`vocab-${field.key}`}>{field.label}</Label>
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
              </div>
            ))}
          </div>

          <Button type="button" className="w-fit" onClick={() => void save()} disabled={saving}>
            <Save className="size-4" />
            {saving ? "Enregistrement…" : "Enregistrer"}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle>Étapes du parcours</CardTitle>
          <CardDescription>
            Adaptez les libellés et l&apos;ordre des étapes affichées aux coachs.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {stages.map((stage) => (
            <div key={stage.key} className="grid gap-2 sm:grid-cols-[1fr_80px_auto] sm:items-end">
              <div>
                <Label htmlFor={`stage-${stage.key}`}>{stage.key}</Label>
                <Input
                  id={`stage-${stage.key}`}
                  value={stage.label}
                  onChange={(event) =>
                    setStages((current) =>
                      current.map((entry) =>
                        entry.key === stage.key ? { ...entry, label: event.target.value } : entry
                      )
                    )
                  }
                />
              </div>
              <div>
                <Label htmlFor={`stage-order-${stage.key}`}>Ordre</Label>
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
                          : entry
                      )
                    )
                  }
                />
              </div>
              <Badge variant="outline">{stage.category}</Badge>
            </div>
          ))}
          <Button
            type="button"
            className="w-fit"
            onClick={async () => {
              try {
                const data = await request<{ stages: Stage[] }>("/api/admin/coaching/stages", {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ stages }),
                });
                setStages(data.stages);
              } catch (stageError) {
                setError(
                  stageError instanceof Error ? stageError.message : "Mise à jour impossible."
                );
              }
            }}
          >
            <Save className="size-4" />
            Enregistrer les étapes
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
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_1.5fr_auto] sm:items-end">
            <div>
              <Label htmlFor="new-program-name">Nom</Label>
              <Input
                id="new-program-name"
                value={newProgram.name}
                onChange={(event) => setNewProgram({ ...newProgram, name: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="new-program-description">Description</Label>
              <Input
                id="new-program-description"
                value={newProgram.description}
                onChange={(event) =>
                  setNewProgram({ ...newProgram, description: event.target.value })
                }
              />
            </div>
            <Button type="button" onClick={() => void createProgram()} disabled={!newProgram.name.trim()}>
              <Plus className="size-4" />
              Créer
            </Button>
          </div>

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
                        <Archive className="size-4" />
                        {program.status === "active" ? "Archiver" : "Réactiver"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
