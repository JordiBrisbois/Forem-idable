import { type ComponentProps, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type BadgeVariant = ComponentProps<typeof Badge>["variant"];

type ContentPageHeaderProps = {
  badges: Array<{ label: string; variant?: BadgeVariant }>;
  title: string;
  description: ReactNode;
  meta?: Array<{ label: string; value: ReactNode }>;
};

/**
 * Editorial page header shared by the static content pages (/about, /privacy).
 *
 * Distinct from a section card: it names the page once, then exposes the facts a
 * reader needs before scrolling (who, when, what licence).
 */
export function ContentPageHeader({ badges, title, description, meta }: ContentPageHeaderProps) {
  return (
    <header className="overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-sm">
      <div className="flex flex-col gap-4 p-6 sm:p-8">
        {badges.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            {badges.map((badge) => (
              <Badge key={badge.label} variant={badge.variant ?? "outline"}>
                {badge.label}
              </Badge>
            ))}
          </div>
        ) : null}
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-black tracking-tight text-balance sm:text-4xl">{title}</h1>
          <p className="max-w-2xl text-base leading-7 text-muted-foreground">{description}</p>
        </div>
        {meta && meta.length > 0 ? (
          <dl className="grid gap-x-8 gap-y-3 border-t pt-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {meta.map((item) => (
              <div key={item.label} className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">{item.label}</dt>
                <dd className="font-medium break-words">{item.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </header>
  );
}

type ContentSectionProps = {
  id?: string;
  icon?: LucideIcon;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
};

/**
 * A numbered-free, flat document section. Sections are separated by a rule
 * rather than wrapped in cards so long legal prose stays readable.
 */
export function ContentSection({
  id,
  icon: Icon,
  title,
  description,
  children,
  className,
}: ContentSectionProps) {
  return (
    <section
      id={id}
      className={cn(
        "scroll-mt-24 border-t border-border/70 pt-8 first:border-t-0 first:pt-0",
        className
      )}
    >
      <div className="mb-4 flex items-start gap-3">
        {Icon ? (
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="size-5" />
          </span>
        ) : null}
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
      </div>
      {children}
    </section>
  );
}

type ContentRailProps = {
  title: string;
  children: ReactNode;
  className?: string;
};

/**
 * Secondary column beside the document body: table of contents, actions, meta.
 */
export function ContentRail({ title, children, className }: ContentRailProps) {
  return (
    <aside className={cn("rounded-2xl border bg-card p-5 shadow-sm", className)}>
      <p className="text-sm font-semibold">{title}</p>
      <div className="mt-3">{children}</div>
    </aside>
  );
}
