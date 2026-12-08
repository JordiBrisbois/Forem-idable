"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { useToastFeedback } from "@/hooks/useToastFeedback";
import { CoachAdminSection } from "@/features/coach/components/CoachAdminSection";
import { useAdminPageState } from "@/features/admin/useAdminPageState";
import { AdminAccountDeletionRequestsSection } from "@/features/admin/components/AdminAccountDeletionRequestsSection";
import { AdminApiKeysSection } from "@/features/admin/components/AdminApiKeysSection";
import { AdminCohortsSection } from "@/features/admin/components/AdminCohortsSection";
import { AdminCreateCoachDialog } from "@/features/admin/components/AdminCreateCoachDialog";
import { AdminComplianceSection } from "@/features/admin/components/AdminComplianceSection";
import { AdminLegalHoldDialog } from "@/features/admin/components/AdminLegalHoldDialog";
import { AdminFeaturedSearchesSection } from "@/features/admin/components/AdminFeaturedSearchesSection";
import { AdminAuditLogsSection } from "@/features/admin/components/AdminAuditLogsSection";
import { AdminAiQuotasSection } from "@/features/admin/components/AdminAiQuotasSection";
import { AdminCoachingSection } from "@/features/admin/components/AdminCoachingSection";
import { AdminUsersSection } from "@/features/admin/components/AdminUsersSection";
import {
  AdminSectionNav,
  type AdminSectionId,
  ADMIN_SECTIONS,
} from "@/features/admin/components/AdminSectionNav";
import { AdminOverviewSection } from "@/features/admin/components/AdminOverviewSection";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TwoFactorRequiredCard } from "@/components/auth/TwoFactorRequiredCard";
import { isMfaSatisfied } from "@/lib/auth/permissions";

function isAdminSection(value: string | null): value is AdminSectionId {
  return ADMIN_SECTIONS.some((section) => section.id === value);
}

function AdminPageSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
      <Skeleton className="h-28 w-full rounded-2xl" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-64 w-full rounded-2xl" />
    </div>
  );
}

