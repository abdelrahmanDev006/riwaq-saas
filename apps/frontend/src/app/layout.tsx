import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";

const cairo = Cairo({ 
  subsets: ["arabic"], 
  variable: "--font-cairo" 
});

export const metadata: Metadata = {
  title: "Riwaq | رواق",
  description: "Enterprise B2B Multi-Tenant E-Learning SaaS Platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body className={`${cairo.variable} antialiased min-h-screen flex flex-col`}>
        {children}
      </body>
    </html>
  );
}
