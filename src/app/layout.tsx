import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Inter_Tight } from "next/font/google";
import "./globals.css";
import "@/lib/registry/validate";
import { Suspense } from "react";
import { TopNav } from "@/components/shell/TopNav";
import { Footer } from "@/components/shell/Footer";
import { Logo } from "@/components/shell/Logo";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { Toaster } from "@/components/ui/Toaster";
import { Inspector } from "@/components/ui/Inspector";

/* Only fetched by devices with neither Helvetica Now Display nor Helvetica Neue. */
const fallback = Inter_Tight({ variable: "--font-fallback", subsets: ["latin"], preload: false });
/* Geist stays available as a typeface option inside the components themselves. */
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"], preload: false });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], preload: false });

const TITLE = "The UI Shop: animated components you can try before you copy";
const DESCRIPTION = "A shop for interface motion. Pick up any component, play with every setting while it runs, then take it home as React, HTML, Tailwind or JSON.";

export const metadata: Metadata = {
  metadataBase: new URL("https://theuishop.com"),
  title: { default: TITLE, template: "%s · The UI Shop" },
  description: DESCRIPTION,
  applicationName: "The UI Shop",
  openGraph: { siteName: "The UI Shop", title: TITLE, description: DESCRIPTION, type: "website", url: "/" },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fallback.variable} ${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-bg text-fg">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-ink focus:px-3 focus:py-2 focus:text-paper">
          Skip to content
        </a>
        <Suspense
          fallback={
            <header className="sticky top-0 z-40 h-16 w-full bg-paper">
              <div className="mx-auto flex h-16 max-w-[1440px] items-center px-4 md:px-6">
                <Logo />
              </div>
            </header>
          }
        >
          <TopNav />
        </Suspense>
        <main id="main" tabIndex={-1} className="flex flex-1 flex-col outline-none">
          {children}
        </main>
        <Footer />
        <CommandPalette />
        <Toaster />
        <Inspector />
      </body>
    </html>
  );
}
