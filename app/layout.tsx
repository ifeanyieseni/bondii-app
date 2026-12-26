import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Figtree } from "next/font/google";
import { Suspense } from "react";
import { InstallListener } from "@/components/install/InstallListener";
import { ConvexAuthNextjsServerProvider } from "@/lib/convexAuth";
import "./globals.css";

const figtree = Figtree({subsets:['latin'],variable:'--font-sans'});

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Bondii",
  description: "Meet people nearby for dates and group hangouts",
  // How it looks once an iPhone puts it on the home screen.
  appleWebApp: { capable: true, title: "Bondii", statusBarStyle: "black" },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  // Uses the whole screen. The *-safe-* classes keep things clear of the home bar.
  viewportFit: "cover",
  // Android's keyboard makes the page shorter instead of covering the message box.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${figtree.variable} dark`}>
      <body
        className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}
      >
        <InstallListener />
        <Suspense>
          <ConvexAuthNextjsServerProvider>{children}</ConvexAuthNextjsServerProvider>
        </Suspense>
      </body>
    </html>
  );
}
