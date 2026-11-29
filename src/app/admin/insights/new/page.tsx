import type { Metadata } from "next";
import { InsightEdit } from "@/components/admin/InsightAdmin";

export const metadata: Metadata = { title: "새 글 쓰기", robots: { index: false, follow: false } };

export default function Page() {
  return <InsightEdit />;
}
