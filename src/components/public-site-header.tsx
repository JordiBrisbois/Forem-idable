import Link from "next/link";
import { Menu } from "lucide-react";
import { AppLogo } from "@/components/branding/AppLogo";
import { PublicAuthButton } from "@/components/auth/PublicAuthButton";
import { ThemeToggle } from "@/components/theme-toggle";
import { getPublicNavItems } from "@/components/app-shell.config";

/**
 * Shell for visitors without a session.
 *
 * Rendered on the server: no sidebar, no Radix menu, no messaging hooks. The
 * only client pieces are the theme toggle and the sign-in dialog, which loads
 * on demand.
 */
export function PublicSiteHeader() {
  const navItems = getPublicNavItems();

  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-4 lg:px-8">
        <Link href="/" className="mr-2 inline-flex shrink-0 items-center">
          <AppLogo className="h-8" />
        </Link>

        <nav aria-label="Navigation principale" className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => (
            <Link
              key={item.url}
              href={item.url}
              className="rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {item.title}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <ThemeToggle />
          <PublicAuthButton />

          <details className="relative md:hidden">
            <summary className="flex size-9 cursor-pointer list-none items-center justify-center rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
              <Menu className="size-5" />
              <span className="sr-only">Ouvrir le menu</span>
            </summary>
            <div className="absolute right-0 top-full mt-2 w-52 rounded-xl border bg-popover p-1 shadow-lg">
              {navItems.map((item) => (
                <Link
                  key={item.url}
                  href={item.url}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted"
                >
                  <item.icon className="size-4 text-muted-foreground" />
                  {item.title}
                </Link>
              ))}
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
