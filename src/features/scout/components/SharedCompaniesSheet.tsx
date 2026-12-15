"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Building2, ExternalLink, Loader2, Mail, MapPin, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetTitle } from "@/components/ui/sheet";
import { SheetPanel, SheetPanelBody, SheetPanelHeader } from "@/components/ui/sheet-panel";
import { queryKeys } from "@/lib/queryKeys";
import { listSharedCompanies, refreshSharedCompany } from "../scoutApi";
import type { SharedCompany } from "../scoutSchemas";

interface SharedCompaniesSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("fr-BE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/** Browse the user-independent company/contact knowledge built by all Scout missions. */
export function SharedCompaniesSheet({ open, onOpenChange }: SharedCompaniesSheetProps) {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [refreshingId, setRefreshingId] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  const companiesQuery = useQuery({
    queryKey: queryKeys.scout.companies(debouncedQuery),
    queryFn: async () => {
      const data = await listSharedCompanies(debouncedQuery);
      return data.companies;
    },
    enabled: open,
  });

  const companies = companiesQuery.data ?? [];
  const isLoading = open && companiesQuery.isPending;

  const refreshCompany = async (company: SharedCompany) => {
    setRefreshingId(company.id);
    try {
      await refreshSharedCompany(company.id);
      await queryClient.invalidateQueries({ queryKey: queryKeys.scout.companiesAll });
      toast.success("Entreprise actualisée depuis OpenStreetMap.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Actualisation impossible.");
    } finally {
      setRefreshingId(null);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetPanel size="xl" className="overflow-hidden">
        <SheetPanelHeader className="space-y-4 pb-4">
          <SheetTitle className="flex items-center gap-2 pr-8 text-lg">
            <Building2 className="size-5 text-primary" />
            Entreprises partagées
            <span className="text-sm font-normal text-muted-foreground">({companies.length})</span>
          </SheetTitle>

          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Nom ou ville..."
              className="pl-8"
            />
          </div>
        </SheetPanelHeader>

        <SheetPanelBody className="space-y-2">
          {isLoading ? (
            <p className="p-4 text-sm text-muted-foreground">Chargement…</p>
          ) : companies.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">
              Aucune entreprise partagée pour cette recherche.
            </p>
          ) : (
            companies.map((company) => (
              <div key={company.id} className="rounded-xl border border-border/60 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{company.name}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant="secondary" className="text-[10px]">
                        {company.type}
                      </Badge>
                      {company.town ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" />
                          {company.town}
                        </span>
                      ) : null}
                      <span>vue le {formatDate(company.lastSeenAt)}</span>
                      {company.missionCount > 1 ? (
                        <span>· {company.missionCount} missions</span>
                      ) : null}
                      {company.stale ? (
                        <Badge variant="warning" className="text-[10px]">
                          À rafraîchir
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {company.website ? (
                      <a
                        href={company.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        <ExternalLink className="size-3" />
                        Site
                      </a>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1 px-2 text-xs"
                      disabled={refreshingId === company.id}
                      onClick={() => void refreshCompany(company)}
                    >
                      {refreshingId === company.id ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <RefreshCw className="size-3" />
                      )}
                      Actualiser
                    </Button>
                  </div>
                </div>

                {company.emails.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {company.emails.slice(0, 4).map((email) => (
                      <a
                        key={email}
                        href={`mailto:${email}`}
                        className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary hover:bg-primary/20"
                      >
                        <Mail className="size-3" />
                        {email}
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">Aucun email connu.</p>
                )}
              </div>
            ))
          )}
        </SheetPanelBody>
      </SheetPanel>
    </Sheet>
  );
}
