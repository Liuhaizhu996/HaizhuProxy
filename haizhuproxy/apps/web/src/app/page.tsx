import { SiteNavbar } from "@/components/site/navbar";
import { SiteFooter } from "@/components/site/footer";
import { Hero } from "@/components/site/sections/hero";
import { Features } from "@/components/site/sections/features";
import { HowItWorks } from "@/components/site/sections/how-it-works";
import { Coverage } from "@/components/site/sections/coverage";
import { Pricing } from "@/components/site/sections/pricing";
import { CodeShowcase } from "@/components/site/sections/code-showcase";
import { UseCases } from "@/components/site/sections/use-cases";
import { Testimonials } from "@/components/site/sections/testimonials";
import { Faq } from "@/components/site/sections/faq";
import { CtaBanner } from "@/components/site/sections/cta";

export default function HomePage() {
  return (
    <>
      <SiteNavbar />
      <main>
        <Hero />
        <Features />
        <HowItWorks />
        <Coverage />
        <Pricing />
        <CodeShowcase />
        <UseCases />
        <Testimonials />
        <Faq />
        <CtaBanner />
      </main>
      <SiteFooter />
    </>
  );
}
