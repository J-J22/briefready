"use client";

// The one page: the story of the product with the real checker running inside it.

import { useState } from "react";
import { MotionConfig } from "motion/react";
import { CheckProvider } from "../check/CheckProvider";
import { FullBrief } from "../widget/FullBrief";
import { Nav } from "./Nav";
import { Hero } from "./Hero";
import { How, Marquee, Problem, Proof } from "./Story";
import { BeforeAfter, Features } from "./Features";
import { Cta, Faq, Footer, Privacy } from "./Closing";
import { Sheet } from "./Sheet";

export function Landing() {
  const [full, setFull] = useState(false);
  const open = () => setFull(true);
  return (
    // Reduced motion: movement is switched off, fades stay (Motion's "user" setting).
    <MotionConfig reducedMotion="user">
      <CheckProvider>
        <Nav />
        <main>
          <Hero onExpand={open} />
          <Marquee />
          <Sheet under="#0A1126">
            <Problem />
            <How />
          </Sheet>
          <Proof />
          <Sheet under="#070B1A">
            <Features />
            <BeforeAfter />
          </Sheet>
          <Privacy />
          <Sheet under="#070B1A">
            <Faq />
            <Cta onOpen={open} />
          </Sheet>
        </main>
        <Footer />
        <FullBrief open={full} onOpenChange={setFull} />
      </CheckProvider>
    </MotionConfig>
  );
}
