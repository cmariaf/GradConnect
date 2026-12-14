import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { UpdateBanner } from "@/components/update-banner";
import { config } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: config.appName, template: `%s · ${config.appName}` },
  description: `${config.tagline} Skills, mentoring and collaboration for the ${config.institution.shortName} community.`,
  applicationName: config.appName,
  robots: { index: false, follow: false },
  // Home-screen app on iPhone: open full-screen with the app's own name.
  appleWebApp: { capable: true, title: config.appName, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: config.brandColor,
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" style={{
        ["--brand-light" as string]: config.brandColor,
        ["--brand-dark" as string]: config.brandColorDark,
        ["--accent" as string]: config.accentColor,
      }}>
      <body className="min-h-dvh">
        {children}
        <UpdateBanner />
        <Toaster richColors position="top-center" closeButton />
      </body>
    </html>
  );
}
