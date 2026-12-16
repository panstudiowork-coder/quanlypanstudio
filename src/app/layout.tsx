import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// Inter có subset "vietnamese" — bắt buộc, nếu không chữ có dấu sẽ bị thay
// bằng font dự phòng và hiển thị lệch so với phần còn lại.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "vietnamese"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Quản lý Studio",
  description: "Hệ thống quản lý studio chụp ảnh cưới",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${inter.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
