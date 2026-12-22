import type { Metadata } from "next";
import "./globals.css";
import "./refinements.css";
export const metadata: Metadata = { title: "IRGIB Academia", description: "Le savoir organisé. L'excellence partagée." };
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="fr"><body>{children}</body></html>; }
