import { BellRing, ClipboardCheck, Database, UserCheck, type LucideIcon } from "lucide-react";
import type { UserRole } from "@/types";

export interface CampusFaqItem {
  question: string;
  answer: string;
}

export interface WorkflowStageItem {
  step: string;
  badge: string;
  pillClass: string;
  title: string;
  description: string;
}

export interface AdminControlHighlight {
  icon: LucideIcon;
  cardTone: string;
  tag: string;
  title: string;
  description: string;
}

/**
 * Public FAQ entries rendered on the landing page and embedded in FAQPage JSON-LD.
 */
export const CAMPUS_FAQS: readonly CampusFaqItem[] = [
  {
    question: "Who can join digital campus office queues on QueueCast?",
    answer:
      "Only registered students whose college Student ID and profile have been reviewed and approved by a campus administrator can join active office queues.",
  },
  {
    question: "When does QueueCast notify waiting students of their turn?",
    answer:
      "QueueCast sends a single deduplicated Two-Ahead Turn Alert straight from committed queue state when exactly two waiting students remain ahead of your ticket.",
  },
  {
    question: "What happens if a called student misses their counter turn?",
    answer:
      "Assigned office staff mark the ticket as Skipped / No-Show. To maintain strict FIFO fairness, rejoining issues a brand-new ticket placed at the end of the active queue.",
  },
];

/**
 * Structured schema.org graph for landing-page AEO and search discoverability.
 */
export const LANDING_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "QueueCast",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web",
      description:
        "Smart Campus Queue Management System replacing physical office lines with verified digital queues, two-ahead alerts, and atomic counter control.",
      featureList: [
        "Administrator Student ID Verification Gate",
        "One-Active-Ticket Server Enforcement Per Queue",
        "Two-Students-Ahead Real-Time Turn Notifications",
        "Role-Scoped Office Staff Counter Controls",
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: CAMPUS_FAQS.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
    },
  ],
};

/**
 * Four-stage workflow cards displayed in the #how-it-works section.
 */
export const WORKFLOW_STAGES: readonly WorkflowStageItem[] = [
  {
    step: "01",
    badge: "Verify",
    pillClass: "bg-lavender",
    title: "Register & Approve",
    description: "Students submit ID details; Admins approve queue access.",
  },
  {
    step: "02",
    badge: "Join",
    pillClass: "bg-[#CCFBF1]",
    title: "Claim Digital Ticket",
    description: "Approved students take 1 active ticket per open office queue.",
  },
  {
    step: "03",
    badge: "Alert",
    pillClass: "bg-[#FEF3C7]",
    title: "Two-Ahead Notify",
    description: "Automatic alert fires once when two students remain ahead.",
  },
  {
    step: "04",
    badge: "Serve",
    pillClass: "bg-surface",
    title: "Call, Complete, Rejoin",
    description: "Staff call in FIFO order; skipped turns rejoin at queue end.",
  },
];

export const WAITING_PAIN_POINTS: readonly string[] = [
  "Crowded corridors outside campus offices",
  "No visibility into serving speed or turn count",
  "Lost turns when stepping away for class",
];

export const QUEUECAST_SOLUTIONS: readonly string[] = [
  "Verified digital tickets with 1 active turn per queue",
  "Live counter tracking and private two-ahead alerts",
  "Atomic staff controls with fair end-of-line rejoin",
];

/**
 * Feature cards highlighted in the #features section.
 */
export const ADMIN_CONTROL_HIGHLIGHTS: readonly AdminControlHighlight[] = [
  {
    icon: UserCheck,
    cardTone: "bg-lavender",
    tag: "Gatekeeping",
    title: "Student ID Approval",
    description: "Pending accounts stay blocked server-side until verified by Admin.",
  },
  {
    icon: BellRing,
    cardTone: "bg-[#FEF3C7]",
    tag: "Realtime",
    title: "Two-Ahead Turn Alerts",
    description: "Students receive a single alert cleanly from committed queue state.",
  },
  {
    icon: ClipboardCheck,
    cardTone: "bg-surface",
    tag: "Counters",
    title: "Scoped Teacher Desks",
    description: "Staff call next, complete, or skip only on their assigned queues.",
  },
  {
    icon: Database,
    cardTone: "bg-[#CCFBF1]",
    tag: "Security",
    title: "Postgres RLS Integrity",
    description: "Unique ticket order, atomic transitions, and role-isolated records.",
  },
];

/**
 * Maps an authenticated user's role to the matching landing hero CTA label.
 */
export function getHeroPortalLabel(role: UserRole): string {
  switch (role) {
    case "admin":
      return "Open Admin Console";
    case "staff":
      return "Open Staff Desk";
    case "student":
      return "Open Student Portal";
  }
}
