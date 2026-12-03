import type { Metadata } from "next";
import "./globals.css";
import ErrorLogger from "@/components/ErrorLogger";

export const metadata: Metadata = {
  title: "To-Do App",
  description: "Application to-do (FastAPI + Next.js + SQLite)",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body>
        <ErrorLogger />
        {children}
      </body>
    </html>
  );
}
