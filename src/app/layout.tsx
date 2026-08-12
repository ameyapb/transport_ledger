import type { Metadata } from "next";
import { Roboto, JetBrains_Mono, Yatra_One } from "next/font/google";
import "./globals.css";

const roboto = Roboto({
  variable: "--font-roboto",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const yatraOne = Yatra_One({
  variable: "--font-yatra-one",
  subsets: ["devanagari"],
  weight: "400",
});

export const metadata: Metadata = {
  title: "Manifest Ledger",
  description: "Transport business ledger: daily loading entries, bills, documents.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${roboto.variable} ${jetbrainsMono.variable} ${yatraOne.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
