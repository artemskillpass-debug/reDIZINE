import { useState, type FormEvent } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react'
import AuthShell from './AuthShell'
import AnimatedField from './AnimatedField'

const benefits = [
  'Единая точка входа во все обучающие программы',
  'Электронные журналы с юридической силой',
  'Аналитика по каждому сотруднику в реальном времени',
]

export default function LoginPage() {
  const reduce = useReducedMotion()
  const [login, setLogin] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (loading || submitted) return
    setLoading(true)
    window.setTimeout(() => {
      setLoading(false)
      setSubmitted(true)
    }, 900)
  }

  const sidePanel = (
    <ul className="space-y-3">
      {benefits.map((item, i) => (
        <motion.li
          key={item}
          initial={reduce ? false : { opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{
            duration: 0.45,
            delay: 0.32 + i * 0.08,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="flex items-start gap-3 rounded-2xl border border-[rgba(230,168,32,0.28)] bg-white/70 p-3.5 backdrop-blur"
        >
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FFF4D6] text-[#E6A820] ring-1 ring-[rgba(230,168,32,0.45)]">
            <CheckCircle2 size={16} strokeWidth={2.4} />
          </span>
          <span className="text-sm font-medium leading-6 text-sc-navy">{item}</span>
        </motion.li>
      ))}
    </ul>
  )

  return (
    <AuthShell
      badge="Личный кабинет"
      title="С возвращением в SkillPass"
      subtitle="Войдите, чтобы продолжить обучение, проверить журналы и управлять сотрудниками вашей организации."
      side={sidePanel}
    >
      <div className="mb-7 flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sc-brand text-[#1F1A12] shadow-[0_10px_30px_rgba(247,183,44,0.35)]">
          <ShieldCheck size={22} strokeWidth={2.2} />
        </span>
        <div>
          <p className="font-['Poppins',sans-serif] text-xl font-semibold text-sc-navy">
            Вход в аккаунт
          </p>
          <p className="text-sm text-sc-muted">Заполните данные для входа в систему</p>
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
              <Sparkles size={26} strokeWidth={2.2} />
            </span>
            <p className="mt-4 font-['Poppins',sans-serif] text-lg font-semibold text-sc-navy">
              Проверьте почту
            </p>
            <p className="mt-1 text-sm leading-6 text-sc-muted">
              Мы отправили ссылку для входа на <span className="font-semibold text-sc-navy">{email || 'вашу почту'}</span>.
            </p>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            onSubmit={handleSubmit}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-4"
          >
            <AnimatedField
              index={0}
              label="Логин"
              name="login"
              type="text"
              autoComplete="username"
              required
              icon={<User size={18} strokeWidth={2.2} />}
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              hint="Имя пользователя или ID сотрудника, который выдала организация."
            />

            <AnimatedField
              index={1}
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              required
              icon={<Mail size={18} strokeWidth={2.2} />}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              hint="На указанную почту отправим ссылку для подтверждения входа."
            />

            <AnimatedField
              index={2}
              label="Пароль"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              icon={<KeyRound size={18} strokeWidth={2.2} />}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hint="Минимум 8 символов. Не передавайте пароль третьим лицам."
              trailing={
                <motion.button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  whileTap={reduce ? undefined : { scale: 0.92 }}
                  transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                  aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                  aria-pressed={showPassword}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF4D6] text-[#E6A820] ring-1 ring-[rgba(230,168,32,0.35)] transition-colors hover:bg-sc-brand hover:text-[#1F1A12] hover:ring-transparent"
                >
                  {showPassword ? (
                    <EyeOff size={17} strokeWidth={2.2} />
                  ) : (
                    <Eye size={17} strokeWidth={2.2} />
                  )}
                </motion.button>
              }
            />

            <motion.button
              type="submit"
              disabled={loading}
              whileHover={reduce ? undefined : { y: -2 }}
              whileTap={reduce ? undefined : { scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 400, damping: 24 }}
              className="group mt-2 inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#1F1A12] px-6 text-base font-semibold text-white shadow-[0_16px_40px_rgba(31,26,18,0.22)] transition-colors hover:bg-[#2d261a] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? (
                <span className="flex items-center gap-3">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Входим…
                </span>
              ) : (
                <>
                  Войти в аккаунт
                  <ArrowRight
                    size={18}
                    className="transition-transform duration-300 group-hover:translate-x-1"
                  />
                </>
              )}
            </motion.button>

            <p className="pt-3 text-center text-sm text-sc-muted">
              Ещё нет аккаунта?{' '}
              <a
                href="/demo"
                className="font-semibold text-[#E6A820] transition hover:text-sc-navy"
              >
                Запросить демо
              </a>
            </p>
          </motion.form>
        )}
      </AnimatePresence>
    </AuthShell>
  )
}
