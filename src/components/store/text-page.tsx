import type { ReactNode } from "react";

export function TextPage({ title, intro, sections }: { title: string; intro?: ReactNode; sections: { id?: string; title: string; body: ReactNode }[] }) {
  return (
    <div className="wrap pt-10 lg:pt-14">
      <h1 className="text-4xl lg:text-6xl">{title}</h1>
      {intro && <p className="mt-4 max-w-prose text-lg text-soft">{intro}</p>}
      <div className="mt-10 max-w-3xl divide-y divide-line border-t border-line">
        {sections.map((s) => <section key={s.title} id={s.id} className="grid scroll-mt-24 gap-3 py-8 md:grid-cols-[13rem_1fr]"><h2 className="text-xl">{s.title}</h2><div className="grid gap-3 leading-relaxed">{s.body}</div></section>)}
      </div>
    </div>
  );
}
