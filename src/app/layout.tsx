import type { Metadata } from "next";
import "@fontsource-variable/manrope";
import "./globals.css";
import { Studio } from "@/components/studio/Studio";
export const metadata: Metadata = {
  title: "Dev Academy · Студия разработки",
  description:
    "Изучай C++, фронтенд и DevOps через практику на своём компьютере.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>
        <Studio>{children}</Studio>
      </body>
    </html>
  );
}
