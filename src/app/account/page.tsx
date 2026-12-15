"use client";

import { useCallback, useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Bell,
  Database,
  FileText,
  KeyRound,
  LayoutDashboard,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { AccountAccessPrompt } from "@/components/auth/AccountAccessPrompt";
import { SectionHeader } from "@/components/section-header";
import { runtimeConfig } from "@/config/runtime";
import { useAuth } from "@/components/auth/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useSettings } from "@/hooks/useSettings";
import { useAccountApiKeys } from "@/hooks/useAccountApiKeys";
import { useToastFeedback } from "@/hooks/useToastFeedback";
import { CvProfilesSection } from "@/features/cv/components/CvProfilesSection";
import { useCvProfiles } from "@/features/cv/hooks/useCvProfiles";
import { canCoach } from "@/lib/authz";
import { ApiKeyFormValues, apiKeySchema } from "./account.schemas";
import { useProfileForm } from "./hooks/useProfileForm";
import { usePasswordForm } from "./hooks/usePasswordForm";
import { useDataExports } from "./hooks/useDataExports";
import { useAccountDeletion } from "./hooks/useAccountDeletion";
import { AccountDeletionSection } from "./components/AccountDeletionSection";
import { JobAlertsSection } from "./components/JobAlertsSection";
import { ApiKeysSection } from "./components/ApiKeysSection";
import { DataExportSection } from "./components/DataExportSection";
import { PasswordSection } from "./components/PasswordSection";
import { ProfileSection } from "./components/ProfileSection";
import { SearchPreferencesSection } from "./components/SearchPreferencesSection";
import { TwoFactorSection } from "./components/TwoFactorSection";
import { SessionsSection } from "./components/SessionsSection";
import { PasskeysSection } from "./components/PasskeysSection";

type AccountSection = "overview" | "profile" | "cv" | "alerts" | "security" | "data" | "api";

const SECTIONS: Array<{ id: AccountSection; label: string }> = [
  { id: "overview", label: "Vue d'ensemble" },
  { id: "profile", label: "Profil" },
  { id: "cv", label: "Mes CV" },
  { id: "alerts", label: "Alertes" },
  { id: "security", label: "Sécurité" },
  { id: "data", label: "Données" },
];

function isSection(value: string | null): value is AccountSection {
  return SECTIONS.some((section) => section.id === value) || value === "api";
}

function setSectionInUrl(section: AccountSection) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (section === "overview") url.searchParams.delete("section");
  else url.searchParams.set("section", section);
  window.history.replaceState({}, "", url);
}

function AccountPageSkeleton() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <Skeleton className="h-32 w-full rounded-2xl" />
      <Skeleton className="h-10 w-full max-w-3xl" />
      <Skeleton className="h-72 w-full rounded-2xl" />
    </div>
  );
}

function initials(firstName: string, lastName: string, email: string): string {
  const value = `${firstName.charAt(0)}${lastName.charAt(0)}`.trim();
  return value || email.charAt(0).toUpperCase() || "?";
}

