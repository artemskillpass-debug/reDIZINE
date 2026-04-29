// import { useNavigate } from 'react-router-dom'
// import { useTranslation } from 'react-i18next'
// import { useReveal } from '@/hooks/useReveal'

// // Иконка стрелки вправо
// const ArrowRight = ({ className }: { className?: string }) => (
//   <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
//     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
//   </svg>
// )

// // Иконка телефона
// const PhoneIcon = ({ className }: { className?: string }) => (
//   <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
//     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
//   </svg>
// )

// // Иконка почты
// const MailIcon = ({ className }: { className?: string }) => (
//   <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
//     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
//   </svg>
// )

// // Иконка пользователя
// const UserIcon = ({ className }: { className?: string }) => (
//   <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
//     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
//   </svg>
// )

// export function CTASection() {
//   useReveal()
//   const navigate = useNavigate()
//   const { t } = useTranslation()

//   const handleRequestAccess = () => {
//     navigate('/access-request')
//   }

//   return (
//     <section id="request-access" className="py-20 md:py-28 relative overflow-hidden bg-white dark:bg-gradient-to-br dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
//       {/* Градиентный фон с эффектом звёзд */}
//       <div className="absolute inset-0 bg-gradient-to-br from-blue-50/50 via-cyan-50/30 to-purple-50/50 dark:from-blue-900/20 dark:via-cyan-900/10 dark:to-purple-900/20" />
//       <div className="absolute inset-0 opacity-30">
//         <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/5 dark:bg-blue-500/10 rounded-full blur-3xl"></div>
//         <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-cyan-500/5 dark:bg-cyan-500/10 rounded-full blur-3xl"></div>
//       </div>
      
//       <div className="container relative mx-auto px-4 sm:px-6 lg:px-8">
//         <div className="max-w-4xl mx-auto">
//           {/* Заголовок секции */}
//           <div className="text-center mb-12">
//             <h2
//               data-animate="fade-up"
//               className="font-bold text-3xl md:text-4xl lg:text-5xl mb-4 text-neutral dark:text-white"
//             >
//               {t('landing.cta.contactTitle')}
//             </h2>
//           </div>

//           {/* Карточка контактной информации */}
//           <div
//             data-animate="fade-up"
//             className="max-w-2xl mx-auto mb-12"
//           >
//             <div className="bg-white/80 dark:bg-gray-800/60 backdrop-blur-md rounded-2xl p-8 md:p-10 border border-gray-200 dark:border-gray-700/50 shadow-2xl transition-all duration-300 ease-out transform hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(59,130,246,0.5)] hover:shadow-blue-500/50 dark:hover:shadow-[0_0_40px_rgba(59,130,246,0.6)]">
//               <h3 className="text-2xl font-bold text-neutral dark:text-white mb-8 text-left">
//                 {t('landing.cta.contactInfo')}
//               </h3>
              
//               <div className="space-y-6">
//                 {/* ФИО - синий акцент */}
//                 <div className="flex items-center gap-5">
//                   <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-500/20 dark:bg-blue-500/20 flex items-center justify-center border border-blue-500/30">
//                     <UserIcon className="w-5 h-5 text-blue-400 dark:text-blue-400" />
//                   </div>
//                   <div className="flex-1 min-w-0 text-left">
//                     <div className="text-xs uppercase tracking-wider text-gray-600 dark:text-gray-400 mb-1.5 font-medium">
//                       {t('landing.cta.contactPerson')}
//                     </div>
//                     <div className="text-xl font-bold text-neutral dark:text-white">
//                       Алиманов Аслан Жанатович
//                     </div>
//                   </div>
//                 </div>

//                 <div className="h-px bg-gradient-to-r from-transparent via-gray-300 dark:via-gray-600 to-transparent"></div>

//                 {/* Телефон - зелёный акцент */}
//                 <div className="flex items-center gap-5">
//                   <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-green-500/20 dark:bg-green-500/20 flex items-center justify-center border border-green-500/30">
//                     <PhoneIcon className="w-5 h-5 text-green-400 dark:text-green-400" />
//                   </div>
//                   <div className="flex-1 min-w-0 text-left">
//                     <div className="text-xs uppercase tracking-wider text-gray-600 dark:text-gray-400 mb-1.5 font-medium">
//                       {t('landing.cta.phone')}
//                     </div>
//                     <a 
//                       href="tel:+77773842929" 
//                       className="text-xl font-bold text-neutral dark:text-white hover:text-green-500 dark:hover:text-green-400 transition-colors inline-block"
//                     >
//                       +7 777 384 2929
//                     </a>
//                   </div>
//                 </div>

//                 <div className="h-px bg-gradient-to-r from-transparent via-gray-300 dark:via-gray-600 to-transparent"></div>

//                 {/* Email - фиолетовый акцент */}
//                 <div className="flex items-center gap-5">
//                   <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-purple-500/20 dark:bg-purple-500/20 flex items-center justify-center border border-purple-500/30">
//                     <MailIcon className="w-5 h-5 text-purple-400 dark:text-purple-400" />
//                   </div>
//                   <div className="flex-1 min-w-0 text-left">
//                     <div className="text-xs uppercase tracking-wider text-gray-600 dark:text-gray-400 mb-1.5 font-medium">
//                       {t('landing.cta.email')}
//                     </div>
//                     <a 
//                       href="https://mail.google.com/mail/u/0/?view=cm&fs=1&to=skillpass.aslan@gmail.com&su=Вопрос%20по%20платформе%20SkillPass"
//                       target="_blank"
//                       rel="noopener noreferrer"
//                       className="text-xl font-bold text-neutral dark:text-white hover:text-purple-500 dark:hover:text-purple-400 transition-colors break-all inline-block"
//                     >
//                       skillpass.aslan@gmail.com
//                     </a>
//                   </div>
//                 </div>
//               </div>
//             </div>
//           </div>

//           {/* Яркая кнопка с градиентом */}
//           <div
//             data-animate="fade-up"
//             className="flex items-center justify-center"
//           >
//             <button
//               onClick={handleRequestAccess}
//               className="group relative px-10 py-5 bg-gradient-to-r from-blue-500 via-cyan-500 to-blue-600 text-white font-semibold text-lg rounded-xl shadow-2xl hover:shadow-blue-500/50 transition-all duration-300 transform hover:scale-105 flex items-center gap-3 overflow-hidden"
//               data-testid="button-cta-request-access"
//             >
//               <span className="relative z-10 flex items-center gap-3">
//                 {t('landing.cta.button')}
//                 <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
//               </span>
//               <div className="absolute inset-0 bg-gradient-to-r from-blue-600 via-cyan-600 to-blue-700 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
//             </button>
//           </div>
//         </div>
//       </div>
//     </section>
//   )
// }

