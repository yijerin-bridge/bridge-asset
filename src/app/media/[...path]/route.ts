import { get } from "@vercel/blob";

export const runtime = "nodejs";

// 비공개(Private) Blob 저장소의 사진을 우리 도메인 주소로 보여줍니다.
// 예: /media/insights/2026-11-29-abc123.jpg
// 파일 이름에 무작위 꼬리가 붙어 내용이 바뀌지 않으므로 1년 동안 캐시합니다.
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const pathname = path.map(decodeURIComponent).join("/");
  if (!pathname.startsWith("insights/") || pathname.includes("..")) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const r = await get(pathname, { access: "private" });
    if (!r || r.statusCode !== 200) return new Response("Not found", { status: 404 });
    return new Response(r.stream, {
      headers: {
        "Content-Type": r.blob.contentType || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (e) {
    console.error("사진 불러오기 실패", e);
    return new Response("Not found", { status: 404 });
  }
}
