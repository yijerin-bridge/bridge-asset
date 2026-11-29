import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { insights as codeInsights } from "@/lib/insights";
import { checkAdmin } from "@/lib/adminAuth";
import { redisReady } from "@/lib/redis";
import {
  deleteEditorPost,
  getEditorPost,
  listEditorPosts,
  saveEditorPost,
  POSTS_TAG,
  type EditorPost,
} from "@/lib/editorPosts";
import { insightToHtml } from "@/lib/insightHtml";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => NextResponse.json({ ok: false, error }, { status });

function cleanSlug(s: string) {
  return s
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

function todayKST() {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

function refreshSite() {
  revalidateTag(POSTS_TAG, { expire: 0 });
  revalidatePath("/insights/[slug]", "page");
  for (const p of ["/", "/insights", "/insights/drafts", "/sitemap.xml", "/llms.txt"]) revalidatePath(p);
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const auth = checkAdmin(body.password);
  if (auth === "unset") return fail("ADMIN_PASSWORD 환경변수가 설정되지 않았습니다.", 503);
  if (auth === "wrong") return fail("비밀번호가 올바르지 않습니다.", 401);
  if (!redisReady()) return fail("저장소(Redis)가 아직 설정되지 않았습니다.", 503);

  const action = String(body.action || "list");

  if (action === "list") {
    const editor = await listEditorPosts();
    const editorSlugs = new Set(editor.map((p) => p.slug));
    const items = [
      ...editor.map((p) => ({
        slug: p.slug,
        title: p.title,
        status: p.status ?? "published",
        date: p.date,
        category: p.category,
        source: "editor" as const,
        fromCode: codeInsights.some((c) => c.slug === p.slug),
        updatedAt: p.updatedAt,
      })),
      ...codeInsights
        .filter((c) => !editorSlugs.has(c.slug))
        .map((c) => ({
          slug: c.slug,
          title: c.title,
          status: c.status ?? "published",
          date: c.date,
          category: c.category,
          source: "code" as const,
          fromCode: true,
          updatedAt: null,
        })),
    ].sort((a, b) => b.date.localeCompare(a.date));
    const categories = [...new Set([...codeInsights, ...editor].map((i) => i.category).filter(Boolean))];
    return NextResponse.json({ ok: true, items, categories });
  }

  if (action === "get") {
    const slug = String(body.slug || "");
    const saved = await getEditorPost(slug);
    if (saved) return NextResponse.json({ ok: true, post: saved, source: "editor" });
    const code = codeInsights.find((c) => c.slug === slug);
    if (!code) return fail("글을 찾을 수 없습니다.", 404);
    const { sections, ...rest } = code;
    const post: EditorPost = {
      ...rest,
      status: rest.status ?? "published",
      html: insightToHtml({ sections }),
      createdAt: "",
      updatedAt: "",
    };
    return NextResponse.json({ ok: true, post, source: "code" });
  }

  if (action === "save") {
    const p = (body.post || {}) as Partial<EditorPost>;
    const previousSlug = body.previousSlug ? String(body.previousSlug) : undefined;
    const slug = cleanSlug(String(p.slug || p.title || ""));
    const title = String(p.title || "").trim();
    if (!title) return fail("제목을 입력해 주세요.");
    if (!slug) return fail("주소를 입력해 주세요.");

    // 다른 글과 주소가 겹치는지 확인 (자기 자신은 제외)
    if (slug !== previousSlug) {
      const taken = (await getEditorPost(slug)) || codeInsights.some((c) => c.slug === slug);
      if (taken) return fail(`이미 같은 주소(/insights/${slug})의 글이 있습니다. 주소를 바꿔 주세요.`, 409);
    }

    const existing = await getEditorPost(previousSlug || slug);
    const now = new Date().toISOString();
    const status = p.status === "draft" ? "draft" : "published";
    const date = String(p.date || todayKST()).slice(0, 10);
    const post: EditorPost = {
      slug,
      title,
      description: String(p.description || "").trim(),
      category: String(p.category || "").trim() || "자산관리 기초",
      keywords: (Array.isArray(p.keywords) ? p.keywords : [])
        .map((k) => String(k).trim())
        .filter(Boolean)
        .slice(0, 20),
      date,
      updated: status === "published" && date !== todayKST() ? todayKST() : p.updated,
      status,
      lead: String(p.lead || "").trim(),
      heroImage: p.heroImage?.src ? { src: String(p.heroImage.src), alt: String(p.heroImage.alt || title) } : undefined,
      faqs: (Array.isArray(p.faqs) ? p.faqs : [])
        .map((f) => ({ q: String(f.q || "").trim(), a: String(f.a || "").trim() }))
        .filter((f) => f.q && f.a),
      html: String(p.html || ""),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    await saveEditorPost(post, existing ? previousSlug : undefined);
    refreshSite();
    return NextResponse.json({ ok: true, post });
  }

  if (action === "delete") {
    const slug = String(body.slug || "");
    await deleteEditorPost(slug);
    refreshSite();
    const restored = codeInsights.some((c) => c.slug === slug);
    return NextResponse.json({ ok: true, restored });
  }

  return fail("알 수 없는 요청입니다.");
}
