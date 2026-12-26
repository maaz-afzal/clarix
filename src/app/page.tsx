import type { Metadata } from "next";
import localFont from "next/font/local";
import { AiShowcase } from "@/components/landing/ai-showcase";
import { Cta } from "@/components/landing/cta";
import { Faq } from "@/components/landing/faq";
import { Features } from "@/components/landing/features";
import { Footer } from "@/components/landing/footer";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Navbar } from "@/components/landing/navbar";

const display = localFont({
  src: "./fonts/sora.woff2",
  variable: "--font-display",
  weight: "100 800",
});

export const metadata: Metadata = {
  title: "Clarix - AI Project Management",
  description:
    "Manage projects, collaborate with your team, and use AI to plan smarter. Built for modern teams.",
};

export default function LandingPage() {
  return (
    <div id="top" className={`${display.variable} min-h-screen bg-background`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: "Clarix",
            applicationCategory: "BusinessApplication",
            operatingSystem: "Web",
            description:
              "Manage projects, collaborate with your team, and use AI to plan smarter. Built for modern teams.",
          }),
        }}
      />
      <Navbar />
      <main>
        <Hero />
        <Features />
        <AiShowcase />
        <HowItWorks />
        <Faq />
        <Cta />
      </main>
      <Footer />
    </div>
  );
}
