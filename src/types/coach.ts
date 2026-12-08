import { JobApplication } from "@/types/application";
import { AuthUser, UserRole } from "@/types/auth";
import { SearchGoal } from "@/types/preferences";
import { BeneficiaryStage } from "@/types/beneficiaryStage";

export interface CoachGroupMember {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  lastSeenAt: string | null;
}

export interface CoachGroupSummary {
  id: number;
  name: string;
  createdAt: string;
  createdBy: {
    id: number;
    email: string;
    firstName: string;
    lastName: string;
  };
  managerCoachId: number | null;
  programId: number | null;
  programName: string | null;
  archivedAt: string | null;
  members: CoachGroupMember[];
  coaches: CoachGroupMember[];
}

export interface CoachUserSummary {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  aiPlan?: string;
  searchGoal: SearchGoal;
  beneficiaryStage: BeneficiaryStage;
  groupIds: number[];
  groupNames: string[];
  applicationCount: number;
  interviewCount: number;
  dueCount: number;
  acceptedCount: number;
  rejectedCount: number;
  inProgressCount: number;
  latestActivityAt: string | null;
  lastSeenAt: string | null;
  lastCoachActionAt: string | null;
  hasAcceptedStage: boolean;
  hasAcceptedJob: boolean;
  applications: JobApplication[];
}

export interface CoachDashboardData {
  viewer: AuthUser;
  users: CoachUserSummary[];
  /** Total users matching the scope, before pagination (for the UI counter). */
  totalUsers: number;
  groups: CoachGroupSummary[];
  availableCoaches: CoachGroupMember[];
}
