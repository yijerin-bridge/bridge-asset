import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import Link from "next/link";
import { getPublishedInsights } from "@/lib/allInsights";
import { SectionHeading, CtaSection } from "@/components/ui";
import JsonLd from "@/components/JsonLd";
import { breadcrumbJsonLd } from "@/lib/jsonld";

export const metadata: Metadata = {
  title: "인사이트 — 자산관리 전문가의 투자·재무 콘텐츠",
  description:
    "역외보험·달러자산, 스타트업 투자, 상속·연금까지. 브릿지자산관리 대표 이재린이 직접 정리하는 실전 자산관리 인사이트입니다.",
  alternates: { canonical: "/insights" },
  openGraph: {
    title: "인사이트 | 브릿지자산관리",
    description: "자산관리 전문가가 직접 쓰는 투자·재무 인사이트.",
  },
};

export default async function InsightsPage() {
  const sorted = [...(await getPublishedInsights())].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "홈", path: "/" },
          { name: "인사이트", path: "/insights" },
        ])}
      />
      <PageHeader
        title="자산관리 인사이트"
        description="역외보험·달러자산, 스타트업 투자, 상속·연금까지. 판매가 아닌 진단의 관점에서 자산관리 전문가가 직접 정리합니다."
      />

      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-20">
        {sorted.length === 0 ? (
          <p className="text-center text-slate-500">준비 중입니다.</p>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 md:grid-cols-3">
            {sorted.map((a) => (
              <li key={a.slug}>
                <Link
                  href={`/insights/${a.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm hover:border-ink-600 hover:shadow-md transition-all duration-200 cursor-pointer"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                    {a.heroImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={a.heroImage.src}
                        alt={a.heroImage.alt}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center bg-ink-950 px-6 text-center text-sm font-semibold text-white/80">
                        {a.category}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="rounded-full bg-ink-50 px-2.5 py-1 font-semibold text-ink-700">
                        {a.category}
                      </span>
                      <span className="text-slate-400">{a.date}</span>
                    </div>
                    <h2 className="mt-3 text-base font-bold leading-snug text-ink-950 line-clamp-2 group-hover:text-ink-700">
                      {a.title}
                    </h2>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600 line-clamp-3">
                      {a.description}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <CtaSection />
    </>
  );
}
