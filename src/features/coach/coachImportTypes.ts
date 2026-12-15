import { APPLICATION_STATUS_OPTIONS } from "@/lib/applicationStatus";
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

export const IMPORT_STATUS_OPTIONS = APPLICATION_STATUS_OPTIONS;
