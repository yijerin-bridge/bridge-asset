import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { checkAdmin } from "@/lib/adminAuth";

export const runtime = "nodejs";

// Blob 토큰 찾기: 기본 이름(BLOB_READ_WRITE_TOKEN)이 없으면, 연결 시 접두어를 바꾼 경우
// (예: BRIDGE_IMAGES_READ_WRITE_TOKEN)까지 값 모양(vercel_blob_rw_)으로 찾습니다.
function blobToken(): string | undefined {
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN;
  for (const [k, v] of Object.entries(process.env)) {
    if (k.endsWith("READ_WRITE_TOKEN") && v?.startsWith("vercel_blob_rw_")) return v;
  }
  return undefined;
}
export const dynamic = "force-dynamic";

// 에디터 사진 업로드 → Vercel Blob (환경변수 BLOB_READ_WRITE_TOKEN)
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ ok: false, error: "잘못된 요청입니다." }, { status: 400 });
  const auth = checkAdmin(form.get("password"));
  if (auth !== "ok") return NextResponse.json({ ok: false, error: "비밀번호가 올바르지 않습니다." }, { status: 401 });
  // 새 방식 Blob 연결은 BLOB_STORE_ID만 넣어 주고, 인증은 Vercel이 자동(OIDC)으로 처리합니다.
  const token = blobToken();
  if (!token && !process.env.BLOB_STORE_ID) {
    return NextResponse.json(
      { ok: false, error: "사진 저장소(Vercel Blob)가 아직 연결되지 않았습니다." },
      { status: 503 }
    );
  }
  const file = form.get("file");
  if (!(file instanceof File) || !file.type.startsWith("image/")) {
    return NextResponse.json({ ok: false, error: "사진 파일만 올릴 수 있습니다." }, { status: 400 });
  }
  if (file.size > 4 * 1024 * 1024) {
    return NextResponse.json({ ok: false, error: "사진이 너무 큽니다 (4MB 이하)." }, { status: 413 });
  }
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  try {
    const blob = await put(`insights/${new Date().toISOString().slice(0, 10)}.${ext}`, file, {
      // 저장소가 비공개(Private)라 비공개로 올리고, /media/ 주소로 보여줍니다.
      access: "private",
      addRandomSuffix: true,
      contentType: file.type,
      ...(token ? { token } : {}),
    });
    return NextResponse.json({ ok: true, url: `/media/${blob.pathname}` });
  } catch (e) {
    console.error("Blob 업로드 실패", e);
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ ok: false, error: `사진 저장 실패: ${msg}` }, { status: 500 });
  }
}
