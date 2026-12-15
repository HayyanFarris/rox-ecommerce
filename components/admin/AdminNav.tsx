"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Store, Tags } from "lucide-react";

const tabs = [
  { href: "/admin", label: "Ringkasan", icon: LayoutDashboard, exact: true },
  { href: "/admin/sellers", label: "Kelola Seller", icon: Store, exact: false },
  { href: "/admin/categories", label: "Kelola Kategori", icon: Tags, exact: false },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <div
      className="mb-6 flex flex-wrap items-center gap-2 border-b pb-4"
      style={{ borderColor: "var(--line)" }}
    >
      {tabs.map((tab) => {
        const active = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href);
        const Icon = tab.icon;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className="inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-[12.5px] font-medium transition-colors"
            style={
              active
                ? {
                    background: "var(--ink)",
                    color: "var(--paper)",
                    borderColor: "var(--ink)",
                  }
                : {
                    background: "#fff",
                    color: "var(--ink)",
                    borderColor: "var(--line)",
                  }
            }
          >
            <Icon className="h-4 w-4" />
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}