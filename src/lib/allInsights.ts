import "server-only";
import { unstable_cache } from "next/cache";
import { insights as codeInsights, type Insight } from "@/lib/insights";
import { listEditorPosts, POSTS_TAG, type EditorPost } from "@/lib/editorPosts";

// 사이트에 보이는 모든 인사이트 글 = 코드 글(insights.ts) + 에디터 글(Redis).
// 같은 slug가 있으면 에디터 글이 우선합니다.
export type AnyInsight = (Insight & { source: "code" }) | (EditorPost & { source: "editor" });

const cachedEditorPosts = unstable_cache(
  async () => {
    try {
      return await listEditorPosts();
    } catch (e) {
      console.error("에디터 글을 불러오지 못했습니다", e);
      return [] as EditorPost[];
    }
  },
  ["editor-posts"],
  { tags: [POSTS_TAG] }
);

export async function getAllInsights(): Promise<AnyInsight[]> {
  const editor = await cachedEditorPosts();
  const bySlug = new Map<string, AnyInsight>();
  for (const i of codeInsights) bySlug.set(i.slug, { ...i, source: "code" });
  for (const p of editor) bySlug.set(p.slug, { ...p, source: "editor" });
  return [...bySlug.values()].sort((a, b) => b.date.localeCompare(a.date));
}

export async function getPublishedInsights() {
  return (await getAllInsights()).filter((i) => i.status !== "draft");
}

export async function getDraftInsights() {
  return (await getAllInsights()).filter((i) => i.status === "draft");
}

export async function findInsight(slug: string) {
  return (await getAllInsights()).find((i) => i.slug === slug) ?? null;
}
