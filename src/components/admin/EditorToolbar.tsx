"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { useRef, useState, type ReactNode } from "react";

type UrlMode = "link" | "youtube" | null;

function Btn({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`flex h-9 min-w-9 items-center justify-center rounded-md px-2 text-sm transition-colors disabled:opacity-30 ${
        active ? "bg-gray-900 text-white" : "text-gray-700 hover:bg-gray-100"
      }`}
    >
      {children}
    </button>
  );
}

const Sep = () => <span className="mx-1 h-6 w-px bg-gray-200" aria-hidden />;

export default function EditorToolbar({
  editor,
  onPickImages,
}: {
  editor: Editor;
  onPickImages: (files: File[]) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [urlMode, setUrlMode] = useState<UrlMode>(null);
  const [url, setUrl] = useState("");

  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: e.isActive("heading", { level: 2 })
        ? "h2"
        : e.isActive("heading", { level: 3 })
          ? "h3"
          : "p",
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      left: e.isActive({ textAlign: "left" }),
      center: e.isActive({ textAlign: "center" }),
      right: e.isActive({ textAlign: "right" }),
      inTable: e.isActive("table"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  function openUrl(mode: Exclude<UrlMode, null>) {
    setUrlMode(mode);
    setUrl(mode === "link" ? (editor.getAttributes("link").href ?? "") : "");
  }

  function applyUrl() {
    const value = url.trim();
    if (urlMode === "link") {
      const chain = editor.chain().focus().extendMarkRange("link");
      if (value) chain.setLink({ href: /^https?:\/\//.test(value) ? value : `https://${value}` }).run();
      else chain.unsetLink().run();
    } else if (urlMode === "youtube" && value) {
      editor.chain().focus().setYoutubeVideo({ src: value }).run();
    }
    setUrlMode(null);
    setUrl("");
  }

  return (
    <div className="sticky top-0 z-10 border-b border-gray-200 bg-white/95 backdrop-blur">
      <div className="flex flex-wrap items-center gap-0.5 px-3 py-2">
        <select
          aria-label="문단 종류"
          value={s.block}
          onChange={(e) => {
            const v = e.target.value;
            const c = editor.chain().focus();
            if (v === "p") c.setParagraph().run();
            else c.setHeading({ level: v === "h2" ? 2 : 3 }).run();
          }}
          className="mr-1 h-9 rounded-md border border-gray-200 bg-white px-2 text-sm text-gray-800"
        >
          <option value="p">본문</option>
          <option value="h2">큰 제목</option>
          <option value="h3">작은 제목</option>
        </select>
        <Sep />
        <Btn label="굵게 (Ctrl+B)" active={s.bold} onClick={() => editor.chain().focus().toggleBold().run()}>
          <b>B</b>
        </Btn>
        <Btn label="기울임 (Ctrl+I)" active={s.italic} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <i className="font-serif">I</i>
        </Btn>
        <Btn label="밑줄 (Ctrl+U)" active={s.underline} onClick={() => editor.chain().focus().toggleUnderline().run()}>
          <u>U</u>
        </Btn>
        <Btn label="취소선" active={s.strike} onClick={() => editor.chain().focus().toggleStrike().run()}>
          <s>S</s>
        </Btn>
        <Sep />
        <Btn label="글머리 목록" active={s.bullet} onClick={() => editor.chain().focus().toggleBulletList().run()}>
          • 목록
        </Btn>
        <Btn label="번호 목록" active={s.ordered} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
          1. 목록
        </Btn>
        <Btn label="인용" active={s.quote} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
          ❝ 인용
        </Btn>
        <Btn label="구분선" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
          ― 구분선
        </Btn>
        <Sep />
        <Btn label="왼쪽 정렬" active={s.left} onClick={() => editor.chain().focus().setTextAlign("left").run()}>
          왼쪽
        </Btn>
        <Btn label="가운데 정렬" active={s.center} onClick={() => editor.chain().focus().setTextAlign("center").run()}>
          가운데
        </Btn>
        <Btn label="오른쪽 정렬" active={s.right} onClick={() => editor.chain().focus().setTextAlign("right").run()}>
          오른쪽
        </Btn>
        <Sep />
        <Btn label="링크" active={s.link} onClick={() => openUrl("link")}>
          링크
        </Btn>
        <Btn label="사진 넣기" onClick={() => fileRef.current?.click()}>
          사진
        </Btn>
        <Btn
          label="표 넣기 (3×3)"
          onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
        >
          표
        </Btn>
        <Btn label="유튜브 영상 넣기" onClick={() => openUrl("youtube")}>
          유튜브
        </Btn>
        <Sep />
        <Btn label="되돌리기 (Ctrl+Z)" disabled={!s.canUndo} onClick={() => editor.chain().focus().undo().run()}>
          ↶
        </Btn>
        <Btn label="다시 실행 (Ctrl+Y)" disabled={!s.canRedo} onClick={() => editor.chain().focus().redo().run()}>
          ↷
        </Btn>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            if (files.length) onPickImages(files);
            e.target.value = "";
          }}
        />
      </div>

      {s.inTable && (
        <div className="flex flex-wrap items-center gap-1 border-t border-gray-100 bg-gray-50 px-3 py-1.5 text-sm">
          <span className="mr-2 text-xs font-medium text-gray-500">표 편집</span>
          {[
            ["위에 줄 추가", () => editor.chain().focus().addRowBefore().run()],
            ["아래에 줄 추가", () => editor.chain().focus().addRowAfter().run()],
            ["줄 삭제", () => editor.chain().focus().deleteRow().run()],
            ["왼쪽에 칸 추가", () => editor.chain().focus().addColumnBefore().run()],
            ["오른쪽에 칸 추가", () => editor.chain().focus().addColumnAfter().run()],
            ["칸 삭제", () => editor.chain().focus().deleteColumn().run()],
            ["첫 줄 제목 켜기/끄기", () => editor.chain().focus().toggleHeaderRow().run()],
            ["셀 합치기/나누기", () => editor.chain().focus().mergeOrSplit().run()],
          ].map(([label, fn]) => (
            <button
              key={label as string}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={fn as () => void}
              className="rounded border border-gray-200 bg-white px-2 py-1 text-gray-700 hover:border-gray-400"
            >
              {label as string}
            </button>
          ))}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus().deleteTable().run()}
            className="ml-auto rounded border border-red-200 bg-white px-2 py-1 text-red-600 hover:border-red-600"
          >
            표 삭제
          </button>
        </div>
      )}

      {urlMode && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            applyUrl();
          }}
          className="flex items-center gap-2 border-t border-gray-100 bg-gray-50 px-3 py-2"
        >
          <label htmlFor="url-input" className="shrink-0 text-sm font-medium text-gray-700">
            {urlMode === "link" ? "링크 주소" : "유튜브 주소"}
          </label>
          <input
            id="url-input"
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={urlMode === "link" ? "https://… (비우고 적용하면 링크 해제)" : "https://youtu.be/…"}
            className="h-9 min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-3 text-sm outline-none focus:border-gray-900"
          />
          <button type="submit" className="h-9 rounded-md bg-gray-900 px-4 text-sm text-white">
            적용
          </button>
          <button
            type="button"
            onClick={() => setUrlMode(null)}
            className="h-9 rounded-md px-3 text-sm text-gray-600 hover:bg-gray-100"
          >
            취소
          </button>
        </form>
      )}
    </div>
  );
}