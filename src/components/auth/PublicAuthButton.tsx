"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";

// The dialog holds the Better Auth client, the passkey plugin and the 2FA
// challenge. Visitors who never sign in do not download any of it.
const AuthRequiredDialog = dynamic(() =>
  import("@/components/auth/AuthRequiredDialog").then(
    (module) => module.AuthRequiredDialog
  )
);

/** Sign-in entry point of the public shell, for visitors without a session. */
export function PublicAuthButton() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        size="sm"
        className="gap-2 rounded-full"
        onClick={() => setIsOpen(true)}
      >
        <LogIn className="size-4" />
        Connexion
      </Button>
      {isOpen ? <AuthRequiredDialog open onOpenChange={setIsOpen} /> : null}
    </>
  );
}
