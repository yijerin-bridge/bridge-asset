import type { Insight } from "@/lib/insights";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// 코드에 들어 있는 글(섹션 구조)을 에디터에서 고칠 수 있는 HTML로 바꿉니다.
export function insightToHtml(a: Pick<Insight, "sections">): string {
  const out: string[] = [];
  for (const s of a.sections) {
    out.push(`<h2>${esc(s.heading)}</h2>`);
    for (const p of s.paragraphs ?? []) out.push(`<p>${esc(p)}</p>`);
    if (s.image) {
      out.push(`<img src="${esc(s.image.src)}" alt="${esc(s.image.alt)}">`);
      if (s.image.caption) out.push(`<p style="text-align: center"><em>${esc(s.image.caption)}</em></p>`);
    }
    for (const c of s.cards ?? []) {
      out.push(`<h3>${esc(c.title)}${c.subtitle ? ` (${esc(c.subtitle)})` : ""}</h3>`);
      out.push(`<ul>${c.points.map((pt) => `<li><p>${esc(pt)}</p></li>`).join("")}</ul>`);
    }
    if (s.sources?.length) {
      out.push(
        `<ul>${s.sources.map((x) => `<li><p><a href="${esc(x.href)}">${esc(x.label)}</a></p></li>`).join("")}</ul>`
      );
    }
    if (s.bullets?.length) out.push(`<ul>${s.bullets.map((b) => `<li><p>${esc(b)}</p></li>`).join("")}</ul>`);
  }
  return out.join("");
}

// 본문 HTML을 큰 제목(h2) 단위로 나눕니다. 중간에 상담 안내를 끼워 넣을 때 씁니다.
export function splitAtH2(html: string): string[] {
  return html.split(/(?=<h2[ >])/).filter((s) => s.trim());
}
