import Link from "next/link";
import { CalendarClock, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatStatNumber } from "@/lib/stats/format";

/**
 * Offers whose published end date is within a week.
 *
 * Useful for a job seeker ("what is about to close") and a good reason to come
 * back, without needing any personal data.
 */
export function StatsExpiringCard({ count }: { count: number }) {
  return (
    <Card className="h-full min-w-0 shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarClock className="size-4 text-muted-foreground" aria-hidden />
          Offres qui ferment bientôt
        </CardTitle>
        <CardDescription>
          Date de fin de diffusion dans les sept prochains jours.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <p className="text-3xl font-semibold tabular-nums text-foreground">
          {formatStatNumber(count)}
        </p>
        <p className="text-sm text-muted-foreground">
          Postuler maintenant plutôt que la semaine prochaine : ces offres
          disparaîtront du Forem à leur date de clôture.
        </p>
        <Button asChild variant="outline" size="sm" className="w-fit">
          <Link href="/">
            Voir les offres
            <ExternalLink data-icon="inline-end" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
