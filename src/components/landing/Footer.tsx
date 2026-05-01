import { FOOTER_COLS, FOOTER_LEGAL } from '../../data/landingContent'

function SocialLinks() {
  const iconClass =
    'flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(230,168,32,0.45)] text-[#FFD36A] transition hover:border-[#FFD36A] hover:bg-white/10 hover:text-[#FFD36A]'
  return (
    <div className="flex justify-center gap-3 md:justify-start">
      <a href="https://www.youtube.com/@SafetyCultureHQ" className={iconClass} aria-label="YouTube">
        <span className="text-xs font-bold">YT</span>
      </a>
      <a href="https://twitter.com/SafetyCultureHQ" className={iconClass} aria-label="Twitter">
        <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      </a>
      <a href="https://linkedin.com/company/safetyculturehq" className={iconClass} aria-label="LinkedIn">
        <span className="text-xs font-bold">in</span>
      </a>
      <a href="https://facebook.com/SafetyCultureTeam" className={iconClass} aria-label="Facebook">
        <span className="text-xs font-bold">f</span>
      </a>
      <a href="https://instagram.com/safetyculturehq" className={iconClass} aria-label="Instagram">
        <span className="text-xs font-bold">◎</span>
      </a>
    </div>
  )
}

export default function Footer() {
  const entries = Object.entries(FOOTER_COLS) as [keyof typeof FOOTER_COLS, readonly string[]][]
  return (
    <footer className="bg-[#1F1A12] text-white">
      <div className="mx-auto max-w-[77rem] px-5 pt-14 pb-10 md:px-8 xl:px-0">
        <nav aria-label="Footer navigation">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {entries.map(([title, links]) => (
              <div key={title}>
                <p className="font-['Poppins',sans-serif] text-sm font-semibold text-[#FFD36A]">
                  {title}
                </p>
                <ul className="mt-4 space-y-2.5">
                  {links.map((link) => (
                    <li key={link}>
                      <a
                        href="#"
                        className="text-sm text-white/75 transition hover:text-[#FFD36A]"
                      >
                        {link}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </nav>
      </div>
      <div className="border-t border-[rgba(230,168,32,0.25)]">
        <div className="mx-auto flex max-w-[77rem] flex-col-reverse items-center justify-between gap-8 px-5 py-8 md:flex-row md:gap-6 md:px-8 xl:px-0">
          <SocialLinks />
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-2 text-xs text-white/60 md:justify-end">
            {FOOTER_LEGAL.map((item, i) => (
              <span key={item.label} className="contents">
                {i > 0 && <span className="opacity-40">|</span>}
                <a href={item.href} className="transition hover:text-[#FFD36A]">
                  {item.label}
                </a>
              </span>
            ))}
            <span className="opacity-40">|</span>
            <span>© SkillPass {new Date().getFullYear()}. Все права защищены.</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
