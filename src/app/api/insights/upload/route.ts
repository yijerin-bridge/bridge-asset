import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { checkAdmin } from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 에디터 사진 업로드 → Vercel Blob (환경변수 BLOB_READ_WRITE_TOKEN)
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ ok: false, error: "잘못된 요청입니다." }, { status: 400 });
  const auth = checkAdmin(form.get("password"));
  if (auth !== "ok") return NextResponse.json({ ok: false, error: "비밀번호가 올바르지 않습니다." }, { status: 401 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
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
  const blob = await put(`insights/${new Date().toISOString().slice(0, 10)}.${ext}`, file, {
    access: "public",
    addRandomSuffix: true,
    contentType: file.type,
  });
  return NextResponse.json({ ok: true, url: blob.url });
}
