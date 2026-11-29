import "server-only";

// 관리자 비밀번호 확인 (Vercel 환경변수 ADMIN_PASSWORD)
export function checkAdmin(pw: unknown): "ok" | "unset" | "wrong" {
  const admin = process.env.ADMIN_PASSWORD;
  if (!admin) return "unset";
  return String(pw || "") === admin ? "ok" : "wrong";
}
