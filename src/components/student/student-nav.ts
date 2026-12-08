import type { DashboardNavItem } from "@/components/layout/dashboard-shell";

export function getStudentNavItems(isApproved: boolean): DashboardNavItem[] {
  if (!isApproved) {
    return [
      { href: "/student", label: "Verification Status" },
      { href: "/student/profile", label: "Profile & Verification" },
      { href: "/account", label: "Account" },
    ];
  }

  return [
    { href: "/student", label: "Queues & Tickets" },
    { href: "/student/notifications", label: "Notifications" },
    { href: "/student/history", label: "Ticket History" },
    { href: "/student/profile", label: "Profile & Verification" },
    { href: "/account", label: "Account" },
  ];
}