function AdminPageContent() {
  const page = useAdminPageState();
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedSection = searchParams.get("section");
  // Derived from the URL rather than copied into state, so a sidebar link (which
  // changes the query without remounting) switches sections immediately, and a
  // deep link / reload keeps the current section.
  const section: AdminSectionId = isAdminSection(requestedSection)
    ? requestedSection
    : "overview";
  const [isLegalHoldDialogOpen, setIsLegalHoldDialogOpen] = useState(false);
  const [isCreateCoachOpen, setIsCreateCoachOpen] = useState(false);
  const [legalHoldDraft, setLegalHoldDraft] = useState<{
    targetType: "user" | "conversation" | "application";
    targetId: number | null;
  } | null>(null);
  const isInitialPageLoading = page.isAuthLoading || (page.isLoading && !page.dashboard);

  const legalHoldUserTargets = useMemo(
    () =>
      (page.dashboard?.users ?? []).map((entry) => ({
        id: entry.id,
        email: entry.email,
        firstName: entry.firstName,
        lastName: entry.lastName,
        role: entry.role,
      })),
    [page.dashboard?.users]
  );

  const handleLegalHoldDialogOpenChange = useCallback((open: boolean) => {
    setIsLegalHoldDialogOpen(open);
    if (!open) setLegalHoldDraft(null);
  }, []);

  const openUserLegalHoldDialog = useCallback((userId: number) => {
    setLegalHoldDraft({ targetType: "user", targetId: userId });
    setIsLegalHoldDialogOpen(true);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const legacyHash = window.location.hash.replace("#", "");
    if (!isAdminSection(legacyHash)) return;
    // Back-compat: old deep links used /admin#audit. Rewrite them to the query
    // form so the section is derived from one source of truth (the URL query).
    window.history.replaceState({}, "", `?section=${legacyHash}`);
  }, []);

  const changeSection = useCallback(
    (next: AdminSectionId) => {
      const params = new URLSearchParams(window.location.search);
      if (next === "overview") {
        params.delete("section");
      } else {
        params.set("section", next);
      }
      const query = params.toString();
      router.replace(query ? `${window.location.pathname}?${query}` : window.location.pathname, {
        scroll: false,
      });
    },
    [router]
  );

  const loadAuditLogs = page.loadAuditLogs;

  useEffect(() => {
    if (section !== "audit") return;
    // The audit tab is read-only: refetch on entry so actions performed in
    // another section appear without a full page reload.
    void loadAuditLogs();
  }, [section, loadAuditLogs]);

  useToastFeedback(page.feedback, { title: "Administration" });
  useToastFeedback(page.apiKeysFeedback, { title: "Clés API admin" });
  useToastFeedback(page.featuredSearchesFeedback, { title: "Recherches mises en avant" });
  useToastFeedback(page.deletionRequestsFeedback, { title: "Demandes de suppression" });
  useToastFeedback(page.legalHoldsFeedback, { title: "Legal holds" });
  useToastFeedback(page.disclosureLogsFeedback, { title: "Disclosure logs" });
  useToastFeedback(page.auditLogsFeedback, { title: "Audit logs" });

  if (isInitialPageLoading) return <AdminPageSkeleton />;

  if (
    page.user &&
    !isMfaSatisfied(page.user) &&
    page.user.role !== "user" &&
    process.env.NEXT_PUBLIC_AUTH_DISABLE_2FA_ENFORCEMENT !== "1"
  ) {
    return <TwoFactorRequiredCard />;
  }

  if (!page.user || !page.isAuthorized) {
    return (
      <Card className="mx-auto max-w-3xl">
        <CardContent className="p-8">
          <h1 className="text-2xl font-black tracking-tight">Accès réservé</h1>
          <p className="mt-2 text-muted-foreground">
            Cette page est réservée aux comptes admin.
          </p>
        </CardContent>
      </Card>
    );
  }

  const users = page.dashboard?.users ?? [];
  const groups = page.dashboard?.groups ?? [];
  const counts = {
    users: users.length,
    beneficiaries: users.filter((entry) => entry.role === "user").length,
    coaches: users.filter((entry) => entry.role === "coach" || entry.role === "admin").length,
    groups: groups.filter((group) => !group.archivedAt).length,
    pendingDeletions: page.deletionRequests.filter((entry) => entry.status === "pending").length,
    activeKeys: page.apiKeyStats.active,
    legalHolds: page.legalHolds.length,
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 animate-in fade-in duration-500">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ShieldCheck className="size-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-black tracking-tight">Administration</h1>
            <p className="text-sm text-muted-foreground">
              Comptes, cohortes, quotas IA et conformité.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">admin</Badge>
          <span className="text-xs text-muted-foreground">{page.user.email}</span>
        </div>
      </header>

      <AdminSectionNav section={section} onChange={changeSection} />

      <div className="flex flex-col gap-4">

      {section === "overview" ? (
        <AdminOverviewSection
          counts={counts}
          auditLogs={page.auditLogs}
          onNavigate={changeSection}
        />
      ) : null}

      {section === "coaching" ? <AdminCoachingSection /> : null}

      {section === "utilisateurs" ? (
        <AdminUsersSection
          users={users}
          isLoading={page.isLoading}
          currentUserId={page.user.id}
          onRefresh={() => page.loadDashboard()}
          onPromoteCoach={page.promoteCoach}
          onDemoteCoach={page.demoteCoach}
          onUpdateUser={page.updateUser}
          onDeleteUser={page.deleteUser}
          onSetPlan={page.setUserPlan}
          onCreateUser={page.createUser}
        />
      ) : null}

      {section === "cohortes" ? (
        <AdminCohortsSection
          groups={groups}
          users={users}
          isLoading={page.isLoading}
          onRefresh={() => page.loadDashboard()}
        />
      ) : null}

      {section === "coachs" ? (
        <CoachAdminSection
          coaches={page.managedCoaches}
          groups={groups}
          promotableUsers={page.promotableUsers}
          isPromoteCoachOpen={page.isPromoteCoachOpen}
          onPromoteCoachOpenChange={page.setIsPromoteCoachOpen}
          onPromoteCoach={(userId) => void page.promoteCoach(userId)}
          onDemoteCoach={(userId) => void page.demoteCoach(userId)}
          onOpenCreateCoach={() => setIsCreateCoachOpen(true)}
        />
      ) : null}

      {section === "ia" ? <AdminAiQuotasSection /> : null}

      {section === "recherches" ? (
        <AdminFeaturedSearchesSection
          featuredSearches={page.featuredSearches}
          isLoading={page.isFeaturedSearchesLoading}
          isSaving={page.isSavingFeaturedSearch}
          savingId={page.savingFeaturedSearchId}
          isDeleting={page.isDeletingFeaturedSearch}
          onRefresh={() => void page.loadFeaturedSearches()}
          onCreate={(payload) => page.createFeaturedSearch(payload)}
          onUpdate={(id, payload) => page.updateFeaturedSearch(id, payload)}
          onDelete={(id) => page.deleteFeaturedSearch(id)}
        />
      ) : null}

      {section === "cles-api" ? (
        <AdminApiKeysSection
          apiKeys={page.apiKeys}
          isLoading={page.isApiKeysLoading}
          isRevoking={page.isRevokingApiKey}
          revokeTarget={page.revokeTarget}
          onRefresh={() => void page.loadApiKeys()}
          onRevokeRequest={page.setRevokeTarget}
          onRevokeConfirm={() => void page.revokeApiKey()}
          onRevokeDialogOpenChange={(open) => !open && page.setRevokeTarget(null)}
        />
      ) : null}

      {section === "suppression-comptes" ? (
        <AdminAccountDeletionRequestsSection
          requests={page.deletionRequests}
          isLoading={page.isDeletionRequestsLoading}
          reviewingId={page.reviewingDeletionRequestId}
          onRefresh={() => void page.loadDeletionRequests()}
          onRequestLegalHold={(user) => openUserLegalHoldDialog(user.id)}
          onReview={(input) => page.reviewDeletionRequest(input)}
        />
      ) : null}

      {section === "conformite" ? (
        <AdminComplianceSection
          userTargets={legalHoldUserTargets}
          legalHolds={page.legalHolds}
          disclosureLogs={page.disclosureLogs}
          legalHoldDialogOpen={isLegalHoldDialogOpen}
          onLegalHoldDialogOpenChange={handleLegalHoldDialogOpenChange}
          legalHoldDraft={legalHoldDraft}
          isLegalHoldsLoading={page.isLegalHoldsLoading}
          isDisclosureLogsLoading={page.isDisclosureLogsLoading}
          isCreatingLegalHold={page.isCreatingLegalHold}
          isReleasingLegalHold={page.isReleasingLegalHold}
          isCreatingDisclosureLog={page.isCreatingDisclosureLog}
          onRefreshLegalHolds={() => void page.loadLegalHolds()}
          onRefreshDisclosureLogs={() => void page.loadDisclosureLogs()}
          onCreateLegalHold={(payload) => page.createLegalHold(payload)}
          onReleaseLegalHold={(id) => page.releaseLegalHold(id)}
          onCreateDisclosureLog={(payload) => page.createDisclosureLog(payload)}
        />
      ) : null}

      {section === "audit" ? (
        <AdminAuditLogsSection
          auditLogs={page.auditLogs}
          isLoading={page.isAuditLogsLoading}
          onRefresh={() => void page.loadAuditLogs()}
        />
      ) : null}

      </div>

      <AdminCreateCoachDialog
        open={isCreateCoachOpen}
        onOpenChange={setIsCreateCoachOpen}
        onCreated={() => page.loadDashboard()}
      />

      {section !== "conformite" ? (
        <AdminLegalHoldDialog
          open={isLegalHoldDialogOpen}
          onOpenChange={handleLegalHoldDialogOpenChange}
          isCreating={page.isCreatingLegalHold}
          userTargets={legalHoldUserTargets}
          legalHoldDraft={legalHoldDraft}
          onCreateLegalHold={(payload) => page.createLegalHold(payload)}
        />
      ) : null}
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AdminPageContent />
    </Suspense>
  );
}
