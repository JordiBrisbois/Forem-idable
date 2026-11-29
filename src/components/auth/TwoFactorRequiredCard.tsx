"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

/** Shown to staff roles before they can use privileged pages. */
export function TwoFactorRequiredCard() {
  return (
    <Card className="mx-auto max-w-3xl gap-0 py-0">
      <CardContent className="flex flex-col gap-3 p-8">
        <p className="flex items-center gap-2 text-sm font-medium text-amber-700 dark:text-amber-400">
          <ShieldAlert className="size-4" aria-hidden />
          Double authentification requise
        </p>
        <h1 className="text-2xl font-black tracking-tight">Activez la 2FA pour continuer</h1>
        <p className="text-muted-foreground">
          Les espaces coach et administration demandent un second facteur. Activez-le depuis
          vos réglages de sécurité, puis revenez ici.
        </p>
        <Button asChild className="w-fit">
          <Link href="/account#securite">Ouvrir mes réglages de sécurité</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
