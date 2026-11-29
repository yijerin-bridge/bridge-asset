import type { Metadata } from "next";
import { InsightEdit } from "@/components/admin/InsightAdmin";

export const metadata: Metadata = { title: "글 수정", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <InsightEdit slug={decodeURIComponent(slug)} />;
}
