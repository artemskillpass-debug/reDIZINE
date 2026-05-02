import { useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowRight, Building2, CheckCircle2, Mail, Phone, Sparkles } from 'lucide-react'
import AuthShell from './AuthShell'
import AnimatedField from './AnimatedField'

const benefits = [
  {
    title: 'Живое знакомство с платформой',
    text: 'Без скучных слайдов — покажем SkillPass прямо на примере ваших задач.',
  },
  {
    title: 'Лёгкий старт',
    text: 'Поможем с настройкой и поддержим команду, чтобы всё заработало быстро.',
  },
  {
    title: 'Тариф под вашу команду',
    text: 'Подберём план по размеру и сфере — заплатите только за то, что нужно.',
  },
]

function formatPhone(input: string): string {
  const digits = input.replace(/\D/g, '').slice(0, 11)
  if (!digits) return ''
  const normalized = digits.startsWith('8') ? '7' + digits.slice(1) : digits
  const d = normalized.padEnd(11, ' ').slice(0, 11)
  const country = d[0]
  const area = d.slice(1, 4).trim()
  const a = d.slice(4, 7).trim()
  const b = d.slice(7, 9).trim()
  const c = d.slice(9, 11).trim()
  let out = `+${country.trim()}`
  if (area) out += ` (${area}`
  if (area.length === 3) out += ')'
  if (a) out += ` ${a}`
  if (b) out += `-${b}`
  if (c) out += `-${c}`
  return out.trim()
}

export default function DemoPage() {
  const reduce = useReducedMotion()
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [organization, setOrganization] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (loading || submitted) return
    setLoading(true)
    window.setTimeout(() => {
      setLoading(false)
      setSubmitted(true)
    }, 1000)
  }

  const sidePanel = (
    <ul className="space-y-3">
      {benefits.map((item, i) => (
        <motion.li
          key={item.title}
          initial={reduce ? false : { opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{
            duration: 0.45,
            delay: 0.3 + i * 0.08,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="flex items-start gap-3 rounded-2xl border border-[rgba(230,168,32,0.28)] bg-white/70 p-4 backdrop-blur"
        >
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FFF4D6] text-[#E6A820] ring-1 ring-[rgba(230,168,32,0.45)]">
            <CheckCircle2 size={17} strokeWidth={2.4} />
          </span>
          <span className="min-w-0">
            <span className="block font-semibold text-sc-navy">{item.title}</span>
            <span className="mt-0.5 block text-sm leading-6 text-sc-muted">{item.text}</span>
          </span>
        </motion.li>
      ))}
    </ul>
  )

  return (
    <AuthShell
      badge="Запросить демо"
      title="Покажем SkillPass на примере вашей организации"
      subtitle="Оставьте контакты — менеджер свяжется, проведёт демо и поможет настроить обучение, журналы и аналитику под ваши задачи."
      side={sidePanel}
    >
      <div className="mb-7 flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sc-brand text-[#1F1A12] shadow-[0_10px_30px_rgba(247,183,44,0.35)]">
          <Sparkles size={22} strokeWidth={2.2} />
        </span>
        <div>
          <p className="font-['Poppins',sans-serif] text-xl font-semibold text-sc-navy">
            Заявка на демо
          </p>
          <p className="text-sm text-sc-muted">Заполните форму — это займёт меньше минуты</p>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {submitted ? (
          <motion.div
            key="success"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-2xl border border-[rgba(230,168,32,0.45)] bg-[#FFF4D6] p-6 text-center"
          >
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sc-brand text-[#1F1A12] shadow-[0_10px_30px_rgba(247,183,44,0.35)]">
              <CheckCircle2 size={26} strokeWidth={2.4} />
            </span>
            <p className="mt-4 font-['Poppins',sans-serif] text-lg font-semibold text-sc-navy">
              Заявка отправлена
            </p>
            <p className="mt-1 text-sm leading-6 text-sc-muted">
              Спасибо! Мы свяжемся с вами по почте{' '}
              <span className="font-semibold text-sc-navy">{email || 'указанной в форме'}</span> в течение рабочего дня.
            </p>
            <a
              href="/"
              className="mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[rgba(31,26,18,0.12)] bg-white px-6 text-sm font-semibold text-sc-navy transition hover:-translate-y-0.5 hover:border-[rgba(230,168,32,0.45)] hover:bg-[#FFF8E8]"
            >
              На главную
              <ArrowRight size={16} />
            </a>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            onSubmit={handleSubmit}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-3.5"
          >
            <AnimatedField
              index={0}
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              required
              icon={<Mail size={18} strokeWidth={2.2} />}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              hint="На этот адрес отправим приглашение и материалы."
            />

            <AnimatedField
              index={1}
              label="Телефон организации"
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              inputMode="tel"
              icon={<Phone size={18} strokeWidth={2.2} />}
              value={phone}
              onChange={(e) => setPhone(formatPhone(e.target.value))}
              hint="Формат: +7 (701) 123-45-67."
            />

            <AnimatedField
              index={2}
              label="Название организации"
              name="organization"
              type="text"
              autoComplete="organization"
              required
              icon={<Building2 size={18} strokeWidth={2.2} />}
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              hint="Полное или сокращённое название юр. лица."
            />

            <motion.label
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-center gap-3 pt-1 text-sm leading-6 text-sc-muted"
            >
              <input
                type="checkbox"
                required
                defaultChecked
                className="h-4 w-4 shrink-0 rounded border-[rgba(31,26,18,0.25)] accent-[#F7B72C]"
              />
              <span>
                Соглашаюсь с{' '}
                <a href="#" className="font-semibold text-[#E6A820] hover:text-sc-navy">
                  политикой обработки данных
                </a>
                .
              </span>
            </motion.label>

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={reduce ? undefined : { y: -2 }}
              whileTap={reduce ? undefined : { scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 400, damping: 24 }}
              className="group mt-1 inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-sc-brand px-6 text-base font-semibold text-[#1F1A12] shadow-[0_16px_40px_rgba(247,183,44,0.32)] transition-colors hover:bg-[#FFD36A] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? (
                <span className="flex items-center gap-3">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#1F1A12]/30 border-t-[#1F1A12]" />
                  Отправляем…
                </span>
              ) : (
                <>
                  Запросить демо
                  <ArrowRight
                    size={18}
                    className="transition-transform duration-300 group-hover:translate-x-1"
                  />
                </>
              )}
            </motion.button>

            <p className="pt-2 text-center text-sm text-sc-muted">
              Уже есть аккаунт?{' '}
              <a href="/login" className="font-semibold text-[#E6A820] transition hover:text-sc-navy">
                Войти
              </a>
            </p>
          </motion.form>
        )}
      </AnimatePresence>
    </AuthShell>
  )
}