export default function AccountPage() {
  const { user, isLoading } = useAuth();
  const { settings, updateSettings, isLoaded: isSettingsLoaded } = useSettings();
  const profile = useProfileForm();
  const password = usePasswordForm();
  const dataExports = useDataExports();
  const accountDeletion = useAccountDeletion();
  const [section, setSection] = useState<AccountSection>("overview");

  const apiKeyForm = useForm<ApiKeyFormValues>({
    resolver: zodResolver(apiKeySchema),
    mode: "onChange",
    defaultValues: { name: "", expiry: "none" },
  });
  const [currentApiKeyName = "", currentApiKeyExpiry = "none"] = useWatch({
    control: apiKeyForm.control,
    name: ["name", "expiry"],
  });

  const canManageApiKeys = canCoach(user?.role);
  const apiKeys = useAccountApiKeys({ enabled: canManageApiKeys });
  const cvProfiles = useCvProfiles(Boolean(user) && section === "cv");

  useToastFeedback(profile.feedback, { title: "Mise à jour du profil" });
  useToastFeedback(password.feedback, { title: "Mot de passe" });
  useToastFeedback(apiKeys.feedback, { title: "Clés API" });
  useToastFeedback(dataExports.feedback, { title: "Export de données" });
  useToastFeedback(accountDeletion.feedback, { title: "Suppression du compte" });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const requested = new URLSearchParams(window.location.search).get("section");
    if (isSection(requested)) {
      // Deep-link section; runs once on mount (client-only URL read).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSection(requested);
    }
  }, []);

  const changeSection = useCallback((next: string) => {
    if (!isSection(next)) return;
    setSection(next);
    setSectionInUrl(next);
  }, []);

  const createApiKey = useCallback(
    async (values: ApiKeyFormValues) => {
      const wasCreated = await apiKeys.createApiKey(values);
      if (!wasCreated) return;
      apiKeyForm.reset({ name: "", expiry: "none" });
    },
    [apiKeyForm, apiKeys],
  );

  const handleSearchModeChange = useCallback(
    (value: "AND" | "OR") => {
      updateSettings({ defaultSearchMode: value });
    },
    [updateSettings],
  );

  if (isLoading || !isSettingsLoaded) return <AccountPageSkeleton />;

  if (!user) {
    return (
      <AccountAccessPrompt
        title="Mon compte"
        description="Connectez-vous pour gérer votre profil, vos CV et vos paramètres."
        summary="Avec un compte, vous retrouvez votre suivi, vos CV et vos préférences."
      />
    );
  }

  const displayName = `${user.firstName} ${user.lastName}`.trim() || user.email;
  const canSubmitApiKey =
    !apiKeys.isCreating && currentApiKeyName.trim().length > 0 && apiKeyForm.formState.isValid;

  const overviewCards = [
    {
      icon: UserRound,
      title: "Profil",
      description: "Nom, prénom et préférences de recherche.",
      action: "Modifier",
      section: "profile" as const,
    },
    {
      icon: FileText,
      title: "Mes CV",
      description: "Jusqu'à 5 CV, un par défaut proposé sur les offres.",
      action: "Gérer mes CV",
      section: "cv" as const,
    },
    {
      icon: Bell,
      title: "Alertes",
      description: "Recherches enregistrées et emails quotidiens.",
      action: "Voir mes alertes",
      section: "alerts" as const,
    },
    {
      icon: ShieldCheck,
      title: "Sécurité",
      description: "Mot de passe, 2FA, passkeys et sessions.",
      action: "Gérer la sécurité",
      section: "security" as const,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 animate-in fade-in duration-500">
      <header className="flex flex-col gap-4 rounded-2xl border bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-lg font-semibold text-primary">
            {initials(user.firstName, user.lastName, user.email)}
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-black tracking-tight">Mon compte</h1>
            <p className="truncate text-sm font-medium text-foreground">{displayName}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          </div>
        </div>
        <Badge variant="secondary" className="w-fit px-3 py-1 text-sm capitalize">
          {user.role}
        </Badge>
      </header>

      <div className="flex flex-col gap-4">
        <div
          role="tablist"
          aria-label="Sections du compte"
          className="flex w-full flex-wrap gap-1 rounded-lg bg-muted p-1"
        >
          {SECTIONS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={section === item.id}
              className="rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground data-[active=true]:bg-background data-[active=true]:text-foreground data-[active=true]:shadow-sm"
              data-active={section === item.id}
              onClick={() => changeSection(item.id)}
            >
              {item.label}
            </button>
          ))}
          {canManageApiKeys ? (
            <button
              type="button"
              role="tab"
              aria-selected={section === "api"}
              className="rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground data-[active=true]:bg-background data-[active=true]:text-foreground data-[active=true]:shadow-sm"
              data-active={section === "api"}
              onClick={() => changeSection("api")}
            >
              API
            </button>
          ) : null}
        </div>

        {section === "overview" ? (
          <div className="flex flex-col gap-4">
            <SectionHeader
              icon={LayoutDashboard}
              title="Vue d'ensemble"
              description="Un raccourci vers chaque réglage de votre compte."
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {overviewCards.map((card) => (
                <Card key={card.title} className="min-w-0 shadow-sm">
                  <CardContent className="flex items-start gap-3 p-5">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                      <card.icon className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{card.title}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">{card.description}</p>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mt-2 h-8 px-2"
                        onClick={() => changeSection(card.section)}
                      >
                        {card.action}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ) : null}

        {section === "profile" ? (
          <div className="flex flex-col gap-4">
            <SectionHeader
              icon={UserRound}
              title="Profil et préférences"
              description="Votre identité et le mode de recherche par défaut."
            />
            <Card className="shadow-sm">
              <CardContent className="flex flex-col gap-6 p-5 sm:p-6">
                <ProfileSection
                  form={profile.form}
                  canSubmit={profile.canSubmit}
                  isSubmitting={profile.isSaving}
                  onSubmit={profile.save}
                />
                <Separator />
                <SearchPreferencesSection
                  value={settings.defaultSearchMode}
                  onChange={handleSearchModeChange}
                />
              </CardContent>
            </Card>
          </div>
        ) : null}

        {section === "cv" ? (
          <div className="flex flex-col gap-4">
            <CvProfilesSection
              profiles={cvProfiles.status?.profiles ?? []}
              isLoading={cvProfiles.isLoading}
              isUploading={cvProfiles.isUploading}
              onUpload={cvProfiles.upload}
              onRename={cvProfiles.rename}
              onMakeDefault={cvProfiles.makeDefault}
              onDelete={cvProfiles.remove}
            />
            {cvProfiles.error ? (
              <p role="alert" className="text-sm text-destructive">
                {cvProfiles.error}
              </p>
            ) : null}
          </div>
        ) : null}

        {section === "alerts" ? (
          runtimeConfig.features.jobSearch ? (
            <JobAlertsSection enabled={Boolean(user)} />
          ) : null
        ) : null}

        {section === "security" ? (
          <div className="flex flex-col gap-4">
            <SectionHeader
              icon={ShieldCheck}
              title="Sécurité"
              description="Mot de passe, double authentification, passkeys et appareils connectés."
            />
            <div className="flex flex-col gap-4">
              <Card className="shadow-sm">
                <CardContent className="p-5 sm:p-6">
                  <PasswordSection
                    form={password.form}
                    canSubmit={password.canSubmit}
                    isSubmitting={password.isSaving}
                    onSubmit={password.save}
                  />
                </CardContent>
              </Card>
              <TwoFactorSection />
              <PasskeysSection />
              <SessionsSection />
            </div>
          </div>
        ) : null}

        {section === "data" ? (
          <div className="flex flex-col gap-4">
            <SectionHeader
              icon={Database}
              title="Données"
              description="Exportez vos données ou demandez leur suppression."
            />
            <div className="grid gap-4 xl:grid-cols-2">
              <DataExportSection
                requests={dataExports.requests}
                isLoading={dataExports.isLoading}
                isExporting={dataExports.isGenerating}
                onCreate={dataExports.generate}
                onDownload={dataExports.download}
              />
              <AccountDeletionSection
                requests={accountDeletion.requests}
                isLoading={accountDeletion.isLoading}
                isSubmitting={accountDeletion.isSubmitting}
                onSubmit={accountDeletion.submit}
                onCancel={accountDeletion.cancel}
              />
            </div>
          </div>
        ) : null}

        {canManageApiKeys && section === "api" ? (
          <div className="flex flex-col gap-4">
            <SectionHeader
              icon={KeyRound}
              title="Clés API"
              description="Lecture seule, pour Excel, Power Query ou une intégration externe."
            />
            <ApiKeysSection
              form={apiKeyForm}
              apiKeys={apiKeys.apiKeys}
              newApiKey={apiKeys.newApiKey}
              isLoading={apiKeys.isLoading}
              isCreating={apiKeys.isCreating}
              canSubmit={canSubmitApiKey}
              currentExpiry={currentApiKeyExpiry}
              revokingApiKeyId={apiKeys.revokingApiKeyId}
              onSubmit={createApiKey}
              onCopy={apiKeys.copyApiKey}
              onRevoke={apiKeys.revokeApiKey}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
