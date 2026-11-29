import type { Metadata, Viewport } from "next";
import { RootShell } from "@/components/root-shell";
import { siteMetadata } from "@/lib/site-metadata";
import "../globals.css";

export const metadata: Metadata = siteMetadata;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function ChineseRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <RootShell locale="zh" lang="zh-CN">
      {children}
    </RootShell>
  );
}
