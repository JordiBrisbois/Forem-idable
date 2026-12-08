"use client";

import { useCallback, useMemo, useState } from "react";
import Papa from "papaparse";
import { normalizeContractType } from "@/lib/contractType";
import {
  CoachImportFieldKey,
  detectCoachImportFieldMapping,
  normalizeCoachImportedStatus,
} from "@/features/coach/importUtils";
import {
  CoachImportMapping,
  CoachImportSummary,
  CsvRecord,
  EMPTY_IMPORT_MAPPING,
  ImportDateFormat,
} from "@/features/coach/coachImportTypes";

interface UseCoachImportStateOptions {
  onImport: (
    rows: Array<Record<CoachImportFieldKey, string>>,
    dateFormat: ImportDateFormat
  ) => Promise<CoachImportSummary | null>;
}

export function useCoachImportState({ onImport }: UseCoachImportStateOptions) {
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<CsvRecord[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [mapping, setMapping] = useState<CoachImportMapping>(EMPTY_IMPORT_MAPPING);
  const [statusOverrides, setStatusOverrides] = useState<Record<string, string>>({});
  const [dateFormat, setDateFormat] = useState<ImportDateFormat>("dmy");
  const [summary, setSummary] = useState<CoachImportSummary | null>(null);

  const hasRequiredMapping = mapping.company && mapping.title;

  const previewRows = useMemo(() => rows.slice(0, 5), [rows]);

  const duplicateCount = useMemo(() => {
    const seen = new Set<string>();
    let duplicates = 0;

    for (const row of rows) {
      const company = (row[mapping.company] ?? "").trim().toLowerCase();
      const title = (row[mapping.title] ?? "").trim().toLowerCase();
      const appliedAt = mapping.appliedAt ? (row[mapping.appliedAt] ?? "").trim().toLowerCase() : "";
      if (!company || !title) continue;

      const fingerprint = `${company}|${title}|${appliedAt}`;
      if (seen.has(fingerprint)) {
        duplicates += 1;
      } else {
        seen.add(fingerprint);
      }
    }

    return duplicates;
  }, [mapping.appliedAt, mapping.company, mapping.title, rows]);

  const unresolvedStatuses = useMemo(() => {
    if (!mapping.status) {
      return [];
    }

    const seen = new Set<string>();
    return rows
      .map((row) => (row[mapping.status] ?? "").trim())
      .filter((status) => {
        if (!status) return false;
        if (normalizeCoachImportedStatus(status)) return false;
        if (seen.has(status)) return false;
        seen.add(status);
        return true;
      });
  }, [mapping.status, rows]);

  const resetState = useCallback((preserveSummary = false) => {
    setHeaders([]);
    setRows([]);
    setFeedback(null);
    setMapping(EMPTY_IMPORT_MAPPING);
    setDateFormat("dmy");
    setStatusOverrides({});
    if (!preserveSummary) {
      setSummary(null);
    }
  }, []);

  const downloadTemplate = useCallback(() => {
    const csv = Papa.unparse([
      {
        Entreprise: "TB IMMO",
        "Type de contrat": "Stage",
        "Intitulé de poste": "Collaboratrice administrative",
        Lieu: "Bruxelles",
        "Date d'envoi": "13-03-23",
        Statut: "En cours",
        Note: "",
      },
    ]);

    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "modele-import-suivi.csv";
    link.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleFile = useCallback(async (file: File | null) => {
    if (!file) return;

    setFeedback(null);

    const parsed = await new Promise<Papa.ParseResult<CsvRecord>>((resolve, reject) => {
      Papa.parse<CsvRecord>(file, {
        header: true,
        skipEmptyLines: true,
        complete: resolve,
        error: reject,
      });
    }).catch(() => null);

    if (!parsed) {
      setFeedback("Impossible de lire ce fichier CSV.");
      return;
    }

    const nextHeaders = parsed.meta.fields ?? [];
    const cleanedRows = parsed.data.filter((row) =>
      Object.values(row).some((value) => (value ?? "").toString().trim() !== "")
    );

    if (nextHeaders.length === 0 || cleanedRows.length === 0) {
      setFeedback("Le fichier ne contient aucune ligne exploitable.");
      return;
    }

    setHeaders(nextHeaders);
    setRows(cleanedRows);
    setMapping(detectCoachImportFieldMapping(nextHeaders));
  }, []);

  const updateMapping = useCallback((key: CoachImportFieldKey, value: string) => {
    setMapping((current) => ({
      ...current,
      [key]: value === "__none__" ? "" : value,
    }));
  }, []);

  const updateStatusOverride = useCallback((status: string, value: string) => {
    setStatusOverrides((current) => ({
      ...current,
      [status]: value === "__unset__" ? "" : value,
    }));
  }, []);

  const handleImport = useCallback(async () => {
    if (!hasRequiredMapping) {
      setFeedback("Les colonnes Entreprise et Intitulé de poste sont obligatoires.");
      return;
    }

    if (unresolvedStatuses.some((status) => !statusOverrides[status])) {
      setFeedback("Choisissez un vrai statut pour chaque valeur non reconnue avant l'import.");
      return;
    }

    const mappedRows = rows
      .map((row) => ({
        company: row[mapping.company] ?? "",
        contractType: mapping.contractType ? normalizeContractType(row[mapping.contractType]) : "",
        title: row[mapping.title] ?? "",
        location: mapping.location ? row[mapping.location] ?? "" : "",
        appliedAt: mapping.appliedAt ? row[mapping.appliedAt] ?? "" : "",
        status: mapping.status
          ? normalizeCoachImportedStatus(row[mapping.status] ?? "") ||
            statusOverrides[(row[mapping.status] ?? "").trim()] ||
            ""
          : "",
        notes: mapping.notes ? row[mapping.notes] ?? "" : "",
      }))
      .filter((row) => row.company.trim() && row.title.trim());

    if (mappedRows.length === 0) {
      setFeedback("Aucune ligne importable après mapping.");
      return;
    }

    const result = await onImport(mappedRows, dateFormat);
    if (result) {
      setSummary(result);
      resetState(true);
    }
  }, [
    dateFormat,
    hasRequiredMapping,
    mapping,
    onImport,
    resetState,
    rows,
    statusOverrides,
    unresolvedStatuses,
  ]);

  return {
    headers,
    rows,
    previewRows,
    mapping,
    statusOverrides,
    dateFormat,
    setDateFormat,
    summary,
    feedback,
    duplicateCount,
    unresolvedStatuses,
    resetState,
    downloadTemplate,
    handleFile,
    updateMapping,
    updateStatusOverride,
    handleImport,
  };
}
