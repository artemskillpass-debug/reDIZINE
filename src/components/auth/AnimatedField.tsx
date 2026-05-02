import { type InputHTMLAttributes, type ReactNode, useId, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'

type AnimatedFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  icon?: ReactNode
  /** Подсказка под полем (например, формат ввода). */
  hint?: string
  /** Задержка появления при стэггере. */
  index?: number
  /** Контент справа от input (например, кнопка показа пароля). */
  trailing?: ReactNode
}

export default function AnimatedField({
  label,
  icon,
  hint,
  index = 0,
  trailing,
  value,
  onChange,
  onFocus,
  onBlur,
  ...rest
}: AnimatedFieldProps) {
  const reactId = useId()
  const id = rest.id ?? reactId
  const reduce = useReducedMotion()
  const [focused, setFocused] = useState(false)
  const [internal, setInternal] = useState('')
  const isControlled = value !== undefined
  const current = isControlled ? String(value ?? '') : internal
  const filled = current.length > 0
  const floating = focused || filled

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.45,
        delay: 0.05 + index * 0.07,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="relative"
    >
      <div
        className={`relative flex items-center rounded-2xl border bg-white/95 px-4 transition-all duration-300 ${
          focused
            ? 'border-[#F7B72C] shadow-[0_0_0_4px_rgba(247,183,44,0.18)]'
            : 'border-[rgba(31,26,18,0.12)] hover:border-[rgba(230,168,32,0.5)]'
        }`}
      >
        {icon ? (
          <span
            className={`mr-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors duration-300 ${
              floating
                ? 'bg-sc-brand text-[#1F1A12]'
                : 'bg-[#FFF4D6] text-[#E6A820] ring-1 ring-[rgba(230,168,32,0.35)]'
            }`}
          >
            {icon}
          </span>
        ) : null}

        <div className="relative flex-1 pt-5 pb-2">
          <label
            htmlFor={id}
            className={`pointer-events-none absolute left-0 origin-top-left transition-all duration-200 ${
              floating
                ? 'top-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E6A820]'
                : 'top-1/2 -translate-y-1/2 text-[15px] font-medium text-sc-muted'
            }`}
          >
            {label}
          </label>

          <input
            {...rest}
            id={id}
            value={isControlled ? value : internal}
            onChange={(e) => {
              if (!isControlled) setInternal(e.target.value)
              onChange?.(e)
            }}
            onFocus={(e) => {
              setFocused(true)
              onFocus?.(e)
            }}
            onBlur={(e) => {
              setFocused(false)
              onBlur?.(e)
            }}
            className="block w-full bg-transparent text-[16px] font-medium text-sc-navy outline-none placeholder:text-transparent"
          />
        </div>

        {trailing ? <div className="ml-2 flex shrink-0 items-center">{trailing}</div> : null}
      </div>

      {hint ? (
        <p className="mt-1.5 pl-1 text-xs leading-5 text-sc-muted">{hint}</p>
      ) : null}
    </motion.div>
  )
}
