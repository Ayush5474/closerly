import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { CSSProperties } from "react";

import { AppProviders } from "@/components/providers/app-providers";
import { brand } from "@/config/brand";
import { env } from "@/lib/env";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: brand.name, template: `%s · ${brand.name}` },
  description: brand.description,
  icons: {
    icon: `${env.basePath}${brand.logo}`,
    apple: `${env.basePath}/icons/apple-touch-icon.png`,
  },
  appleWebApp: { capable: true, title: brand.name, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: brand.colors.themeColor,
};

// Brand colours from src/config/brand.ts override the default theme tokens.
const brandVars = {
  "--primary": brand.colors.primary,
  "--primary-foreground": brand.colors.primaryForeground,
  "--ring": brand.colors.primary,
  "--accent": brand.colors.accent,
  "--accent-foreground": brand.colors.accentForeground,
} as CSSProperties;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      style={brandVars}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
