"use client";

import { useCallback, useEffect, useState } from "react";
import { Monitor, Smartphone, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

interface AuthSession {
  id: string;
  token?: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt: string;
  expiresAt: string;
  current?: boolean;
}

function deviceLabel(userAgent?: string | null): string {
  if (!userAgent) return "Appareil inconnu";
  if (/mobile|android|iphone|ipad/i.test(userAgent)) return "Appareil mobile";
  return "Ordinateur";
}

function formatDate(value: string): string {
  try {
    return new Intl.DateTimeFormat("fr-BE", { dateStyle: "medium", timeStyle: "short" }).format(
      new Date(value)
    );
  } catch {
    return value;
  }
}

/** Lists Better Auth sessions and lets the user close the other devices. */
export function SessionsSection() {
  const [sessions, setSessions] = useState<AuthSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [revoking, setRevoking] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/list-sessions", { cache: "no-store" });
      if (!response.ok) return;
      const data = (await response.json()) as AuthSession[] | { sessions?: AuthSession[] };
      setSessions(Array.isArray(data) ? data : (data.sessions ?? []));
    } catch {
      // Optional section: stay empty on failure.
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // State is written after the awaited fetch, not during the effect body; the
    // rule cannot see through the callback.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const revoke = async (sessionId: string) => {
    setRevoking(sessionId);
    try {
      const response = await fetch("/api/auth/revoke-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      if (!response.ok) {
        toast.error("Révocation impossible.");
        return;
      }
      toast.success("Session fermée.");
      await load();
    } catch {
      toast.error("Révocation impossible.");
    } finally {
      setRevoking(null);
    }
  };

  const revokeOthers = async () => {
    setRevoking("others");
    try {
      const response = await fetch("/api/auth/revoke-other-sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!response.ok) {
        toast.error("Révocation impossible.");
        return;
      }
      toast.success("Autres appareils déconnectés.");
      await load();
    } catch {
      toast.error("Révocation impossible.");
    } finally {
      setRevoking(null);
    }
  };

  const others = sessions.filter((session) => !session.current);

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-1">
            <CardTitle className="text-xl">Appareils connectés</CardTitle>
            <CardDescription>
              Les sessions actives sur votre compte. Fermez celles que vous ne reconnaissez pas.
            </CardDescription>
          </div>
          {others.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void revokeOthers()}
              disabled={revoking !== null}
            >
              <Trash2 data-icon="inline-start" />
              Déconnecter les autres
            </Button>
          ) : null}
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Chargement des sessions…</p>
        ) : sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune session active.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border/60">
            {sessions.map((session) => (
              <li key={session.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="text-muted-foreground">
                  {/mobile|android|iphone|ipad/i.test(session.userAgent ?? "") ? (
                    <Smartphone className="size-4" aria-hidden />
                  ) : (
                    <Monitor className="size-4" aria-hidden />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    {deviceLabel(session.userAgent)}
                    {session.current ? (
                      <Badge variant="secondary" className="ml-2">
                        Cet appareil
                      </Badge>
                    ) : null}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {session.ipAddress ? `${session.ipAddress} · ` : ""}
                    Créée le {formatDate(session.createdAt)}
                  </p>
                </div>
                {session.current ? null : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void revoke(session.id)}
                    disabled={revoking !== null}
                  >
                    Fermer
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
