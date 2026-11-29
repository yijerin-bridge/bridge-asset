"use client";

import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { TableKit } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import Youtube from "@tiptap/extension-youtube";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import EditorToolbar from "@/components/admin/EditorToolbar";
import { insightApi, uploadImage } from "@/lib/adminClient";

export type EditablePost = {
  slug: string;
  title: string;
  description: string;
  category: string;
  keywords: string[];
  date: string;
  updated?: string;
  status?: "draft" | "published";
  lead: string;
  heroImage?: { src: string; alt: string };
  faqs: { q: string; a: string }[];
  html: string;
  createdAt?: string;
  updatedAt?: string;
};

const DESC_MIN = 80;
const DESC_MAX = 160;

function imageFiles(list: FileList | null | undefined): File[] {
  return Array.from(list ?? []).filter((f) => f.type.startsWith("image/"));
}
function todayKST() {
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}
function toSlug(title: string) {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}
// 띄어쓰기 차이(50대 재테크 / 50대재테크)는 같은 키워드로 셉니다.
function countOf(text: string, kw: string) {
  const key = kw.replace(/\s+/g, "");
  if (!key) return 0;
  return text.replace(/\s+/g, "").split(key).length - 1;
}

export default function InsightEditor({
  initial,
  source,
  categories,
}: {
  initial?: EditablePost;
  source?: "code" | "editor";
  categories: string[];
}) {
  const editorRef = useRef<Editor | null>(null);
  const isNew = !initial;

  const [savedSlug, setSavedSlug] = useState<string | undefined>(initial?.slug);
  const [fromCode, setFromCode] = useState(source === "code");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial?.slug));
  const [category, setCategory] = useState(initial?.category ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [keywords, setKeywords] = useState((initial?.keywords ?? []).join(", "));
  const [lead, setLead] = useState(initial?.lead ?? "");
  const [date, setDate] = useState(initial?.date ?? todayKST());
  const [hero, setHero] = useState<{ src: string; alt: string } | undefined>(initial?.heroImage);
  const [faqs, setFaqs] = useState(initial?.faqs ?? []);
  const [status, setStatus] = useState<"draft" | "published">(initial?.status ?? "draft");
  const [savedAt, setSavedAt] = useState(initial?.updatedAt || null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [preview, setPreview] = useState(false);
  const [bodyHtml, setBodyHtml] = useState(initial?.html ?? "");
  const [bodyText, setBodyText] = useState("");

  const touch = () => setDirty(true);

  const insertImages = useCallback(async (files: File[], pos?: number) => {
    const editor = editorRef.current;
    if (!editor) return;
    try {
      for (const file of files) {
        setNotice({ kind: "ok", text: "사진을 올리는 중…" });
        const src = await uploadImage(file);
        const nodes = [{ type: "image", attrs: { src, alt: file.name.replace(/\.[^.]+$/, "") } }, { type: "paragraph" }];
        if (pos != null) editor.chain().focus().insertContentAt(pos, nodes).run();
        else editor.chain().focus().insertContent(nodes).run();
        pos = undefined;
      }
      setNotice(null);
    } catch (e) {
      setNotice({ kind: "error", text: e instanceof Error ? e.message : "사진을 넣지 못했습니다." });
    }
  }, []);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true },
      }),
      Image,
      TableKit.configure({ table: { resizable: false } }),
      Youtube.configure({ nocookie: true, width: 640, height: 360, modestBranding: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Placeholder.configure({
        placeholder: "본문을 입력하세요. 소제목은 [큰 제목]으로 넣어 주세요. 사진은 끌어다 놓거나 붙여넣어도 들어갑니다.",
      }),
    ],
    content: initial?.html ?? "",
    editorProps: {
      attributes: { class: "article-body editor-surface", "aria-label": "글 본문" },
      handlePaste: (_view, event) => {
        const files = imageFiles(event.clipboardData?.files);
        if (!files.length) return false;
        event.preventDefault();
        void insertImages(files);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false;
        const files = imageFiles(event.dataTransfer?.files);
        if (!files.length) return false;
        event.preventDefault();
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        void insertImages(files, pos);
        return true;
      },
    },
    onCreate: ({ editor: e }) => setBodyText(e.getText()),
    onUpdate: ({ editor: e }) => {
      setDirty(true);
      setBodyHtml(e.getHTML());
      setBodyText(e.getText());
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  const kwList = useMemo(() => keywords.split(",").map((k) => k.trim()).filter(Boolean), [keywords]);
  // 글자수 = 첫 문단 + 본문 + FAQ (공백 포함), 홈페이지 글 기준(2,500자 이하)과 같은 방식
  const fullText = [lead, bodyText, ...faqs.flatMap((f) => [f.q, f.a])].join("\n");
  const charCount = fullText.replace(/\n/g, "").length;

  async function save(next: "draft" | "published") {
    if (!editor) return;
    const missing: string[] = [];
    if (!title.trim()) missing.push("제목");
    if (next === "published") {
      if (editor.isEmpty) missing.push("본문");
      if (!description.trim()) missing.push("요약");
      if (!lead.trim()) missing.push("첫 문단");
    }
    if (missing.length) {
      setNotice({ kind: "error", text: `${next === "published" ? "발행하려면" : "저장하려면"} ${missing.join(", ")}을(를) 입력해 주세요.` });
      return;
    }
    setBusy(true);
    try {
      const r = await insightApi<{ post: EditablePost }>("save", {
        previousSlug: savedSlug,
        post: {
          slug: slug || toSlug(title),
          title: title.trim(),
          description,
          category,
          keywords: kwList,
          date,
          updated: initial?.updated,
          status: next,
          lead,
          heroImage: hero,
          faqs,
          html: editor.getHTML(),
        },
      });
      if (!r.ok) {
        setNotice({ kind: "error", text: r.error || "저장하지 못했습니다." });
        return;
      }
      setSavedSlug(r.post.slug);
      setSlug(r.post.slug);
      setStatus(r.post.status ?? next);
      setSavedAt(r.post.updatedAt ?? null);
      setFromCode(false);
      setDirty(false);
      setNotice({
        kind: "ok",
        text:
          next === "published"
            ? status === "published"
              ? "발행한 글을 업데이트했습니다."
              : "발행했습니다. 사이트에 바로 반영됩니다."
            : "초안으로 저장했습니다.",
      });
      if (isNew || r.post.slug !== initial?.slug) {
        window.history.replaceState(null, "", `/admin/insights/edit/${encodeURIComponent(r.post.slug)}`);
      }
    } catch {
      setNotice({ kind: "error", text: "저장하지 못했습니다. 잠시 후 다시 시도해 주세요." });
    } finally {
      setBusy(false);
    }
  }

  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void saveRef.current(status);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [status]);

  useEffect(() => {
    if (!dirty) return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  const field = "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-ink-950";
  const label = "mb-1.5 block text-sm font-medium text-ink-950";

  return (
    <div className="mx-auto grid max-w-[1280px] gap-6 px-4 py-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:px-6">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Link href="/admin/insights" className="text-sm text-slate-500 hover:text-ink-950">
            ← 글 목록
          </Link>
          <div className="flex rounded-md border border-slate-200 p-0.5 text-sm" role="group" aria-label="보기 방식">
            {[false, true].map((p) => (
              <button
                key={String(p)}
                type="button"
                aria-pressed={preview === p}
                onClick={() => {
                  if (p) setBodyHtml(editor?.getHTML() ?? bodyHtml);
                  setPreview(p);
                }}
                className={`rounded px-3 py-1.5 ${preview === p ? "bg-ink-950 text-white" : "text-slate-600"}`}
              >
                {p ? "미리보기" : "편집"}
              </button>
            ))}
          </div>
        </div>

        {fromCode && (
          <p className="mb-4 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-900">
            코드에 들어 있던 글을 에디터로 열었습니다. 저장하면 이 버전이 사이트에 보입니다. 카드형 칸은 소제목과 목록으로 바뀌었으니 한 번 훑어봐 주세요.
          </p>
        )}

        <div className={preview ? "hidden" : "rounded-lg border border-slate-200 bg-white"}>
          <label htmlFor="title" className="sr-only">
            제목
          </label>
          <textarea
            id="title"
            rows={1}
            value={title}
            onChange={(e) => {
              const next = e.target.value.replace(/\n/g, "");
              setTitle(next);
              if (!slugTouched) setSlug(toSlug(next));
              touch();
            }}
            placeholder="제목을 입력하세요"
            className="block w-full resize-none border-b border-slate-100 px-6 pt-6 pb-4 text-2xl font-bold text-ink-950 outline-none [field-sizing:content] placeholder:text-slate-300 md:px-10 md:text-3xl"
          />
          <div className="border-b border-slate-100 px-6 py-4 md:px-10">
            <label htmlFor="lead" className="mb-1.5 block text-xs font-semibold text-slate-500">
              첫 문단: 질문에 바로 답하는 2~3문장. 글 맨 위 강조 상자에 들어갑니다.
            </label>
            <textarea
              id="lead"
              rows={3}
              value={lead}
              onChange={(e) => {
                setLead(e.target.value);
                touch();
              }}
              className="w-full resize-y border-l-4 border-ink-950 bg-ink-50 p-4 text-base font-medium text-ink-950 outline-none"
            />
          </div>
          {editor && <EditorToolbar editor={editor} onPickImages={(files) => void insertImages(files)} />}
          <EditorContent editor={editor} className="px-6 py-6 md:px-10" />

          <div className="border-t border-slate-100 px-6 py-6 md:px-10">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink-950">자주 묻는 질문</h2>
              <button
                type="button"
                onClick={() => {
                  setFaqs([...faqs, { q: "", a: "" }]);
                  touch();
                }}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:border-ink-950"
              >
                + 질문 추가
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">구글·네이버 검색 결과에 질문과 답변으로 뜰 수 있습니다. 2~4개를 권합니다.</p>
            <div className="mt-4 space-y-3">
              {faqs.map((f, i) => (
                <div key={i} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="flex gap-2">
                    <input
                      value={f.q}
                      placeholder="질문"
                      onChange={(e) => {
                        setFaqs(faqs.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)));
                        touch();
                      }}
                      className={`${field} font-semibold`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setFaqs(faqs.filter((_, j) => j !== i));
                        touch();
                      }}
                      className="shrink-0 rounded-md px-2 text-sm text-slate-500 hover:text-red-600"
                    >
                      삭제
                    </button>
                  </div>
                  <textarea
                    value={f.a}
                    rows={3}
                    placeholder="답변"
                    onChange={(e) => {
                      setFaqs(faqs.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)));
                      touch();
                    }}
                    className={`${field} mt-2 resize-y`}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {preview && (
          <article className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="bg-ink-950 px-6 py-12 md:px-14">
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-point-400">{category || "분류 없음"}</span>
              <h1 className="mt-4 text-3xl font-bold leading-tight text-white md:text-4xl">{title || "제목 없음"}</h1>
            </div>
            <div className="px-6 py-10 md:px-14">
              {hero && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={hero.src} alt={hero.alt} className="mb-8 aspect-[16/7] w-full rounded-2xl border border-slate-200 object-cover" />
              )}
              {lead && <p className="border-l-4 border-ink-950 bg-ink-50 p-5 text-lg font-medium leading-relaxed text-ink-950">{lead}</p>}
              <div className="article-body mt-10" dangerouslySetInnerHTML={{ __html: bodyHtml }} />
              {faqs.length > 0 && (
                <section className="mt-14">
                  <h2 className="text-xl font-bold text-ink-950">자주 묻는 질문</h2>
                  <dl className="mt-6 space-y-4">
                    {faqs.map((f, i) => (
                      <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                        <dt className="font-semibold text-ink-950">{f.q}</dt>
                        <dd className="mt-2 text-sm leading-relaxed text-slate-600">{f.a}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}
            </div>
          </article>
        )}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${status === "published" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-700"}`}>
              {status === "published" ? "발행됨" : "초안"}
            </span>
            <span className="text-xs text-slate-500">
              {dirty
                ? "저장 안 된 변경 있음"
                : savedAt
                  ? `${new Date(savedAt).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" })} 저장`
                  : "아직 저장 안 함"}
            </span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void save("draft")}
              className="h-10 rounded-md border border-slate-300 text-sm font-medium text-ink-950 hover:border-ink-950 disabled:opacity-50"
            >
              {status === "published" ? "발행 취소" : "초안 저장"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void save("published")}
              className="h-10 rounded-md bg-ink-950 text-sm font-medium text-white hover:bg-ink-800 disabled:opacity-50"
            >
              {status === "published" ? "업데이트" : "발행하기"}
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500">Ctrl+S 로도 저장됩니다. 초안은 검색엔진에 노출되지 않습니다.</p>
          {savedSlug && !isNew && (
            <a href={`/insights/${savedSlug}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs text-ink-700 underline underline-offset-2">
              사이트에서 보기
            </a>
          )}
          {notice && (
            <p role="status" className={`mt-3 rounded-md px-3 py-2 text-sm ${notice.kind === "ok" ? "bg-slate-50 text-slate-700" : "bg-red-50 text-red-700"}`}>
              {notice.text}
            </p>
          )}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-medium text-ink-950">글 점검</h2>
          <p className={`mt-2 text-sm ${charCount > 2500 ? "text-red-600" : "text-slate-700"}`}>
            글자수 {charCount.toLocaleString()}자
            <span className="ml-1 text-xs text-slate-400">첫 문단+본문+FAQ, 공백 포함, 기준 2,500자 이하</span>
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {kwList.slice(0, 4).map((k) => {
              const n = countOf(fullText, k);
              return (
                <li key={k} className="flex justify-between gap-2">
                  <span className="truncate text-slate-600">{k}</span>
                  <span className={`tabular-nums ${n >= 5 && n <= 20 ? "text-emerald-700" : "text-amber-700"}`}>{n}회</span>
                </li>
              );
            })}
            {kwList.length === 0 && <li className="text-xs text-slate-400">키워드를 넣으면 글 속 횟수가 보입니다 (5~20회 권장).</li>}
          </ul>
        </section>

        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
          <div>
            <label htmlFor="category" className={label}>
              분류
            </label>
            <input
              id="category"
              list="category-list"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                touch();
              }}
              placeholder="예: 자산관리 기초"
              className={field}
            />
            <datalist id="category-list">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="keywords" className={label}>
              키워드
            </label>
            <input
              id="keywords"
              value={keywords}
              onChange={(e) => {
                setKeywords(e.target.value);
                touch();
              }}
              placeholder="50대 재무설계, 50대 재테크"
              className={field}
            />
            <p className="mt-1 text-xs text-slate-500">쉼표로 구분합니다. 맨 앞 키워드가 가장 중요합니다.</p>
          </div>

          <div>
            <div className="mb-1.5 flex items-baseline justify-between">
              <label htmlFor="description" className="text-sm font-medium text-ink-950">
                요약 (검색 결과 설명)
              </label>
              <span
                className={`text-xs tabular-nums ${
                  description.length > DESC_MAX ? "text-red-600" : description.length >= DESC_MIN ? "text-slate-700" : "text-slate-400"
                }`}
              >
                {description.length} / {DESC_MIN}~{DESC_MAX}자
              </span>
            </div>
            <textarea
              id="description"
              rows={4}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                touch();
              }}
              placeholder="검색 결과와 글 목록에 보이는 두세 문장"
              className={`${field} resize-y`}
            />
          </div>

          <div>
            <label htmlFor="slug" className={label}>
              주소
            </label>
            <div className="flex items-center rounded-md border border-slate-300 bg-slate-50 text-sm focus-within:border-ink-950">
              <span className="shrink-0 pl-3 text-slate-400">/insights/</span>
              <input
                id="slug"
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value);
                  setSlugTouched(true);
                  touch();
                }}
                onBlur={() => setSlug(toSlug(slug))}
                className="min-w-0 flex-1 bg-transparent py-2 pr-3 outline-none"
              />
            </div>
            <p className="mt-1 text-xs text-slate-500">영문 소문자와 하이픈을 권합니다 (예: fifties-financial-planning). 발행 후에는 바꾸지 마세요.</p>
          </div>

          <div>
            <label htmlFor="date" className={label}>
              작성일
            </label>
            <input
              id="date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                touch();
              }}
              className={field}
            />
          </div>

          <div>
            <span className={label}>대표 이미지</span>
            {hero ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={hero.src} alt="" className="aspect-[1.91/1] w-full rounded-md border border-slate-200 object-cover" />
            ) : (
              <div className="grid aspect-[1.91/1] place-items-center rounded-md border border-dashed border-slate-300 text-xs text-slate-400">
                글 맨 위와 카카오톡 공유 썸네일에 쓰입니다
              </div>
            )}
            <div className="mt-2 flex gap-3 text-xs">
              <label className="cursor-pointer text-slate-600 hover:text-ink-950">
                {hero ? "다른 사진으로" : "사진 선택"}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    try {
                      setNotice({ kind: "ok", text: "대표 이미지를 올리는 중…" });
                      const src = await uploadImage(file, { forceJpeg: true });
                      setHero({ src, alt: hero?.alt || title });
                      setNotice(null);
                      touch();
                    } catch (err) {
                      setNotice({ kind: "error", text: err instanceof Error ? err.message : "대표 이미지를 넣지 못했습니다." });
                    }
                  }}
                />
              </label>
              {hero && (
                <button
                  type="button"
                  onClick={() => {
                    setHero(undefined);
                    touch();
                  }}
                  className="text-slate-600 hover:text-red-600"
                >
                  빼기
                </button>
              )}
            </div>
            {hero && (
              <input
                value={hero.alt}
                onChange={(e) => {
                  setHero({ ...hero, alt: e.target.value });
                  touch();
                }}
                placeholder="사진 설명 (검색엔진용)"
                className={`${field} mt-2 text-xs`}
              />
            )}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-medium text-ink-950">검색 결과 미리보기</h2>
          <div className="mt-3 rounded-md bg-slate-50 p-3">
            <p className="truncate text-xs text-slate-500">bridgeasset.kr/insights/{slug || "주소"}</p>
            <p className="mt-0.5 line-clamp-2 text-[15px] leading-snug text-[#1a0dab]">{title || "제목"} | 브릿지자산관리</p>
            <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-600">{description || "요약을 입력하면 여기에 보입니다."}</p>
          </div>
        </section>
      </aside>
    </div>
  );
}
