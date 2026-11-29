import "server-only";
import { getRedis, redisReady } from "@/lib/redis";
import type { Insight } from "@/lib/insights";

// 관리자 에디터(/admin/insights)에서 쓰고 고친 글.
// Redis 해시 하나에 slug별로 저장합니다. 같은 slug의 코드 글(insights.ts)이 있으면 이 글이 우선합니다.
export const POSTS_KEY = "insight:posts";
export const POSTS_TAG = "editor-posts";

export type EditorPost = Omit<Insight, "sections"> & {
  html: string;
  createdAt: string;
  updatedAt: string;
};

function parse(v: unknown): EditorPost | null {
  if (!v) return null;
  if (typeof v === "object") return v as EditorPost;
  try {
    return JSON.parse(String(v)) as EditorPost;
  } catch {
    return null;
  }
}

export async function listEditorPosts(): Promise<EditorPost[]> {
  if (!redisReady()) return [];
  const all = await getRedis()!.hgetall<Record<string, unknown>>(POSTS_KEY);
  return Object.values(all ?? {})
    .map(parse)
    .filter((p): p is EditorPost => Boolean(p && p.slug));
}

export async function getEditorPost(slug: string): Promise<EditorPost | null> {
  if (!redisReady()) return null;
  return parse(await getRedis()!.hget(POSTS_KEY, slug));
}

export async function saveEditorPost(post: EditorPost, previousSlug?: string) {
  const r = getRedis();
  if (!r) throw new Error("저장소(Redis)가 설정되지 않았습니다.");
  await r.hset(POSTS_KEY, { [post.slug]: JSON.stringify(post) });
  if (previousSlug && previousSlug !== post.slug) await r.hdel(POSTS_KEY, previousSlug);
}

export async function deleteEditorPost(slug: string) {
  const r = getRedis();
  if (!r) throw new Error("저장소(Redis)가 설정되지 않았습니다.");
  await r.hdel(POSTS_KEY, slug);
}
