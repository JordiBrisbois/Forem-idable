"use client";

import { AuthFlow } from "@/components/auth/AuthFlow";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type AuthMode = "login" | "register";

interface AuthRequiredDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: AuthMode;
  title?: string;
  description?: string;
  onSuccess?: () => Promise<void> | void;
}

/**
 * Modal wrapper around the single AuthFlow surface.
 *
 * The CV, application and home flows all require authentication from a dialog;
 * they must offer the same passkey, password and 2FA experience as the sidebar.
 */
export function AuthRequiredDialog({
  open,
  onOpenChange,
  mode = "login",
  title,
  description,
  onSuccess,
}: AuthRequiredDialogProps) {
  const initialMode = mode === "register" ? "signup" : "signin";

  const finish = () => {
    void Promise.resolve(onSuccess?.()).finally(() => onOpenChange(false));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {title ?? (mode === "register" ? "Créer un compte" : "Connexion")}
          </DialogTitle>
          <DialogDescription>
            {description ??
              (mode === "register"
                ? "Créez un compte pour conserver vos recherches et vos analyses."
                : "Connectez-vous par clé d’accès ou mot de passe.")}
          </DialogDescription>
        </DialogHeader>
        <AuthFlow initialMode={initialMode} onDone={finish} compact />
      </DialogContent>
    </Dialog>
  );
}
