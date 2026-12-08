import "server-only";
import {
  loadScopedUserSummaries,
  loadVisibleGroup,
} from "@/lib/server/coach";
import { recordAuditEvent } from "@/lib/server/auditLog";
import { NotFoundError } from "@/lib/server/errors";
import type { CoachCapableUser } from "@/lib/server/coachGroups";
import type { CoachUserSummary } from "@/types/coach";

export interface ExportOptions {
  actor: CoachCapableUser;
  cohortId?: number;
  format: "xlsx" | "csv";
}

function safeCell(value: unknown): string {
  const text = value == null ? "" : String(value);
  // Spreadsheet formula injection: force text for values starting with a
  // formula prefix. This must happen before CSV or XLSX serialization.
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

interface ExportRow {
  participant: string;
  email: string;
  cohorts: string;
  stage: string;
  company: string;
  role: string;
  status: string;
  appliedAt: string;
  followUp: string;
  interview: string;
  applications: number;
}

function rowsForUsers(users: CoachUserSummary[]): ExportRow[] {
  return users.flatMap((user) =>
    user.applications.length === 0
      ? [
          {
            participant: `${user.firstName} ${user.lastName}`.trim(),
            email: user.email,
            cohorts: user.groupNames.join(" • "),
            stage: user.beneficiaryStage,
            company: "",
            role: "",
            status: "",
            appliedAt: "",
            followUp: "",
            interview: "",
            applications: user.applicationCount,
          },
        ]
      : user.applications.map((application): ExportRow => ({
          participant: `${user.firstName} ${user.lastName}`.trim(),
          email: user.email,
          cohorts: user.groupNames.join(" • "),
          stage: user.beneficiaryStage,
          company: application.job.company ?? "",
          role: application.job.title,
          status: application.status,
          appliedAt: application.appliedAt,
          followUp: application.followUpDueAt,
          interview: application.interviewAt ?? "",
          applications: user.applicationCount,
        }))
  );
}

export async function buildCoachExport(options: ExportOptions): Promise<{
  body: Buffer | string;
  contentType: string;
  fileName: string;
  rowCount: number;
  cohortName: string | null;
}> {
  // A cohort export scopes to that group in SQL (`WHERE group_id = $1`); an
  // all-participants export loads every user the actor may see. Neither rebuilds
  // the full dashboard just to read user applications.
  let cohortName: string | null = null;
  let users: CoachUserSummary[];

  if (options.cohortId) {
    const cohort = await loadVisibleGroup(options.actor, options.cohortId);
    if (!cohort) {
      throw new NotFoundError("Cohorte introuvable.");
    }
    cohortName = cohort.name;
    users = (
      await loadScopedUserSummaries(options.actor, { groupId: options.cohortId })
    ).users;
  } else {
    users = (await loadScopedUserSummaries(options.actor)).users;
  }

  const rows = rowsForUsers(users);
  const date = new Date().toISOString().slice(0, 10);
  const base = cohortName
    ? `cohorte-${cohortName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
    : "tous-participants";

  await recordAuditEvent({
    actorUserId: options.actor.id,
    action: "coach_export_generated",
    payload: {
      cohortId: options.cohortId ?? null,
      cohortName,
      format: options.format,
      rowCount: rows.length,
    },
  });

  if (options.format === "csv") {
    const headers = [
      "Participant",
      "Email",
      "Cohortes",
      "Étape",
      "Entreprise",
      "Poste",
      "Statut",
      "Date d'envoi",
      "Relance",
      "Entretien",
      "Candidatures",
    ];
    const lines = [
      headers,
      ...rows.map((row) => [
        row.participant,
        row.email,
        row.cohorts,
        row.stage,
        row.company,
        row.role,
        row.status,
        row.appliedAt,
        row.followUp,
        row.interview,
        String(row.applications),
      ]),
    ];
    const csv = lines
      .map((line) => line.map((cell) => `"${safeCell(cell).replaceAll('"', '""')}"`).join(","))
      .join("\r\n");
    return {
      body: `\uFEFF${csv}`,
      contentType: "text/csv; charset=utf-8",
      fileName: `${base}-${date}.csv`,
      rowCount: rows.length,
      cohortName,
    };
  }

  const { default: writeXlsxFile } = await import("write-excel-file/node");
  const workbook = await writeXlsxFile(
    [
      {
        name: "Synthèse",
        data: [
          ["Export coaching", ""],
          ["Cohorte", cohortName ?? "Tous les participants"],
          ["Date", date],
          ["Participants", String(users.length)],
          ["Lignes", String(rows.length)],
        ],
      },
      {
        name: "Participants",
        data: [
          ["Participant", "Email", "Cohortes", "Étape", "Candidatures"],
          ...users.map((user) => [
            `${user.firstName} ${user.lastName}`.trim(),
            user.email,
            user.groupNames.join(" • "),
            user.beneficiaryStage,
            String(user.applicationCount),
          ]),
        ],
      },
      {
        name: "Candidatures",
        data: [
          ["Participant", "Entreprise", "Poste", "Statut", "Date d'envoi", "Relance", "Entretien"],
          ...rows.map((row) => [
            row.participant,
            row.company,
            row.role,
            row.status,
            row.appliedAt,
            row.followUp,
            row.interview,
          ]),
        ],
      },
      {
        name: "Suivi",
        data: [
          ["Participant", "Relance", "Entretien", "Candidatures"],
          ...rows.map((row) => [
            row.participant,
            row.followUp,
            row.interview,
            String(row.applications),
          ]),
        ],
      },
    ].map((sheet) => ({
      ...sheet,
      data: sheet.data.map((row) => row.map((cell) => safeCell(cell))),
    }))
  ).toBuffer();

  return {
    body: workbook,
    contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    fileName: `${base}-${date}.xlsx`,
    rowCount: rows.length,
    cohortName,
  };
}
