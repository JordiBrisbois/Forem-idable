"use client";

import { useCallback, useState } from "react";
import {
  createAdminDisclosureLog,
  createAdminLegalHold,
  releaseAdminLegalHold,
  reviewAdminAccountDeletionRequest,
} from "@/features/admin/adminApi";
import type { useAdminResource } from "@/features/admin/hooks/useAdminResource";
import type {
  AdminAccountDeletionRequest,
  AdminDisclosureLog,
  AdminLegalHold,
} from "@/features/admin/adminApi";

type DeletionRequestsState = ReturnType<typeof useAdminResource<AdminAccountDeletionRequest>>;
type LegalHoldsState = ReturnType<typeof useAdminResource<AdminLegalHold>>;
type DisclosureLogsState = ReturnType<typeof useAdminResource<AdminDisclosureLog>>;

interface UseAdminComplianceActionsOptions {
  deletionRequestsState: DeletionRequestsState;
  legalHoldsState: LegalHoldsState;
  disclosureLogsState: DisclosureLogsState;
}

export function useAdminComplianceActions({
  deletionRequestsState,
  legalHoldsState,
  disclosureLogsState,
}: UseAdminComplianceActionsOptions) {
  const [reviewingDeletionRequestId, setReviewingDeletionRequestId] = useState<number | null>(null);
  const [isCreatingLegalHold, setIsCreatingLegalHold] = useState(false);
  const [isReleasingLegalHold, setIsReleasingLegalHold] = useState(false);
  const [isCreatingDisclosureLog, setIsCreatingDisclosureLog] = useState(false);

  const reviewDeletionRequest = useCallback(
    async (input: {
      id: number;
      action: "approve" | "reject" | "complete";
      reviewNote?: string;
    }) => {
      setReviewingDeletionRequestId(input.id);

      try {
        const { response, data } = await reviewAdminAccountDeletionRequest(input.id, {
          action: input.action,
          reviewNote: input.reviewNote,
        });

        if (!response.ok) {
          deletionRequestsState.setFeedback(data.error || "Traitement impossible.");
          return false;
        }

        if (input.action === "complete") {
          deletionRequestsState.setItems((current) =>
            current.filter((entry) => entry.id !== input.id),
          );
          deletionRequestsState.setFeedback("Suppression finalisée.");
        } else if (data.request) {
          const request = data.request;
          deletionRequestsState.setItems((current) =>
            current.map((entry) =>
              entry.id === input.id
                ? {
                    ...entry,
                    ...request,
                    user: request.user ?? entry.user,
                  }
                : entry,
            ),
          );
          deletionRequestsState.setFeedback(
            input.action === "approve" ? "Demande approuvée." : "Demande refusée.",
          );
        }

        return true;
      } catch {
        deletionRequestsState.setFeedback("Traitement impossible.");
        return false;
      } finally {
        setReviewingDeletionRequestId(null);
      }
    },
    [deletionRequestsState],
  );

  const createLegalHold = useCallback(
    async (payload: {
      targetType: "user" | "conversation" | "application";
      targetId: number;
      reason: string;
    }) => {
      setIsCreatingLegalHold(true);

      try {
        const { response, data } = await createAdminLegalHold(payload);

        if (!response.ok || !data.hold) {
          legalHoldsState.setFeedback(data.error || "Création du legal hold impossible.");
          return false;
        }

        legalHoldsState.setItems((current) => [
          data.hold!,
          ...current.filter((entry) => entry.id !== data.hold!.id),
        ]);
        legalHoldsState.setFeedback("Legal hold créé.");
        return true;
      } catch {
        legalHoldsState.setFeedback("Création du legal hold impossible.");
        return false;
      } finally {
        setIsCreatingLegalHold(false);
      }
    },
    [legalHoldsState],
  );

  const releaseLegalHold = useCallback(
    async (id: number) => {
      setIsReleasingLegalHold(true);

      try {
        const { response, data } = await releaseAdminLegalHold(id);

        if (!response.ok) {
          legalHoldsState.setFeedback(data.error || "Libération du legal hold impossible.");
          return false;
        }

        legalHoldsState.setItems((current) => current.filter((entry) => entry.id !== id));
        legalHoldsState.setFeedback("Legal hold libéré.");
        return true;
      } catch {
        legalHoldsState.setFeedback("Libération du legal hold impossible.");
        return false;
      } finally {
        setIsReleasingLegalHold(false);
      }
    },
    [legalHoldsState],
  );

  const createDisclosureLog = useCallback(
    async (payload: {
      requestType?: "authority_request" | "litigation" | "other";
      authorityName: string;
      legalBasis?: string;
      targetType: "user" | "conversation" | "application" | "export" | "other";
      targetId?: number;
      scopeSummary: string;
      exportReference?: string;
    }) => {
      setIsCreatingDisclosureLog(true);

      try {
        const { response, data } = await createAdminDisclosureLog(payload);

        if (!response.ok || !data.log) {
          disclosureLogsState.setFeedback(data.error || "Journalisation impossible.");
          return false;
        }

        await disclosureLogsState.load();
        disclosureLogsState.setFeedback("Disclosure log ajouté.");
        return true;
      } catch {
        disclosureLogsState.setFeedback("Journalisation impossible.");
        return false;
      } finally {
        setIsCreatingDisclosureLog(false);
      }
    },
    [disclosureLogsState],
  );

  return {
    reviewingDeletionRequestId,
    isCreatingLegalHold,
    isReleasingLegalHold,
    isCreatingDisclosureLog,
    reviewDeletionRequest,
    createLegalHold,
    releaseLegalHold,
    createDisclosureLog,
  };
}
