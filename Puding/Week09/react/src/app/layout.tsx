import type { Metadata } from "next";
import { Providers } from "./providers";
import { Header } from "../components/layout/header";
import { Footer } from "../components/layout/footer";
import "../index.css";

export const metadata: Metadata = { title: "UMCine", description: "영화를 검색하고 북마크와 평점을 관리해요." };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ko"><body className="flex min-h-screen flex-col bg-[#f6f7f9] text-[#17181c] antialiased">
    <Providers><Header />{children}</Providers><Footer />
  </body></html>;
}
