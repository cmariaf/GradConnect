import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { config } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: config.appName, template: `%s · ${config.appName}` },
  description: `${config.tagline} Skills, mentoring and collaboration for the ${config.institution.shortName} community.`,
  applicationName: config.appName,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: config.brandColor,
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" style={{ ["--brand" as string]: config.brandColor }}>
      <body className="min-h-dvh">
        {children}
        <Toaster richColors position="top-center" closeButton />
      </body>
    </html>
  );
}
