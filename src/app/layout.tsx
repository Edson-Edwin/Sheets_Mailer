import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AutoSheets Mailer | Email Automation",
  description:
    "Prepare and review personalized spreadsheet emails privately in your browser.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
