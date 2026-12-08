import type { DashboardNavItem } from "@/components/layout/dashboard-shell";

export const ADMIN_NAV_ITEMS: DashboardNavItem[] = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/verifications", label: "Student Verifications" },
  { href: "/admin/queues", label: "Queues" },
  { href: "/admin/users", label: "Staff & Users" },
  { href: "/account", label: "Account" },
];
