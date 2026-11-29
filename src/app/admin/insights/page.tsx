import type { Metadata } from "next";
import { InsightList } from "@/components/admin/InsightAdmin";

export const metadata: Metadata = { title: "글 관리", robots: { index: false, follow: false } };

export default function Page() {
  return <InsightList />;
}
