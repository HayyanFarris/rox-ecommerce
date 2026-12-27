// app/(seller)/layout.tsx

import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Clock, RefreshCw, Store } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export const dynamic = "force-dynamic";

export default async function SellerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "SELLER") {
    redirect("/login");
  }

  const seller = await prisma.seller.findUnique({
    where: { userId: session.user.id },
    select: {
      id: true,
      storeName: true,
      storeCity: true,
      storePostalCode: true,
      isApproved: true,
      createdAt: true,
    },
  });

  if (!seller) {
    redirect("/");
  }

  if (seller.isApproved !== true) {
    return (
      <div className="flex min-h-screen flex-col">
        <Navbar />
        <main className="flex-1 pb-20 md:pb-0">
          <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
            <div
              className="rounded-md border p-6 sm:p-8"
              style={{ background: "var(--paper)", borderColor: "var(--line)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="font-mono inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider"
                  style={{ background: "#ffebee", color: "var(--stamp-red)" }}
                >
                  <Clock className="h-3.5 w-3.5" />
                  Menunggu Persetujuan Admin
                </span>
                <span className="font-mono text-[11px]" style={{ color: "var(--gray)" }}>
                  Diajukan{" "}
                  {new Date(seller.createdAt).toLocaleDateString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>

              <h1 className="font-display mt-4 text-2xl font-black tracking-tight">
                Pendaftaran Toko Sedang Ditinjau
              </h1>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--gray)" }}>
                Akun penjual kamu sudah terdaftar, namun akses Toko Saya untuk menambah produk
                dan mengelola pesanan masih dikunci hingga administrator menyetujui toko ini.
              </p>

              <div
                className="mt-6 rounded-md border bg-white p-4"
                style={{ borderColor: "var(--line)" }}
              >
                <div className="flex items-start gap-3">
                  <Store
                    className="mt-0.5 h-5 w-5 shrink-0"
                    style={{ color: "var(--stamp-blue)" }}
                  />
                  <div className="min-w-0 flex-1 text-sm">
                    <p
                      className="font-mono text-[10px] uppercase tracking-wider"
                      style={{ color: "var(--gray)" }}
                    >
                      Data Toko Diajukan
                    </p>
                    <p className="font-display mt-0.5 text-base font-extrabold">
                      {seller.storeName}
                    </p>
                    <p className="mt-1 text-xs" style={{ color: "var(--gray)" }}>
                      Pemilik: {session.user.name} ({session.user.email})
                    </p>
                    {(seller.storeCity || seller.storePostalCode) && (
                      <p className="mt-0.5 text-xs" style={{ color: "var(--gray)" }}>
                        Lokasi: {seller.storeCity ?? "-"} {seller.storePostalCode ?? ""}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="/dashboard"
                  className="btn btn-primary inline-flex items-center gap-2 text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Cek Status Persetujuan
                </a>
                <Link
                  href="/"
                  className="btn btn-outline inline-flex items-center gap-2 text-xs"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Kembali ke Beranda
                </Link>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 pb-20 md:pb-0">{children}</main>
      <Footer />
    </div>
  );
}