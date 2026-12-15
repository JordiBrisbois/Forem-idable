import type { Metadata } from "next";
import { headers } from "next/headers";
import { Geist, Geist_Mono, Sora } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { AppSidebar } from "@/components/app-sidebar";
import { ConditionalSiteFooter } from "@/components/conditional-site-footer";
import { SiteHeader } from "@/components/site-header";
import { PublicSiteHeader } from "@/components/public-site-header";
import { SidebarProvider } from "@/components/ui/sidebar";
import { runtimeConfig, serializeRuntimeConfig } from "@/config/runtime";
import { sanitizeBrandColor } from "@/lib/brandColor";
import { getCurrentUserReadOnly } from "@/lib/server/auth";
import { AnalyticsConsent } from "@/components/consent/AnalyticsConsent";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { AppQueryProvider } from "@/components/providers/AppQueryProvider";
import { RealtimeProvider } from "@/components/realtime/RealtimeProvider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  // Only code and credential strings use the mono face; preloading it makes
  // every page download a font the landing never draws.
  preload: false,
});

const logoFont = Sora({
  variable: "--font-logo",
  subsets: ["latin"],
  weight: ["600", "700"],
});

export const metadata: Metadata = {
  title: runtimeConfig.app.title,
  description: runtimeConfig.app.metaDescription,
};

function isBareLayout(pathname: string) {
  return pathname === "/setup" || pathname.startsWith("/setup/");
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const requestHeaders = await headers();
  const pathname = requestHeaders.get("x-pathname") ?? "";
  const nonce = requestHeaders.get("x-nonce") ?? undefined;

  const analyticsEnabled =
    runtimeConfig.analytics.enabled &&
    runtimeConfig.analytics.websiteId.length > 0 &&
    runtimeConfig.analytics.scriptUrl.length > 0;

  // Validate the operator-supplied colour before it reaches the CSS block: an
  // invalid value is dropped rather than interpolated.
  const brandColor = sanitizeBrandColor(runtimeConfig.brand.color);
  const isBare = isBareLayout(pathname);

  // Resolve the session before rendering so the first paint already reflects it:
  // signed-in visitors never see the anonymous CTA, and the client saves an
  // `/api/auth/me` round-trip on every page.
  const initialUser = isBare ? null : await getCurrentUserReadOnly();

  return (
    <html lang="fr" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${logoFont.variable} antialiased`}
      >
        <script
          id="app-runtime-config"
          nonce={nonce}
          // Ship the exact server-side branding/config to the client so client
          // components render identically during SSR and hydration.
          dangerouslySetInnerHTML={{
            __html: `window.__APP_RUNTIME_CONFIG__=${serializeRuntimeConfig(runtimeConfig)};window.dispatchEvent(new Event("app-runtime-config-ready"));`,
          }}
        />
        {brandColor ? (
          <style
            dangerouslySetInnerHTML={{
              __html: `:root{--primary:${brandColor};}.dark{--primary:${brandColor};}`,
            }}
          />
        ) : null}
        <ThemeProvider
          nonce={nonce}
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
        >
          <AppQueryProvider>
            {isBare ? (
              children
            ) : (
              <AuthProvider initialUser={initialUser}>
                <RealtimeProvider>
                  {initialUser ? (
                    <SidebarProvider>
                      <AppSidebar />
                      <main className="flex min-h-screen w-full flex-1 flex-col overflow-x-hidden">
                        <SiteHeader />
                        <div className="flex-1 bg-muted/10">
                          <div className="mx-auto flex min-h-full w-full max-w-7xl flex-col px-4 py-4 lg:px-8 lg:py-8">
                            {children}
                          </div>
                        </div>
                        <ConditionalSiteFooter />
                      </main>
                    </SidebarProvider>
                  ) : (
                    // Visitors get a server-rendered header instead of the app
                    // shell: the sidebar, its messaging hooks and its Radix menus
                    // are the bulk of the JS and none of it is usable without a
                    // session. Signing in swaps this branch on the next refresh.
                    <div className="flex min-h-screen w-full flex-col overflow-x-hidden">
                      <PublicSiteHeader />
                      <main className="flex w-full flex-1 flex-col bg-muted/10">
                        <div className="mx-auto flex min-h-full w-full max-w-7xl flex-col px-4 py-4 lg:px-8 lg:py-8">
                          {children}
                        </div>
                      </main>
                      <ConditionalSiteFooter />
                    </div>
                  )}
                </RealtimeProvider>
              </AuthProvider>
            )}
            <Toaster richColors position="top-right" />
          </AppQueryProvider>
        </ThemeProvider>
        <AnalyticsConsent
          analyticsEnabled={analyticsEnabled}
          analyticsWebsiteId={runtimeConfig.analytics.websiteId}
          analyticsScriptUrl={runtimeConfig.analytics.scriptUrl}
          analyticsProviderName={runtimeConfig.analytics.providerName}
        />
      </body>
    </html>
  );
}
