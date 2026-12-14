"use client";

// The landing page, kept short: the paste box in the hero, the live widget, one proof section,
// a few questions. The product itself lives on /check.

import { MotionConfig } from "motion/react";
import { CheckProvider } from "../check/CheckProvider";
import { FadePage } from "../check/Transitions";
import { Nav } from "./Nav";
import { Hero } from "./Hero";
import { Beyond } from "./Beyond";
import { Proof } from "./Story";
import { Faq, Footer } from "./Closing";
import { Sheet } from "./Sheet";

export function Landing() {
  return (
    // Reduced motion: movement is switched off, fades stay (Motion's "user" setting).
    <MotionConfig reducedMotion="user">
      <CheckProvider>
        <FadePage>
          <Nav />
          <main>
            <Hero />
            {/* dark hero, then one light sheet (proof + questions), then the dark footer */}
            <Sheet under="#0A1126">
              <Proof />
              <Beyond />
              <Faq />
            </Sheet>
          </main>
          <Footer />
        </FadePage>
      </CheckProvider>
    </MotionConfig>
  );
}
