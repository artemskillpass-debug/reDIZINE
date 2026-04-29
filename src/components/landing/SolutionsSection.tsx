import {
  CONFIGURABLE_SOLUTIONS,
  LINK_EXPLORE,
  SOLUTIONS_SECTION_SUBTITLE,
  SOLUTIONS_SECTION_TITLE,
} from '../../data/landingContent'

export default function SolutionsSection() {
  return (
    <section className="border-b border-slate-100 bg-sc-soft/35 py-14 md:py-20">
      <div className="mx-auto max-w-[77rem] px-5 md:px-8 lg:px-0">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="font-['Poppins',sans-serif] text-2xl font-semibold text-sc-navy md:text-4xl">
            {SOLUTIONS_SECTION_TITLE}
          </h2>
          <p className="mt-4 text-lg text-sc-muted md:text-xl">
            {SOLUTIONS_SECTION_SUBTITLE}
          </p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {CONFIGURABLE_SOLUTIONS.map((s) => (
            <article
              key={s.title}
              className="flex flex-col rounded-2xl border border-white bg-white p-8 shadow-lg shadow-slate-900/5 transition hover:-translate-y-0.5 hover:shadow-xl"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-sc-brand">{s.eyebrow}</p>
              <h3 className="mt-2 font-['Poppins',sans-serif] text-xl font-semibold text-sc-navy">{s.title}</h3>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-sc-muted">{s.body}</p>
              <a href="#" className="mt-6 inline-flex text-sm font-semibold text-sc-brand hover:underline">
                {LINK_EXPLORE}
              </a>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
