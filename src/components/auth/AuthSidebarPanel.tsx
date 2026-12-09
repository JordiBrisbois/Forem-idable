"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ChevronsUpDown, LogIn, LogOut, UserPlus, UserRound } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import { useAuth } from "@/components/auth/AuthProvider";
import { logoutUser } from "@/lib/api/auth";
import { toast } from "sonner";

// The sign-in form pulls in the Better Auth client and the passkey plugin.
// Load it when the dialog opens instead of on every page of the shell.
const AuthFlow = dynamic(() =>
  import("@/components/auth/AuthFlow").then((module) => module.AuthFlow)
);

type AuthMode = "signin" | "signup";

function getDisplayName(firstName: string, lastName: string) {
  return `${firstName} ${lastName}`.trim();
}

function getUserInitials(firstName: string, lastName: string, email: string) {
  const fullName = getDisplayName(firstName, lastName);
  if (fullName) {
    return fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((value) => value[0]?.toUpperCase() ?? "")
      .join("");
  }

  return email.slice(0, 2).toUpperCase();
}

function getRoleLabel(role: "user" | "coach" | "admin") {
  switch (role) {
    case "admin":
      return "Admin";
    case "coach":
      return "Coach";
    default:
      return "Utilisateur";
  }
}

export function AuthSidebarPanel() {
  const { user, isLoading, refresh, setUser } = useAuth();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const openDialog = (nextMode: AuthMode) => {
    setMode(nextMode);
    setIsOpen(true);
  };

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
    <>
      {user ? (
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="h-auto min-h-12"
                  aria-label="Ouvrir le menu du compte"
                >
                  <Avatar>
                    <AvatarFallback>
                      {getUserInitials(user.firstName, user.lastName, user.email)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid min-w-0 flex-1 text-left leading-tight">
                    <span className="truncate font-medium">
                      {getDisplayName(user.firstName, user.lastName) || user.email}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">{user.email}</span>
                  </div>
                  <ChevronsUpDown className="ml-auto text-muted-foreground" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-64" side="top" align="end" sideOffset={8}>
                <DropdownMenuLabel className="flex flex-col gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar>
                      <AvatarFallback>
                        {getUserInitials(user.firstName, user.lastName, user.email)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="grid min-w-0 flex-1 gap-0.5">
                      <span className="truncate font-medium">
                        {getDisplayName(user.firstName, user.lastName) || user.email}
                      </span>
                      <span className="truncate text-xs font-normal text-muted-foreground">
                        {user.email}
                      </span>
                    </div>
                  </div>
                  <Badge variant="secondary" className="w-fit">
                    {getRoleLabel(user.role)}
                  </Badge>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem asChild>
                    <Link href="/account">
                      <UserRound />
                      Mon compte
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={isSubmitting || isLoading}
                    onSelect={(event) => {
                      event.preventDefault();
                      void handleLogout();
                    }}
                  >
                    <LogOut />
                    Déconnexion
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      ) : null}

      {!user && !isLoading ? (
        <div className="flex flex-col gap-3 rounded-lg border border-border/60 bg-background/70 p-3">
          <div className="flex items-center gap-3">
            <Avatar>
              <AvatarFallback>?</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">Compte</p>
              <p className="text-xs text-muted-foreground">
                Connectez-vous ou créez un compte pour retrouver vos recherches.
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <Button type="button" size="sm" className="flex-1" onClick={() => openDialog("signin")}>
              <LogIn data-icon="inline-start" />
              Connexion
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1"
              onClick={() => openDialog("signup")}
            >
              <UserPlus data-icon="inline-start" />
              Inscription
            </Button>
          </div>
        </div>
      ) : null}

      {!user && isLoading ? (
        <div className="flex flex-col gap-3 rounded-lg border border-border/60 bg-background/70 p-3">
          <div className="flex items-center gap-3">
            <Skeleton className="size-8 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-40" />
            </div>
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-8 flex-1" />
            <Skeleton className="h-8 flex-1" />
          </div>
        </div>
      ) : null}

      {isOpen ? (
        <Dialog open onOpenChange={setIsOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogTitle className="sr-only">Connexion ou création de compte</DialogTitle>
            <DialogDescription className="sr-only">
              Connectez-vous par clé d&apos;accès ou mot de passe, ou créez un compte.
            </DialogDescription>
            <AuthFlow
              initialMode={mode}
              onModeChange={setMode}
              onDone={() => setIsOpen(false)}
            />
          </DialogContent>
        </Dialog>
      ) : null}
    </>
  );
}

