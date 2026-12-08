"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import {
  addCoachGroupCoach,
  addCoachGroupMember,
  archiveCoachGroup,
  createCoachGroup,
  deleteCoachGroup,
  removeCoachGroupCoach,
  removeCoachGroupMember,
} from "@/lib/api/coachGroups";
import { createBeneficiaryAccount } from "@/features/admin/adminApi";
import { SearchGoal } from "@/types/preferences";

interface ApiResult {
  response: Response;
  data: { error?: string };
}

interface UseAdminCohortsOptions {
  refresh: () => Promise<void> | void;
}

export function useAdminCohorts({ refresh }: UseAdminCohortsOptions) {
  const [isCreatingCohort, setIsCreatingCohort] = useState(false);
  const [isCreatingBeneficiary, setIsCreatingBeneficiary] = useState(false);

  const runAction = useCallback(
    async (action: () => Promise<ApiResult>, successMessage: string) => {
      try {
        const { response, data } = await action();
        if (!response.ok) {
          toast.error(data.error || "Action impossible.");
          return false;
        }
        toast.success(successMessage);
        await refresh();
        return true;
      } catch {
        toast.error("Action impossible.");
        return false;
      }
    },
    [refresh]
  );

  const createCohort = useCallback(
    async (name: string) => {
      setIsCreatingCohort(true);
      const ok = await runAction(() => createCoachGroup(name), "Cohorte créée.");
      setIsCreatingCohort(false);
      return ok;
    },
    [runAction]
  );

  const addMember = useCallback(
    async (groupId: number, userId: number) =>
      runAction(() => addCoachGroupMember(groupId, userId), "Bénéficiaire ajouté à la cohorte."),
    [runAction]
  );

  const removeMember = useCallback(
    async (groupId: number, userId: number) =>
      runAction(
        () => removeCoachGroupMember(groupId, userId),
        "Bénéficiaire retiré de la cohorte."
      ),
    [runAction]
  );

  const assignCoach = useCallback(
    async (groupId: number, coachUserId: number) =>
      runAction(() => addCoachGroupCoach(groupId, coachUserId), "Coach assigné à la cohorte."),
    [runAction]
  );

  const removeCoach = useCallback(
    async (groupId: number, coachUserId: number) =>
      runAction(
        () => removeCoachGroupCoach(groupId, coachUserId),
        "Coach retiré de la cohorte."
      ),
    [runAction]
  );

  const deleteCohort = useCallback(
    async (groupId: number) =>
      runAction(() => deleteCoachGroup(groupId), "Cohorte supprimée."),
    [runAction]
  );

  const archiveCohort = useCallback(
    async (groupId: number, archived: boolean) =>
      runAction(
        () => archiveCoachGroup(groupId, archived),
        archived ? "Cohorte archivée." : "Cohorte réactivée."
      ),
    [runAction]
  );

  const createAndAddBeneficiary = useCallback(
    async (
      groupId: number,
      input: { email: string; firstName: string; lastName: string; searchGoal?: SearchGoal }
    ) => {
      setIsCreatingBeneficiary(true);
      try {
        const { response, data } = await createBeneficiaryAccount(input);

        if (!response.ok || !data.user) {
          toast.error(data.error || "Création du bénéficiaire impossible.");
          return false;
        }

        const addResult = await addCoachGroupMember(groupId, data.user.id);
        if (!addResult.response.ok) {
          toast.error(addResult.data.error || "Bénéficiaire créé mais non ajouté à la cohorte.");
          return false;
        }

        toast.success("Bénéficiaire créé et ajouté à la cohorte.");
        await refresh();
        return true;
      } catch {
        toast.error("Création du bénéficiaire impossible.");
        return false;
      } finally {
        setIsCreatingBeneficiary(false);
      }
    },
    [refresh]
  );

  return {
    isCreatingCohort,
    isCreatingBeneficiary,
    createCohort,
    addMember,
    removeMember,
    assignCoach,
    removeCoach,
    deleteCohort,
    archiveCohort,
    createAndAddBeneficiary,
  };
}
