import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from 'lucide-react'

import {
  MID_CTA_PRIMARY,
  MID_CTA_SECONDARY,
  MID_CTA_SUBTITLE,
  MID_CTA_TITLE,
} from '../../data/landingContent'

const contacts = [
  {
    icon: Phone,
    label: 'Телефон',
    value: '+7 777 000 00 00',
    href: 'tel:+77770000000',
  },
  {
    icon: Mail,
    label: 'Email',
    value: 'info@skillpass.kz',
    href: 'mailto:info@skillpass.kz',
  },
  {
    icon: MapPin,
    label: 'Локация',
    value: 'Казахстан, Астана',
    href: '#',
  },
]

const benefits = [
  'Демонстрация платформы',
  'Консультация по внедрению',
  'Подбор решения под вашу компанию',
]

export default function MidJoinCta() {
  return (
    <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-br from-white via-sc-soft/40 to-white py-16 md:py-24">
      <div className="pointer-events-none absolute left-[-10rem] top-12 h-80 w-80 rounded-full bg-sc-brand/10 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-[-10rem] h-96 w-96 rounded-full bg-sc-soft/80 blur-3xl" />

      <div className="relative mx-auto max-w-[77rem] px-5 md:px-8 lg:px-0">
        <div className="grid overflow-hidden rounded-[2rem] border border-slate-200/70 bg-white/90 shadow-xl shadow-slate-900/5 backdrop-blur lg:grid-cols-[1.1fr_0.9fr]">
          {/* Left content */}
          <div className="relative overflow-hidden px-6 py-12 md:px-12 md:py-16 lg:px-16">
            <div className="pointer-events-none absolute left-[-7rem] top-[-7rem] h-80 w-80 rounded-full bg-sc-brand/10 blur-3xl" />
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(99,102,241,0.09),transparent_34%)]" />

            <div className="relative max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-sc-brand/20 bg-sc-brand/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-sc-brand">
                <ShieldCheck size={15} />
                Контакты SkillPass
              </span>

              <h2 className="mt-6 font-['Poppins',sans-serif] text-3xl font-semibold tracking-tight text-sc-navy md:text-5xl md:leading-tight">
                {MID_CTA_TITLE}
              </h2>

              <p className="mt-5 max-w-xl text-base leading-8 text-sc-muted md:text-lg">
                {MID_CTA_SUBTITLE}
              </p>

              <div className="mt-7 grid gap-3">
                {benefits.map((item) => (
                  <div key={item} className="flex items-center gap-3 text-sm font-medium text-sc-navy">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-50 text-green-600 ring-1 ring-green-100">
                      <CheckCircle2 size={15} strokeWidth={2.4} />
                    </span>
                    {item}
                  </div>
                ))}
              </div>

              <div className="mt-9 flex flex-wrap gap-3">
                <a
                  href="#"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-sc-brand px-8 font-semibold text-white shadow-lg shadow-sc-brand/20 transition hover:-translate-y-0.5 hover:bg-sc-brand-hover hover:shadow-xl hover:shadow-sc-brand/25"
                >
                  {MID_CTA_PRIMARY}
                  <ArrowRight size={18} />
                </a>

                <a
                  href="#"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-8 font-semibold text-sc-brand shadow-sm transition hover:-translate-y-0.5 hover:border-sc-brand/40 hover:bg-sc-brand/5"
                >
                  <MessageCircle size={18} />
                  {MID_CTA_SECONDARY}
                </a>
              </div>
            </div>
          </div>

          {/* Right contacts panel */}
          <div className="relative border-t border-slate-200/70 bg-slate-50/70 p-6 md:p-8 lg:border-l lg:border-t-0 lg:p-10">
            <div className="pointer-events-none absolute bottom-[-6rem] right-[-6rem] h-72 w-72 rounded-full bg-sc-brand/10 blur-3xl" />

            <div className="relative rounded-[1.5rem] border border-slate-200/80 bg-white p-5 shadow-lg shadow-slate-900/5 md:p-6">
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-sc-navy">
                    Связаться с нами
                  </p>
                  <p className="mt-1 text-sm leading-6 text-sc-muted">
                    Ответим на вопросы и покажем, как SkillPass помогает контролировать обучение.
                  </p>
                </div>

                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sc-brand/10 text-sc-brand ring-1 ring-sc-brand/15">
                  <Building2 size={21} strokeWidth={2.2} />
                </span>
              </div>

              <div className="space-y-3">
                {contacts.map((item) => {
                  const Icon = item.icon

                  return (
                    <a
                      key={item.label}
                      href={item.href}
                      className="group flex items-center gap-4 rounded-2xl border border-slate-200/70 bg-white p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-sc-brand/30 hover:bg-sc-brand/5 hover:shadow-md hover:shadow-slate-900/5"
                    >
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sc-brand/10 text-sc-brand ring-1 ring-sc-brand/15 transition group-hover:bg-sc-brand group-hover:text-white">
                        <Icon size={21} strokeWidth={2.2} />
                      </span>

                      <span className="min-w-0">
                        <span className="block text-xs font-medium uppercase tracking-wide text-sc-muted">
                          {item.label}
                        </span>
                        <span className="mt-1 block truncate font-semibold text-sc-navy">
                          {item.value}
                        </span>
                      </span>
                    </a>
                  )
                })}
              </div>

              <div className="mt-5 rounded-2xl border border-green-100 bg-green-50 p-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-green-600 ring-1 ring-green-100">
                    <CheckCircle2 size={18} strokeWidth={2.4} />
                  </span>

                  <div>
                    <p className="text-sm font-semibold text-sc-navy">
                      Готовы обсудить внедрение
                    </p>
                    <p className="mt-1 text-sm leading-6 text-sc-muted">
                      Подскажем, как запустить обучение, цифровые журналы и контроль сотрудников в вашей организации.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm">
                <p className="text-2xl font-bold text-sc-navy">500+</p>
                <p className="mt-1 text-xs leading-5 text-sc-muted">
                  компаний могут использовать платформу
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-sm">
                <p className="text-2xl font-bold text-sc-navy">24/7</p>
                <p className="mt-1 text-xs leading-5 text-sc-muted">
                  доступ к обучению и данным
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}