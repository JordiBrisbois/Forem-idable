"use client";

import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  CoachImportFieldKey,
} from "@/features/coach/importUtils";
import { useCoachImportState } from "@/features/coach/useCoachImportState";
import { CoachImportMappingSection } from "@/features/coach/components/CoachImportMappingSection";
import { CoachImportPreview } from "@/features/coach/components/CoachImportPreview";
import type { ImportDateFormat } from "@/features/coach/coachImportTypes";

interface CoachImportApplicationsDialogProps {
  open: boolean;
  userLabel: string;
  isImporting: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (
    rows: Array<Record<CoachImportFieldKey, string>>,
    dateFormat: ImportDateFormat
  ) => Promise<{
    importedCount: number;
    createdCount: number;
    updatedCount: number;
    ignoredCount: number;
  } | null>;
}

export function CoachImportApplicationsDialog({
  open,
  userLabel,
  isImporting,
  onOpenChange,
  onImport,
}: CoachImportApplicationsDialogProps) {
  const importState = useCoachImportState({ onImport });

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          importState.resetState();
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="flex max-h-[calc(100vh-2rem)] flex-col overflow-hidden p-0 sm:max-w-3xl">
        <DialogHeader className="px-6 pt-6">
          <DialogTitle>Importer un suivi (CSV)</DialogTitle>
          <DialogDescription>
            Importer un tableau CSV de candidatures pour {userLabel}. Les lignes seront créées comme
            candidatures manuelles.
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4">
          <div className="flex flex-col gap-4">
            <CoachImportMappingSection
              headers={importState.headers}
              mapping={importState.mapping}
              statusOverrides={importState.statusOverrides}
              unresolvedStatuses={importState.unresolvedStatuses}
              dateFormat={importState.dateFormat}
              onDateFormatChange={importState.setDateFormat}
              onFile={(file) => void importState.handleFile(file)}
              onDownloadTemplate={importState.downloadTemplate}
              onMappingChange={importState.updateMapping}
              onStatusOverrideChange={importState.updateStatusOverride}
            />

            <CoachImportPreview
              headers={importState.headers}
              rows={importState.rows}
              previewRows={importState.previewRows}
              duplicateCount={importState.duplicateCount}
              summary={importState.summary}
              feedback={importState.feedback}
            />
          </div>
        </div>

        <DialogFooter className="border-t px-6 py-4">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Annuler
          </Button>
          <Button
            type="button"
            onClick={() => void importState.handleImport()}
            disabled={!importState.rows.length || isImporting}
          >
            {isImporting ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : null}
            Importer le suivi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
