// app/(admin)/admin/layout.tsx

import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { auth } from "@/auth";
import { Navbar } from "@/components/layout/Navbar";
import { AdminNav } from "@/components/admin/AdminNav";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN") {
    redirect("/");
  }

  return (
    <>
      <Navbar />
      <div className="mx-auto max-w-6xl px-4 py-6 pb-24 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <div className="section-title mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span>Admin Panel</span>
            <span className="stamp">Administrator</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono hidden text-xs sm:inline" style={{ color: "var(--gray)" }}>
              {session.user.email}
            </span>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-md border bg-white px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--ink)]"
              style={{ borderColor: "var(--line)", color: "var(--ink)" }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Beranda
            </Link>
          </div>
        </div>

        <AdminNav />
        {children}
      </div>
    </>
  );
}