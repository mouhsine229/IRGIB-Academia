import type { Metadata, Viewport } from "next";
import "./globals.css";
import { DemoProvider } from "@/lib/demo-store";
import { PwaRegistration } from "@/components/pwa-registration";
import { PwaInstallButton } from "@/components/pwa-install-button";

export const metadata: Metadata = {
  title: "IRGIB Academia",
  description: "Plateforme institutionnelle IRGIB Academia",
  applicationName: "IRGIB Academia",
  appleWebApp: { capable: true, title: "IRGIB Academia", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icons/icon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    shortcut: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
};
export const viewport: Viewport = { themeColor: "#ffffff" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="fr" data-theme="light"><body><DemoProvider>{children}<PwaRegistration /><PwaInstallButton /></DemoProvider></body></html>;
}
