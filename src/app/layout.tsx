import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";
import { logoutAction } from "./actions/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "WedRobe · Wedding wardrobe plans", template: "%s · WedRobe" },
  description:
    "Wedding stylists plan every function with their own Claude. Clients see one live wardrobe plan, approve looks and stay on budget.",
};

export const viewport: Viewport = { themeColor: "#fbf7f2" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=Inter:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen">
        <header className="sticky top-0 z-30 border-b border-line/80 bg-ivory/90 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-5">
            <Link href="/" className="flex items-baseline gap-2">
              <span className="font-display text-2xl font-semibold text-maroon">WedRobe</span>
              <span className="hidden text-xs text-muted md:inline">wedding wardrobe plans</span>
            </Link>
            <nav className="flex items-center gap-0 whitespace-nowrap text-sm sm:gap-1">
              {!user && (
                <>
                  <Link href="/stylists" className="btn-ghost hidden sm:inline-flex">Find a stylist</Link>
                  <Link href="/login" className="btn-ghost">Log in</Link>
                  <Link href="/signup" className="btn-primary btn-sm">Join as a stylist</Link>
                </>
              )}
              {user?.role === "stylist" && (
                <>
                  <Link href="/dashboard" className="btn-ghost">Clients</Link>
                  <Link href="/dashboard/settings" className="btn-ghost"><span className="hidden sm:inline">Connect&nbsp;</span>Claude</Link>
                </>
              )}
              {user?.role === "client" && (
                <>
                  <Link href="/my-wedding" className="btn-ghost">My wedding</Link>
                  <Link href="/stylists" className="btn-ghost hidden sm:inline-flex">Stylists</Link>
                </>
              )}
              {user && (
                <form action={logoutAction}>
                  <button className="btn-ghost" title={user.email}>Log out</button>
                </form>
              )}
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <footer className="mt-24 border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-xs text-muted sm:flex-row sm:justify-between">
            <span>WedRobe · Your stylist plans with their own Claude. WedRobe has no AI inside.</span>
            <span>Made in India</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
