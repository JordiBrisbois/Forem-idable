"use client";

import { useState } from "react";
import { FileText, MoreHorizontal, Plus, Star, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { CvUploadDialog } from "./CvUploadDialog";
import type { CvProfileMeta } from "../types";

interface CvProfilesSectionProps {
  profiles: CvProfileMeta[];
  maxProfiles?: number;
  isLoading: boolean;
  isUploading: boolean;
  onUpload: (file: File, label: string, consent: boolean) => Promise<boolean>;
  onRename: (profileId: number, label: string) => Promise<boolean>;
  onMakeDefault: (profileId: number) => Promise<boolean>;
  onDelete: (profileId: number) => Promise<boolean>;
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("fr-BE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function CvProfilesSection({ profiles, maxProfiles = 5, ...actions }: CvProfilesSectionProps) {
  const [uploadOpen, setUploadOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<CvProfileMeta | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<CvProfileMeta | null>(null);

  if (actions.isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Mes CV</h2>
          <p className="text-sm text-muted-foreground">
            {profiles.length}/{maxProfiles} CV. Le CV par défaut est proposé sur chaque offre.
          </p>
        </div>
        <Button
          type="button"
          className="gap-2"
          disabled={profiles.length >= maxProfiles || actions.isUploading}
          onClick={() => setUploadOpen(true)}
        >
          <Plus className="size-4" />
          Déposer un CV
        </Button>
      </div>

      {profiles.length === 0 ? (
        <Card>
          <CardContent className="p-6">
            <Empty className="min-h-40">
              <EmptyHeader>
                <EmptyTitle>Aucun CV</EmptyTitle>
                <EmptyDescription>
                  Déposez un CV pour obtenir des conseils ciblés sur les offres.
                </EmptyDescription>
              </EmptyHeader>
              <Button onClick={() => setUploadOpen(true)} className="mt-3 gap-2">
                <Plus className="size-4" />
                Déposer mon premier CV
              </Button>
            </Empty>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {profiles.map((profile) => (
            <Card key={profile.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <FileText className="size-4 text-muted-foreground" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-medium">{profile.label}</p>
                      {profile.isDefault ? (
                        <Badge variant="secondary" className="gap-1">
                          <Star className="size-3" />
                          Par défaut
                        </Badge>
                      ) : null}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {profile.fileName} · {profile.pages} page
                      {profile.pages > 1 ? "s" : ""} · {formatDate(profile.updatedAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {!profile.isDefault ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void actions.onMakeDefault(profile.id)}
                    >
                      Définir par défaut
                    </Button>
                  ) : null}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Actions pour ${profile.label}`}
                      >
                        <MoreHorizontal className="size-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onSelect={() => {
                          setRenameTarget(profile);
                          setRenameValue(profile.label);
                        }}
                      >
                        Renommer
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => setDeleteTarget(profile)}
                      >
                        <Trash2 className="size-4" />
                        Supprimer
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <CvUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onUpload={actions.onUpload}
        isUploading={actions.isUploading}
      />

      <Dialog open={Boolean(renameTarget)} onOpenChange={(open) => !open && setRenameTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Renommer le CV</DialogTitle>
          </DialogHeader>
          <div className="space-y-1">
            <Label htmlFor="cv-rename">Nom</Label>
            <Input
              id="cv-rename"
              value={renameValue}
              maxLength={60}
              onChange={(event) => setRenameValue(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameTarget(null)}>
              Annuler
            </Button>
            <Button
              disabled={!renameValue.trim()}
              onClick={() => {
                if (!renameTarget) return;
                void actions.onRename(renameTarget.id, renameValue.trim()).then((ok) => {
                  if (ok) setRenameTarget(null);
                });
              }}
            >
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer ce CV ?</AlertDialogTitle>
            <AlertDialogDescription>
              Le texte du CV et ses conseils seront supprimés. Cette action est définitive.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!deleteTarget) return;
                void actions.onDelete(deleteTarget.id).then((ok) => {
                  if (ok) setDeleteTarget(null);
                });
              }}
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
