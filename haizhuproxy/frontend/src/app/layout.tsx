import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TelegramWidget } from "@/components/telegram-widget";
import { BotConfigProvider } from "@/components/bot-config-provider";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "HaizhuProxy — Premium Global Proxy Network",
  description:
    "Redeem CDKs for residential, ISP, and datacenter proxies across 195+ countries. Real-time traffic metering, city-level targeting, and dynamic API access.",
  keywords: [
    "proxy",
    "residential proxy",
    "ISP proxy",
    "datacenter proxy",
    "SOCKS5",
    "CDK",
    "HaizhuProxy",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className="dark">
      <body
        className={`${inter.variable} ${jetbrains.variable} font-sans antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          <BotConfigProvider>
            <TooltipProvider delayDuration={150}>
              {children}
              <TelegramWidget />
            </TooltipProvider>
            <Toaster position="bottom-right" />
          </BotConfigProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
