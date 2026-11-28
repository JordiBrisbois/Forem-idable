"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

/** Recomputes today's snapshot, then refreshes the server-rendered admin page. */
export function StatsRefreshButton() {
  const router = useRouter();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refresh = async () => {
    setIsRefreshing(true);
    try {
      const response = await fetch("/api/admin/stats/refresh", { method: "POST" });
      if (!response.ok) {
        toast.error("Le recalcul a échoué.");
        return;
      }
      toast.success("Statistiques recalculées.");
      router.refresh();
    } catch {
      toast.error("Le recalcul a échoué.");
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => void refresh()}
      disabled={isRefreshing}
    >
      <RefreshCw data-icon="inline-start" className={isRefreshing ? "animate-spin" : undefined} />
      {isRefreshing ? "Recalcul…" : "Recalculer"}
    </Button>
  );
}
