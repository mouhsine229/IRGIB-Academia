import type { Metadata } from "next";
import "./globals.css";
import { DemoProvider } from "@/lib/demo-store";

export const metadata: Metadata = {
  title: "IRGIB Academia",
  description: "Espace de démonstration institutionnel IRGIB Academia",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="fr"><body><DemoProvider>{children}</DemoProvider></body></html>;
}
