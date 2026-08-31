import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Book with Marcus",
  description: "Book your next cut",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1, // prevents iOS zoom on input focus
  themeColor: "#fff4ea",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="sunset">
      <body className="bg-bg text-fg min-h-screen">{children}</body>
    </html>
  );
}
