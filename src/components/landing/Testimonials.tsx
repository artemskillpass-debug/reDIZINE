import {
  TESTIMONIALS_CITE,
  TESTIMONIALS_QUOTE,
  TESTIMONIALS_ROLE,
  TESTIMONIALS_STAT1_LABEL,
  TESTIMONIALS_STAT1_VALUE,
  TESTIMONIALS_STAT2_LABEL,
  TESTIMONIALS_STAT2_VALUE,
  TESTIMONIALS_SUBTITLE,
  TESTIMONIALS_TITLE,
} from '../../data/landingContent'

export default function Testimonials() {
  return (
    <section className="border-b border-slate-100 bg-linear-to-b from-white to-sc-soft/40 py-14 md:py-20">
      <div className="mx-auto max-w-[77rem] px-5 md:px-8 lg:px-0">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="font-['Poppins',sans-serif] text-2xl font-semibold text-sc-navy md:text-3xl lg:text-4xl">
            {TESTIMONIALS_TITLE}
          </h2>
          <p className="mt-4 text-base text-sc-muted md:text-lg">
            {TESTIMONIALS_SUBTITLE}
          </p>
        </div>
        <div className="mx-auto mt-12 grid max-w-5xl gap-8 lg:grid-cols-2 lg:items-start">
          <blockquote className="rounded-3xl border border-slate-100 bg-white p-8 shadow-lg shadow-slate-900/5">
            <p className="text-lg leading-relaxed text-sc-navy">
              {TESTIMONIALS_QUOTE}
            </p>
            <footer className="mt-6 flex items-center gap-4 border-t border-slate-100 pt-6">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-sc-soft font-['Poppins',sans-serif] text-lg font-semibold text-sc-brand">
                SP
              </div>
              <div>
                <cite className="not-italic font-semibold text-sc-navy">{TESTIMONIALS_CITE}</cite>
                <p className="mt-0.5 text-sm text-sc-muted">
                  {TESTIMONIALS_ROLE}
                </p>
              </div>
            </footer>
          </blockquote>
          <div className="rounded-3xl border border-sc-brand/15 bg-sc-brand/5 p-8">
            <p className="font-['Poppins',sans-serif] text-5xl font-bold tracking-tight text-sc-brand">{TESTIMONIALS_STAT1_VALUE}</p>
            <p className="mt-1 text-sm font-medium uppercase tracking-wide text-sc-muted">{TESTIMONIALS_STAT1_LABEL}</p>
            <p className="mt-6 font-['Poppins',sans-serif] text-3xl font-bold text-sc-navy">{TESTIMONIALS_STAT2_VALUE}</p>
            <p className="mt-1 text-sm text-sc-muted">{TESTIMONIALS_STAT2_LABEL}</p>
          </div>
        </div>
      </div>
    </section>
  )
}
