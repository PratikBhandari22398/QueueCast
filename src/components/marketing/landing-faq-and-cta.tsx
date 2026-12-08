import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CAMPUS_FAQS } from "@/components/marketing/landing-data";
import { Badge } from "@/components/ui/badge";
import { getButtonClassName } from "@/components/ui/button";

/**
 * Displays campus queue fairness and notification FAQs on the public homepage (#faq).
 */
export function LandingFaqSection(): React.ReactElement {
  return (
    <section id="faq" className="py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-2.5">
          <Badge variant="outline">FREQUENT QUESTIONS</Badge>
          <h2 className="text-2xl font-black tracking-tight text-foreground sm:text-3xl">
            How QueueCast keeps campus lines fair and transparent
          </h2>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {CAMPUS_FAQS.map((faq) => (
            <article
              key={faq.question}
              className="rounded-2xl border-2 border-foreground bg-surface p-5 shadow-box-sm"
            >
              <h3 className="text-base font-extrabold text-foreground">{faq.question}</h3>
              <p className="mt-2 text-sm font-medium leading-relaxed text-muted-foreground">
                {faq.answer}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Final call-to-action card directing visitors to student registration or login.
 */
export function LandingCtaSection(): React.ReactElement {
  return (
    <section className="py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border-2 border-foreground bg-surface p-8 shadow-box-lg sm:p-12 lg:flex-row lg:items-center">
          <div className="max-w-xl space-y-3">
            <Badge variant="lavender">READY FOR CAMPUS</Badge>
            <h2 className="text-3xl font-black tracking-tight text-foreground sm:text-4xl">
              Bring calm, verified queue flow to your campus offices.
            </h2>
            <p className="text-sm font-medium leading-relaxed text-muted-foreground sm:text-base">
              Register your student account for administrator approval, or sign in to open your
              student, staff, or admin workspace.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link href="/register" className={getButtonClassName("primary", "lg", "sm:w-auto")}>
              <span>Get Started</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href="/login" className={getButtonClassName("accent", "lg", "sm:w-auto")}>
              Login
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
