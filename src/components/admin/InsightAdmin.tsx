"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import InsightEditorClient from "@/components/admin/InsightEditorClient";
import type { EditablePost } from "@/components/admin/InsightEditor";
import { getAdminPw, insightApi, setAdminPw } from "@/lib/adminClient";

type Item = {
  slug: string;
  title: string;
  status: "draft" | "published";
  date: string;
  category: string;
  source: "code" | "editor";
  fromCode: boolean;
};

// 로그인 확인 + 목록 데이터. 비밀번호는 상담 관리 화면(/admin)과 같습니다.
function useAdminList() {
  const [state, setState] = useState<"checking" | "login" | "ready">("checking");
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!getAdminPw()) return setState("login");
    const r = await insightApi<{ items: Item[]; categories: string[] }>("list");
    if (r.ok) {
      setItems(r.items);
      setCategories(r.categories);
      setError("");
      setState("ready");
    } else {
      setError(r.error || "불러오지 못했습니다.");
      setState(r.status === 401 ? "login" : "ready");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { state, items, categories, error, load };
}

function Login({ error, onDone }: { error: string; onDone: () => void }) {
  const [pw, setPw] = useState("");
  return (
    <main className="mx-auto max-w-sm px-4 py-32">
      <h1 className="text-xl font-bold text-ink-950">관리자 로그인</h1>
      <form
        className="mt-6 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setAdminPw(pw);
          onDone();
        }}
      >
        <input
          type="password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          placeholder="비밀번호"
          className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-ink-950"
        />
        <button className="w-full rounded-md bg-ink-950 py-2.5 text-sm font-semibold text-white">들어가기</button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </form>
    </main>
  );
}

export function InsightEdit({ slug }: { slug?: string }) {
  const { state, categories, error, load } = useAdminList();
  const [post, setPost] = useState<{ post: EditablePost; source: "code" | "editor" } | null | undefined>(slug ? undefined : null);

  useEffect(() => {
    if (state !== "ready" || !slug) return;
    void insightApi<{ post: EditablePost; source: "code" | "editor" }>("get", { slug }).then((r) =>
      setPost(r.ok ? { post: r.post, source: r.source } : null)
    );
  }, [state, slug]);

  if (state === "checking") return <p className="py-40 text-center text-sm text-slate-400">불러오는 중…</p>;
  if (state === "login") return <Login error={error} onDone={load} />;
  if (slug && post === undefined) return <p className="py-40 text-center text-sm text-slate-400">글을 불러오는 중…</p>;
  if (slug && post === null)
    return (
      <main className="mx-auto max-w-md px-4 py-40 text-center">
        <p className="font-medium text-ink-950">글을 찾을 수 없습니다</p>
        <Link href="/admin/insights" className="mt-4 inline-block text-sm text-ink-700 underline">
          글 목록으로
        </Link>
      </main>
    );

  return (
    <div className="pt-20">
      <InsightEditorClient key={slug ?? "new"} initial={post?.post} source={post?.source} categories={categories} />
    </div>
  );
}

export function InsightList() {
  const { state, items, error, load } = useAdminList();
  const [filter, setFilter] = useState<"all" | "draft" | "published">("all");

  if (state === "checking") return <p className="py-40 text-center text-sm text-slate-400">불러오는 중…</p>;
  if (state === "login") return <Login error={error} onDone={load} />;

  const shown = items.filter((i) => filter === "all" || i.status === filter);
  const count = (s: "draft" | "published") => items.filter((i) => i.status === s).length;

  async function remove(i: Item) {
    const msg = i.fromCode
      ? "에디터에서 고친 내용을 지우고 원래 글로 되돌릴까요?"
      : `"${i.title}" 글을 삭제할까요? 되돌릴 수 없습니다.`;
    if (!confirm(msg)) return;
    const r = await insightApi("delete", { slug: i.slug });
    if (!r.ok) alert(r.error || "삭제하지 못했습니다.");
    void load();
  }

  return (
    <main className="mx-auto max-w-5xl px-4 pt-28 pb-20 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/admin" className="text-sm text-slate-500 hover:text-ink-950">
            ← 상담 관리
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-ink-950">인사이트 글 관리</h1>
        </div>
        <Link href="/admin/insights/new" className="rounded-md bg-ink-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ink-800">
          + 새 글 쓰기
        </Link>
      </div>
      {error && <p className="mt-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="mt-6 flex gap-2 text-sm">
        {(["all", "draft", "published"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-3 py-1.5 ${filter === f ? "bg-ink-950 text-white" : "bg-slate-100 text-slate-600"}`}
          >
            {f === "all" ? `전체 ${items.length}` : f === "draft" ? `초안 ${count("draft")}` : `발행 ${count("published")}`}
          </button>
        ))}
      </div>

      <ul className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {shown.map((i) => (
          <li key={i.slug} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                i.status === "published" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
              }`}
            >
              {i.status === "published" ? "발행" : "초안"}
            </span>
            <Link href={`/admin/insights/edit/${encodeURIComponent(i.slug)}`} className="min-w-0 flex-1 font-medium text-ink-950 hover:underline">
              {i.title}
            </Link>
            <span className="text-xs text-slate-400">{i.category}</span>
            <span className="text-xs tabular-nums text-slate-400">{i.date}</span>
            {i.source === "editor" && <span className="text-xs text-ink-700">{i.fromCode ? "에디터 수정본" : "에디터 작성"}</span>}
            <a href={`/insights/${i.slug}`} target="_blank" rel="noopener noreferrer" className="text-xs text-slate-500 hover:text-ink-950">
              보기
            </a>
            {i.source === "editor" && (
              <button onClick={() => void remove(i)} className="text-xs text-slate-400 hover:text-red-600">
                {i.fromCode ? "원래대로" : "삭제"}
              </button>
            )}
          </li>
        ))}
        {shown.length === 0 && <li className="px-4 py-10 text-center text-sm text-slate-400">글이 없습니다.</li>}
      </ul>
    </main>
  );
}
