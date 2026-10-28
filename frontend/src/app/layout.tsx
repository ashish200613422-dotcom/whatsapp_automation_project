import type { Metadata } from "next";
import "./globals.css";
import "./workspace.css";
import "./plan-surfaces.css";
import "./typography.css";

export const metadata: Metadata = {
  title: "Loopline | Customer conversations",
  description: "A thoughtful workspace for customer conversations and WhatsApp automation.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
