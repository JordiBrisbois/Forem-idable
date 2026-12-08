import { CoachImportFieldKey } from "@/features/coach/importUtils";

export type ImportDateFormat = "dmy" | "mdy";

export type CsvRecord = Record<string, string>;

export type CoachImportMapping = Record<CoachImportFieldKey, string>;

export const EMPTY_IMPORT_MAPPING: CoachImportMapping = {
  company: "",
  contractType: "",
  title: "",
  location: "",
  appliedAt: "",
  status: "",
  notes: "",
};

export type CoachImportSummary = {
  importedCount: number;
  createdCount: number;
  updatedCount: number;
  ignoredCount: number;
};

export const IMPORT_STATUS_OPTIONS = [
  { value: "in_progress", label: "En cours" },
  { value: "follow_up", label: "Relance à faire" },
  { value: "interview", label: "Entretien" },
  { value: "accepted", label: "Acceptée" },
  { value: "rejected", label: "Refusée" },
] as const;
