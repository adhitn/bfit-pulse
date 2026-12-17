import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BFit Pulse — Know before you go",
  description: "UCLA-linked BFit and Wooden workout-area counts and opening hours, in one easy place. An independent student project.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
