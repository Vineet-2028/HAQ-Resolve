import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HAQ Resolve — बोलिए अपनी परेशानी। जानिए अगला सही कदम।",
  description:
    "बिहार के पेंशन लाभार्थियों के लिए आवाज़-आधारित स्वतंत्र सहायता प्रोटोटाइप।",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="hi">
      <body className="min-h-screen bg-[#f6f8f7] text-slate-900 antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-teal-800 focus:px-4 focus:py-2 focus:text-white"
        >
          मुख्य सामग्री पर जाएं
        </a>
        <div className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 py-6 sm:px-6">
          {children}
        </div>
      </body>
    </html>
  );
}
