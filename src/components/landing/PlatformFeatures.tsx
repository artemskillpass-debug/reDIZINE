import {
  ClipboardCheck,
  FileCheck2,
  ShieldCheck,
  Users,
} from 'lucide-react'

import {
  PLATFORM_FEATURES,
  PLATFORM_SECTION_SUBTITLE,
  PLATFORM_SECTION_TITLE,
} from '../../data/landingContent'

const featureIcons = [
  ShieldCheck,
  ClipboardCheck,
  Users,
  FileCheck2,
]

export default function PlatformFeatures() {
  return (
    <section className="relative overflow-hidden border-b border-[rgba(230,168,32,0.2)] bg-sc-soft py-16 md:py-24">
      <div className="pointer-events-none absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 rounded-full bg-sc-brand/15 blur-3xl" />

      <div className="relative mx-auto max-w-[77rem] px-5 md:px-8 lg:px-0">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex rounded-full border border-[rgba(230,168,32,0.35)] bg-white px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-sc-navy shadow-[0_4px_20px_rgba(31,26,18,0.06)]">
            Возможности платформы
          </span>

          <h2 className="mt-5 font-['Poppins',sans-serif] text-3xl font-semibold tracking-tight text-sc-navy md:text-5xl">
            {PLATFORM_SECTION_TITLE}
          </h2>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-sc-muted md:text-lg">
            {PLATFORM_SECTION_SUBTITLE}
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:gap-6">
          {PLATFORM_FEATURES.map((f, index) => {
            const Icon = featureIcons[index % featureIcons.length]

            return (
              <article
                key={f.title}
                className="group relative overflow-hidden rounded-[24px] border border-[rgba(230,168,32,0.35)] bg-white p-6 shadow-[0_20px_50px_rgba(31,26,18,0.12)] transition-all duration-300 hover:-translate-y-1 hover:border-[rgba(230,168,32,0.55)] hover:shadow-[0_24px_55px_rgba(31,26,18,0.14)] md:p-8"
              >
                <div className="absolute right-0 top-0 h-24 w-24 translate-x-8 -translate-y-8 rounded-full bg-sc-brand/10 transition duration-300 group-hover:bg-sc-brand/15" />

                <div className="relative flex items-start gap-5">
                  <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFF4D6] text-[#E6A820] ring-1 ring-[rgba(230,168,32,0.35)] transition duration-300 group-hover:scale-105 group-hover:bg-sc-brand group-hover:text-[#1F1A12] group-hover:ring-transparent">
                    <Icon size={22} strokeWidth={2.2} />
                  </span>

                  <div className="min-w-0">
                    <h3 className="font-['Poppins',sans-serif] text-lg font-semibold text-sc-navy md:text-xl">
                      {f.title}
                    </h3>

                    <p className="mt-3 text-sm leading-7 text-sc-muted md:text-[15px]">
                      {f.body}
                    </p>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
