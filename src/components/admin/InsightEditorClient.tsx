"use client";

import dynamic from "next/dynamic";

// 에디터는 브라우저에서만 그립니다 (서버 미리 렌더링 제외)
const InsightEditorClient = dynamic(() => import("./InsightEditor"), {
  ssr: false,
  loading: () => <p className="px-6 py-20 text-center text-sm text-slate-400">에디터를 여는 중…</p>,
});

export default InsightEditorClient;
