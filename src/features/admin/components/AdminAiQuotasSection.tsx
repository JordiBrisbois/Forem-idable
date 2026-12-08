"use client";

import { useCallback, useEffect, useState } from "react";
import { Brain, Loader2, Save, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

interface AiAdminData {
  plans: Array<{ plan: string; dailyLimit: number; monthlyLimit: number }>;
  groups: Array<{
    id: number;
    name: string;
    dailyLimit: number | null;
    monthlyLimit: number | null;
    monthlyPool: number | null;
  }>;
  usage: { daily: number; monthly: number; costUsd: number };
  topUsers: Array<{ email: string; count: number; costUsd: number }>;
  hardCaps: {
    dailyPerUser: number;
    monthlyPerUser: number;
    globalDailyRequests: number;
    globalMonthlyBudgetUsd: number;
    maxCvProfiles: number;
  };
}

async function request(method: "GET" | "PATCH", body?: unknown) {
  const response = await fetch("/api/admin/ai", {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Requête impossible.");
  if (!data || !Array.isArray(data.plans) || !data.hardCaps) {
    throw new Error("Réponse des limites IA invalide.");
  }
  return data as AiAdminData;
}

export function AdminAiQuotasSection() {
  const [data, setData] = useState<AiAdminData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [plans, setPlans] = useState<Record<string, { daily: string; monthly: string }>>({});
  const [groups, setGroups] = useState<Record<number, { daily: string; monthly: string; pool: string }>>({});
  const [overrideEmail, setOverrideEmail] = useState("");
  const [overridePlan, setOverridePlan] = useState("standard");
  const [overrideDaily, setOverrideDaily] = useState("");
  const [overrideMonthly, setOverrideMonthly] = useState("");
  const [overrideReason, setOverrideReason] = useState("");

  const apply = useCallback((next: AiAdminData) => {
    setData(next);
    setPlans(
      Object.fromEntries(
        next.plans.map((plan) => [
          plan.plan,
          { daily: String(plan.dailyLimit), monthly: String(plan.monthlyLimit) },
        ])
      )
    );
    setGroups(
      Object.fromEntries(
        next.groups.map((group) => [
          group.id,
          {
            daily: group.dailyLimit === null ? "" : String(group.dailyLimit),
            monthly: group.monthlyLimit === null ? "" : String(group.monthlyLimit),
            pool: group.monthlyPool === null ? "" : String(group.monthlyPool),
          },
        ])
      )
    );
  }, []);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      apply(await request("GET"));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Chargement impossible.");
    } finally {
      setIsLoading(false);
    }
  }, [apply]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const savePlan = async (plan: string) => {
    const value = plans[plan];
    setSaving(`plan-${plan}`);
    setError(null);
    try {
      apply(
        await request("PATCH", {
          kind: "plan",
          plan,
          dailyLimit: Number(value.daily),
          monthlyLimit: Number(value.monthly),
        })
      );
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Enregistrement impossible.");
    } finally {
      setSaving(null);
    }
  };

  const saveGroup = async (groupId: number) => {
    const value = groups[groupId];
    const numberOrNull = (input: string) => (input.trim() === "" ? null : Number(input));
    setSaving(`group-${groupId}`);
    setError(null);
    try {
      apply(
        await request("PATCH", {
          kind: "group",
          groupId,
          dailyLimit: numberOrNull(value.daily),
          monthlyLimit: numberOrNull(value.monthly),
          monthlyPool: numberOrNull(value.pool),
        })
      );
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Enregistrement impossible.");
    } finally {
      setSaving(null);
    }
  };

  const saveOverride = async () => {
    setSaving("override");
    setError(null);
    try {
      apply(
        await request("PATCH", {
          kind: "user",
          userEmail: overrideEmail.trim(),
          plan: overridePlan,
          dailyLimit: overrideDaily.trim() === "" ? null : Number(overrideDaily),
          monthlyLimit: overrideMonthly.trim() === "" ? null : Number(overrideMonthly),
          reason: overrideReason.trim(),
        })
      );
      setOverrideEmail("");
      setOverridePlan("standard");
      setOverrideDaily("");
      setOverrideMonthly("");
      setOverrideReason("");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Enregistrement impossible.");
    } finally {
      setSaving(null);
    }
  };

  if (isLoading && !data) {
    return (
      <Card>
        <CardContent className="flex items-center gap-2 p-6 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Chargement des limites IA…
        </CardContent>
      </Card>
    );
  }

  if (!data) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-destructive">
          {error ?? "Limites IA indisponibles."}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="size-5 text-primary" />
            Limites du conseil CV
          </CardTitle>
          <CardDescription>
            Les plafonds durs viennent de l&apos;environnement et ne peuvent pas être dépassés,
            même par un admin compromis.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg bg-muted/40 p-3 text-sm">
              <p className="text-xs text-muted-foreground">Par utilisateur</p>
              <p className="font-medium">
                {data.hardCaps.dailyPerUser}/jour · {data.hardCaps.monthlyPerUser}/mois
              </p>
            </div>
            <div className="rounded-lg bg-muted/40 p-3 text-sm">
              <p className="text-xs text-muted-foreground">Global</p>
              <p className="font-medium">
                {data.hardCaps.globalDailyRequests} req/jour ·{" "}
                {data.hardCaps.globalMonthlyBudgetUsd} $/mois
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <Badge variant="outline">{data.usage.daily} analyses aujourd&apos;hui</Badge>
            <Badge variant="outline">{data.usage.monthly} ce mois</Badge>
            <Badge variant="outline">{data.usage.costUsd.toFixed(2)} $ ce mois</Badge>
            <Badge variant="outline">{data.hardCaps.maxCvProfiles} CV max/utilisateur</Badge>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Limites par plan</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {data.plans.map((plan) => (
            <div key={plan.plan} className="grid gap-2 sm:grid-cols-[1fr_100px_100px_auto] sm:items-end">
              <p className="font-medium capitalize">{plan.plan}</p>
              <div>
                <Label htmlFor={`plan-${plan.plan}-daily`} className="text-xs">Jour</Label>
                <Input
                  id={`plan-${plan.plan}-daily`}
                  type="number"
                  min={1}
                  value={plans[plan.plan]?.daily ?? ""}
                  onChange={(event) =>
                    setPlans((current) => ({
                      ...current,
                      [plan.plan]: { ...current[plan.plan], daily: event.target.value },
                    }))
                  }
                />
              </div>
              <div>
                <Label htmlFor={`plan-${plan.plan}-monthly`} className="text-xs">Mois</Label>
                <Input
                  id={`plan-${plan.plan}-monthly`}
                  type="number"
                  min={1}
                  value={plans[plan.plan]?.monthly ?? ""}
                  onChange={(event) =>
                    setPlans((current) => ({
                      ...current,
                      [plan.plan]: { ...current[plan.plan], monthly: event.target.value },
                    }))
                  }
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saving === `plan-${plan.plan}`}
                onClick={() => void savePlan(plan.plan)}
              >
                <Save className="size-3.5" />
                Enregistrer
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Limites par cohorte</CardTitle>
          <CardDescription>
            Le pool mensuel partagé empêche qu&apos;une cohorte consomme tout le budget.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {data.groups.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune cohorte active.</p>
          ) : (
            data.groups.map((group) => (
              <div key={group.id} className="grid gap-2 sm:grid-cols-[1fr_90px_90px_90px_auto] sm:items-end">
                <p className="truncate font-medium">{group.name}</p>
                {(["daily", "monthly", "pool"] as const).map((field) => (
                  <div key={field}>
                    <Label htmlFor={`group-${group.id}-${field}`} className="text-xs capitalize">
                      {field === "pool" ? "Pool" : field}
                    </Label>
                    <Input
                      id={`group-${group.id}-${field}`}
                      type="number"
                      min={1}
                      placeholder="—"
                      value={groups[group.id]?.[field] ?? ""}
                      onChange={(event) =>
                        setGroups((current) => ({
                          ...current,
                          [group.id]: { ...current[group.id], [field]: event.target.value },
                        }))
                      }
                    />
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={saving === `group-${group.id}`}
                  onClick={() => void saveGroup(group.id)}
                >
                  <Save className="size-3.5" />
                  Enregistrer
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dérogation utilisateur</CardTitle>
          <CardDescription>
            Prioritaire sur le plan et les cohortes, plafonnée par l&apos;environnement, expire
            après 30 jours.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="override-email">Email</Label>
            <Input
              id="override-email"
              type="email"
              value={overrideEmail}
              onChange={(event) => setOverrideEmail(event.target.value)}
              placeholder="beneficiaire@example.com"
            />
          </div>
          <div>
            <Label htmlFor="override-plan">Plan</Label>
            <select
              id="override-plan"
              className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
              value={overridePlan}
              onChange={(event) => setOverridePlan(event.target.value)}
            >
              {data.plans.map((plan) => (
                <option key={plan.plan} value={plan.plan}>
                  {plan.plan}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="override-daily">Limite jour</Label>
            <Input
              id="override-daily"
              type="number"
              min={1}
              value={overrideDaily}
              onChange={(event) => setOverrideDaily(event.target.value)}
              placeholder="Vide = plan"
            />
          </div>
          <div>
            <Label htmlFor="override-monthly">Limite mois</Label>
            <Input
              id="override-monthly"
              type="number"
              min={1}
              value={overrideMonthly}
              onChange={(event) => setOverrideMonthly(event.target.value)}
              placeholder="Vide = plan"
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="override-reason">Raison de la dérogation</Label>
            <Input
              id="override-reason"
              value={overrideReason}
              onChange={(event) => setOverrideReason(event.target.value)}
              maxLength={200}
            />
          </div>
          <div className="sm:col-span-2">
            <Button
              type="button"
              disabled={saving === "override" || !overrideEmail.trim()}
              onClick={() => void saveOverride()}
            >
              <ShieldAlert className="size-4" />
              Appliquer la dérogation
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Top consommateurs du mois</CardTitle>
        </CardHeader>
        <CardContent>
          {data.topUsers.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune analyse ce mois.</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {data.topUsers.map((entry) => (
                <li key={entry.email} className="flex items-center justify-between gap-3">
                  <span className="truncate">{entry.email}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {entry.count} · {entry.costUsd.toFixed(2)} $
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Separator className="my-3" />
          <p className="text-xs text-muted-foreground">
            Les plafonds durs et le budget global restent la dernière barrière.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
