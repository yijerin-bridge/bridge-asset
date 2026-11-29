"use client";

// 관리자 화면 공용: 로그인 비밀번호(세션 저장)와 API 호출
const PW_KEY = "bridge_admin_pw";

export function getAdminPw(): string {
  try {
    return sessionStorage.getItem(PW_KEY) || "";
  } catch {
    return "";
  }
}

export function setAdminPw(pw: string) {
  try {
    sessionStorage.setItem(PW_KEY, pw);
  } catch {}
}

export async function insightApi<T = Record<string, unknown>>(action: string, data: Record<string, unknown> = {}) {
  const res = await fetch("/api/insights/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: getAdminPw(), action, ...data }),
  });
  const json = await res.json().catch(() => ({ ok: false, error: "서버 응답을 읽지 못했습니다." }));
  return { status: res.status, ...json } as { ok: boolean; error?: string; status: number } & T;
}

// 사진을 가로 최대 1600px로 줄여서 올립니다. (휴대폰 원본 수 MB를 그대로 올리지 않기 위해)
async function resize(file: File, maxWidth = 1600): Promise<File> {
  if (file.type === "image/gif" || file.type === "image/svg+xml") return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxWidth / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // PNG(도표·캡처)는 글자가 뭉개지지 않게 PNG로, 나머지는 JPG로
  const type = file.type === "image/png" ? "image/png" : "image/jpeg";
  const blob: Blob = await new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("변환 실패"))), type, 0.85));
  return new File([blob], file.name.replace(/\.[^.]+$/, type === "image/png" ? ".png" : ".jpg"), { type });
}

export async function uploadImage(file: File, opts?: { forceJpeg?: boolean }): Promise<string> {
  let f = await resize(file);
  if (opts?.forceJpeg && f.type !== "image/jpeg") {
    // 대표이미지는 카카오톡 공유 썸네일용으로 JPG로 저장
    const bitmap = await createImageBitmap(f);
    const c = document.createElement("canvas");
    c.width = bitmap.width;
    c.height = bitmap.height;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bitmap, 0, 0);
    const b: Blob = await new Promise((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error("변환 실패"))), "image/jpeg", 0.88));
    f = new File([b], "cover.jpg", { type: "image/jpeg" });
  }
  const form = new FormData();
  form.append("password", getAdminPw());
  form.append("file", f);
  const res = await fetch("/api/insights/upload", { method: "POST", body: form });
  const json = await res.json().catch(() => ({}));
  if (!json.ok) throw new Error(json.error || "사진을 올리지 못했습니다.");
  return json.url as string;
}
