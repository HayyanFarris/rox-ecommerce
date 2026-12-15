// app/(seller)/dashboard/page.tsx

import Link from "next/link";
import { redirect } from "next/navigation";
import { Package, ShoppingBag, Store } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function SellerDashboardPage() {
  const session = await auth();
  if (!session?.user || session.user.role !== "SELLER" || !session.user.sellerId) {
    redirect("/login");
  }

  const [seller, totalProducts, activeProducts] = await Promise.all([
    prisma.seller.findUnique({
      where: { id: session.user.sellerId },
      select: {
        storeName: true,
        description: true,
        storeAddress: true,
        storeCity: true,
        storePostalCode: true,
      },
    }),
    prisma.product.count({
      where: { sellerId: session.user.sellerId },
    }),
    prisma.product.count({
      where: { sellerId: session.user.sellerId, isActive: true },
    }),
  ]);

  if (!seller) {
    redirect("/");
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div
        className="rounded-md border p-6 sm:p-8"
        style={{ background: "var(--paper)", borderColor: "var(--line)" }}
      >
        <div className="flex items-start gap-3">
          <Store className="mt-1 h-6 w-6 shrink-0" style={{ color: "var(--stamp-blue)" }} />
          <div>
            <p
              className="font-mono text-[10.5px] uppercase tracking-wider"
              style={{ color: "var(--gray)" }}
            >
              Dashboard Penjual
            </p>
            <h1 className="font-display mt-1 text-2xl font-black tracking-tight sm:text-3xl">
              {seller.storeName}
            </h1>
            {seller.description && (
              <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--gray)" }}>
                {seller.description}
              </p>
            )}
            {(seller.storeAddress || seller.storeCity) && (
              <p className="mt-2 font-mono text-xs" style={{ color: "var(--gray)" }}>
                {[seller.storeAddress, seller.storeCity, seller.storePostalCode]
                  .filter(Boolean)
                  .join(", ")}
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div
            className="rounded-md border bg-white p-4"
            style={{ borderColor: "var(--line)" }}
          >
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider" style={{ color: "var(--gray)" }}>
              <Package className="h-4 w-4" />
              Total Produk
            </div>
            <p className="font-display mt-2 text-3xl font-black">{totalProducts}</p>
            <p className="mt-1 text-xs" style={{ color: "var(--gray)" }}>
              {activeProducts} produk aktif di katalog
            </p>
          </div>

          <div
            className="rounded-md border bg-white p-4"
            style={{ borderColor: "var(--line)" }}
          >
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider" style={{ color: "var(--gray)" }}>
              <ShoppingBag className="h-4 w-4" />
              Aksi Cepat
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/dashboard/products" className="btn btn-primary text-xs">
                Kelola Produk
              </Link>
              <Link href="/dashboard/orders" className="btn btn-outline text-xs">
                Lihat Pesanan
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}