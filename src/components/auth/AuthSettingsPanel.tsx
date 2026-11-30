"use client";

import { useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { AuthFlow } from "@/components/auth/AuthFlow";
import { useAuth } from "@/components/auth/AuthProvider";
import { logoutUser } from "@/lib/api/auth";
import { toast } from "sonner";

/**
 * Account-page variant of the authentication surface: same `AuthFlow` as the
 * sidebar dialog, rendered inline when the visitor is logged out.
 */
export function AuthSettingsPanel() {
  const { user, isLoading, refresh, setUser } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogout = async () => {
    setIsSubmitting(true);
    try {
      await logoutUser();
      setUser(null);
      await refresh();
      toast.success("Déconnecté.");
      window.location.reload();
    } catch {
      toast.error("Déconnexion impossible.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold">Compte</h2>
      <Separator />

      {user ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Connecté en tant que{" "}
            <span className="font-semibold text-foreground">
              {`${user.firstName} ${user.lastName}`.trim()}
            </span>{" "}
            <span className="text-xs">({user.email})</span>.
            Vos candidatures et votre historique de recherche sont liés à votre compte.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="w-fit capitalize">
              {user.role}
            </Badge>
            <Badge variant={user.twoFactorEnabled ? "default" : "outline"} className="w-fit">
              {user.twoFactorEnabled || user.hasPasskey ? "MFA active" : "MFA à configurer"}
            </Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/account#securite">
                <ShieldCheck data-icon="inline-start" />
                Gérer ma sécurité
              </Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => void handleLogout()}
              disabled={isSubmitting || isLoading}
            >
              Se déconnecter
            </Button>
          </div>
        </div>
      ) : (
        <AuthFlow compact onDone={() => undefined} />
      )}
    </div>
  );
}
