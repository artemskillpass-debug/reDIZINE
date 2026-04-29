import './pitch.css'
import { PitchNavigation } from './components/PitchNavigation'
import { ScrollToTop } from './components/ScrollToTop'
import { Section01Cover } from './sections/Section01Cover'
import { Section02WhatIs } from './sections/Section02WhatIs'
import { Section03Laws } from './sections/Section03Laws'
import { Section04Problem } from './sections/Section04Problem'
import { Section05Quote } from './sections/Section05Quote'
import { Section06Solution } from './sections/Section06Solution'
// import { Section07Traction } from './sections/Section07Traction'
import { Section09Audience } from './sections/Section09Audience'
import { Section10Business } from './sections/Section10Business'
import { LaunchGeographySection } from './sections/LaunchGeographySection'
import { Section11About } from './sections/Section11About'
import { Section12Partners } from './sections/Section12Partners'
// import { Section13Team } from './sections/Section13Team'
import { Section14Contacts } from './sections/Section14Contacts'

export default function PitchDeckPage() {
  return (
    <div className="pitch-root min-h-screen bg-white text-slate-900 dark:bg-gray-50 dark:text-slate-100">
      <PitchNavigation />
      <main className="lg:ml-12">
        <Section01Cover />
        <Section02WhatIs />
        <Section03Laws />
        <Section04Problem />
        <Section05Quote />
        <Section06Solution />
        {/* <Section07Traction /> */}
        <Section09Audience />
        <Section10Business />
        <LaunchGeographySection />
        <Section11About />
        <Section12Partners />
        {/* <Section13Team /> */}
        <Section14Contacts />
      </main>
      <ScrollToTop />
    </div>
  )
}
