"use client";

import { useCallback, useEffect, useState } from "react";
import { Fingerprint, KeyRound, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { toast } from "sonner";

interface PasskeySummary {
  id: string;
  name?: string | null;
  deviceType?: string;
  backedUp?: boolean;
  createdAt?: string;
}

function formatDate(value?: string): string {
  if (!value) return "date inconnue";
  try {
    return new Intl.DateTimeFormat("fr-BE", { dateStyle: "medium" }).format(new Date(value));
  } catch {
    return value;
  }
}

/**
 * Passkeys (WebAuthn) for the current account.
 *
 * Registration goes through Better Auth's browser client, which performs the
 * WebAuthn ceremony; listing and deletion use the plugin's REST endpoints.
 */
export function PasskeysSection() {
  const [passkeys, setPasskeys] = useState<PasskeySummary[]>([]);
  const [name, setName] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/passkey/list-user-passkeys", {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json()) as PasskeySummary[] | { passkeys?: PasskeySummary[] };
      setPasskeys(Array.isArray(data) ? data : (data.passkeys ?? []));
    } catch {
      // Optional section.
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // State is written after the awaited fetch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const addPasskey = async () => {
    if (typeof window === "undefined" || !window.PublicKeyCredential) {
      toast.error("Ce navigateur ne prend pas en charge les clés d'accès.");
      return;
    }

    setIsBusy(true);
    try {
      const { error } = await authClient.passkey.addPasskey({
        name: name.trim() || "Clé d'accès",
      });

      if (error) {
        toast.error(
          error.message?.includes("cancel")
            ? "Création annulée."
            : "Impossible d'ajouter cette clé d'accès."
        );
        return;
      }

      toast.success("Clé d'accès ajoutée.");
      setName("");
      await load();
    } catch {
      toast.error("Impossible d'ajouter cette clé d'accès.");
    } finally {
      setIsBusy(false);
    }
  };

  const removePasskey = async (id: string) => {
    setIsBusy(true);
    try {
      const response = await fetch("/api/auth/passkey/delete-passkey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) {
        toast.error("Suppression impossible.");
        return;
      }
      toast.success("Clé d'accès supprimée.");
      await load();
    } catch {
      toast.error("Suppression impossible.");
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <Card id="passkeys" className="scroll-mt-24 shadow-sm">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-1">
            <CardTitle className="flex items-center gap-2 text-xl">
              <Fingerprint className="size-5 text-muted-foreground" aria-hidden />
              Clés d&apos;accès
            </CardTitle>
            <CardDescription>
              Connectez-vous sans mot de passe avec Touch ID, Windows Hello ou une clé de
              sécurité. Une clé d&apos;accès vérifiée satisfait aussi la double authentification
              obligatoire des rôles coach et admin ; la 2FA reste la méthode de secours.
            </CardDescription>
          </div>
          <Badge variant="outline">{passkeys.length}</Badge>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Chargement…</p>
        ) : passkeys.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Aucune clé d&apos;accès pour le moment.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-border/60">
            {passkeys.map((passkey) => (
              <li key={passkey.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <KeyRound className="size-4 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">{passkey.name || "Clé d'accès"}</p>
                  <p className="text-xs text-muted-foreground">
                    {passkey.deviceType === "multiDevice" ? "Synchronisée" : "Appareil unique"} ·
                    ajoutée le {formatDate(passkey.createdAt)}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => void removePasskey(passkey.id)}
                >
                  <Trash2 data-icon="inline-start" />
                  Supprimer
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-col gap-2 rounded-lg border border-border/60 p-3 sm:max-w-md">
          <Label htmlFor="passkey-name">Nom de la clé (facultatif)</Label>
          <Input
            id="passkey-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="MacBook, YubiKey…"
          />
          <Button
            type="button"
            className="w-fit"
            disabled={isBusy}
            onClick={() => void addPasskey()}
          >
            <Plus data-icon="inline-start" />
            Ajouter une clé d&apos;accès
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
