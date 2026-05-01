import Reveal from './components/Reveal.tsx'
import Header from './components/landing/Header.tsx'
import Hero from './components/landing/Hero.tsx'
import PartnersLogoMarquee from './components/landing/PartnersLogoMarquee.tsx'
import TrustBar from './components/landing/TrustBar.tsx'
// import TransformationSection from './components/landing/TransformationSection.tsx'
import Industries from './components/landing/Industries.tsx'
import Testimonials from './components/landing/Testimonials.tsx'
import PlatformFeatures from './components/landing/PlatformFeatures.tsx'
import MidJoinCta from './components/landing/MidJoinCta.tsx'
// import SolutionsSection from './components/landing/SolutionsSection.tsx'
import Footer from './components/landing/Footer.tsx'

export default function Index() {
  return (
    <div className="min-h-screen bg-sc-soft text-left text-sc-navy">
      <Reveal duration={480} y={10}>
        <Header />
      </Reveal>
      <main>
        <Reveal>
          <Hero />
        </Reveal>
        <Reveal delay={40}>
          <PartnersLogoMarquee />
        </Reveal>
        <Reveal delay={20}>
          <TrustBar />
        </Reveal>
        <Reveal>
          <PlatformFeatures />
        </Reveal>
        {/* <Reveal delay={28}>
          <TransformationSection />
        </Reveal> */}
        <Reveal>
          <div className="relative bg-sc-soft pt-0">
            <Industries />
          </div>
        </Reveal>
        <Reveal>
          <Testimonials />
        </Reveal>
        <Reveal>
          <MidJoinCta />
        </Reveal>
      </main>
      <Reveal duration={500} y={12}>
        <Footer />
      </Reveal>
    </div>
  )
}
