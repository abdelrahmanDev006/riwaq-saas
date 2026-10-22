import StudentProfileGate from "@/components/StudentProfileGate";
import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import InstallAppPrompt from "@/components/InstallAppPrompt";
import { getPlatformMetadata } from "@/lib/platformMetadata";

const ibmPlexSansArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const siteUrl = `https://${(process.env.NEXT_PUBLIC_ROOT_DOMAIN || "riwaq-academy.org").split(":")[0]}`;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#F8FAFC",
};

export const metadata: Metadata = getPlatformMetadata(siteUrl);

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("riwaq_theme");if(t==="dark"){document.documentElement.classList.add("dark");}else{document.documentElement.classList.remove("dark");}}catch(e){}`,
          }}
        />
      </head>
      <body className={`${ibmPlexSansArabic.variable} antialiased min-h-screen flex flex-col`}>
        <ThemeProvider defaultTheme="light">
          <ServiceWorkerRegister />
          <StudentProfileGate />
          {children}
          <InstallAppPrompt />
        </ThemeProvider>
      </body>
    </html>
  );
}
