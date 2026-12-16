import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/montserrat";
import NextTopLoader from "nextjs-toploader";
import Providers from "@/components/auth/Providers";
import FloatingChatButton from "@/components/chat/FloatingChatButton";
import ListingHoverPreviewProvider from "@/components/rent/ListingHoverPreviewProvider";
import PrivacyNotice from "@/components/layout/PrivacyNotice";
import ClickRipple from "@/components/common/ClickRipple";
import SmoothCursor from "@/components/common/SmoothCursor";
import "./globals.css";

export const metadata: Metadata = {
  title: "HomeSpace - Tìm Nơi Ở Lý Tưởng Với Sức Mạnh AI & Blockchain",
  description:
    "Nền tảng PropTech tiên phong kết hợp AI & Blockchain. Minh bạch, an toàn tuyệt đối và tìm kiếm nhà cho thuê thông minh cá nhân hóa.",
  keywords: [
    "HomeSpace",
    "Nhà cho thuê",
    "Thuê căn hộ",
    "Thuê phòng trọ",
    "Blockchain",
    "AI Search",
    "PropTech",
    "Hợp đồng thông minh",
  ],
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon-16x16.png",
    apple: "/apple-touch-icon.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className="h-full antialiased scroll-smooth"
    >
      <body className="min-h-full flex flex-col font-sans bg-background text-foreground">
        <NextTopLoader
          color="#2563eb"
          initialPosition={0.08}
          crawlSpeed={200}
          height={3}
          crawl={true}
          showSpinner={false}
          easing="ease"
          speed={200}
          shadow="0 0 10px #2563eb,0 0 5px #3b82f6"
          zIndex={99999}
        />
        <Providers>
          {children}
          <PrivacyNotice />
          <FloatingChatButton />
          <ListingHoverPreviewProvider />
          <ClickRipple />
          <SmoothCursor />
        </Providers>
      </body>
    </html>
  );
}
