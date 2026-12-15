import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { ArrowUpRight, Store, Tags } from "lucide-react";

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Menunggu Bayar",
  PAID: "Dibayar",
  PROCESSING: "Diproses",
  SHIPPED: "Dikirim",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export default async function AdminDashboardPage() {
  const [
    totalUsers,
    totalSellers,
    pendingSellers,
    totalProducts,
    totalCategories,
    totalOrders,
    revenueAgg,
    recentOrders,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.seller.count(),
    prisma.seller.count({ where: { isApproved: false } }),
    prisma.product.count(),
    prisma.category.count(),
    prisma.order.count(),
    prisma.order.aggregate({
      _sum: { totalPrice: true },
      where: { status: { in: ["PAID", "PROCESSING", "SHIPPED", "COMPLETED"] } },
    }),
    prisma.order.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { name: true, email: true } },
        seller: { select: { storeName: true } },
      },
    }),
  ]);

  const totalRevenue = revenueAgg._sum.totalPrice ?? 0;

  return (
    <div className="space-y-8">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div
          className="rounded-md border p-5"
          style={{ background: "var(--ink)", color: "var(--paper)", borderColor: "var(--ink)" }}
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/60">
            01 / Total Omzet
          </p>
          <p className="font-mono mt-2 text-2xl font-bold tracking-tight">
            Rp{totalRevenue.toLocaleString("id-ID")}
          </p>
          <p className="mt-1.5 text-xs text-white/55">
            Dari {totalOrders} total transaksi
          </p>
        </div>

        <div
          className="rounded-md border p-5"
          style={{ background: "var(--paper)", borderColor: "var(--line)" }}
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.14em]" style={{ color: "var(--gray)" }}>
            02 / Total Pengguna
          </p>
          <p className="font-display mt-2 text-3xl font-black">{totalUsers}</p>
          <p className="mt-1.5 text-xs" style={{ color: "var(--gray)" }}>
            Buyer, Seller & Admin
          </p>
        </div>

        <div
          className="rounded-md border p-5"
          style={{ background: "var(--paper)", borderColor: "var(--line)" }}
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.14em]" style={{ color: "var(--gray)" }}>
            03 / Total Toko (Seller)
          </p>
          <p className="font-display mt-2 text-3xl font-black">{totalSellers}</p>
          <p
            className="font-mono mt-1.5 text-xs"
            style={{ color: pendingSellers > 0 ? "var(--stamp-red)" : "var(--stamp-blue)" }}
          >
            {pendingSellers > 0
              ? `${pendingSellers} menunggu persetujuan`
              : "Semua toko sudah disetujui"}
          </p>
        </div>

        <div
          className="rounded-md border p-5"
          style={{ background: "var(--paper)", borderColor: "var(--line)" }}
        >
          <p className="font-mono text-[10px] uppercase tracking-[0.14em]" style={{ color: "var(--gray)" }}>
            04 / Produk & Kategori
          </p>
          <p className="font-display mt-2 text-3xl font-black">{totalProducts}</p>
          <p className="mt-1.5 text-xs" style={{ color: "var(--gray)" }}>
            Tersebar di {totalCategories} kategori
          </p>
        </div>
      </div>

      {/* Aksi Cepat */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          href="/admin/sellers"
          className="group flex items-center justify-between rounded-md border bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-[var(--ink)]"
          style={{ borderColor: "var(--line)" }}
        >
          <div className="flex items-center gap-3.5">
            <Store className="h-5 w-5" style={{ color: "var(--stamp-blue)" }} />
            <div>
              <p className="font-display text-[15px] font-extrabold">Persetujuan Toko Seller</p>
              <p className="text-xs" style={{ color: "var(--gray)" }}>
                Tinjau, setujui, atau nonaktifkan toko penjual
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 opacity-40 transition-opacity group-hover:opacity-100" />
        </Link>

        <Link
          href="/admin/categories"
          className="group flex items-center justify-between rounded-md border bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-[var(--ink)]"
          style={{ borderColor: "var(--line)" }}
        >
          <div className="flex items-center gap-3.5">
            <Tags className="h-5 w-5" style={{ color: "var(--stamp-blue)" }} />
            <div>
              <p className="font-display text-[15px] font-extrabold">Kelola Kategori Produk</p>
              <p className="text-xs" style={{ color: "var(--gray)" }}>
                Tambah atau hapus kategori etalase marketplace
              </p>
            </div>
          </div>
          <ArrowUpRight className="h-4 w-4 opacity-40 transition-opacity group-hover:opacity-100" />
        </Link>
      </div>

      {/* Tabel 5 Pesanan Terbaru */}
      <div>
        <p
          className="font-mono mb-3 text-[10.5px] font-semibold uppercase tracking-[0.16em]"
          style={{ color: "var(--gray)" }}
        >
          5 Pesanan Terbaru Lintas Toko
        </p>

        <div
          className="overflow-x-auto rounded-md border bg-white"
          style={{ borderColor: "var(--line)" }}
        >
          <table className="w-full text-left text-sm">
            <thead>
              <tr
                className="font-mono border-b text-[10.5px] uppercase tracking-wider"
                style={{ borderColor: "var(--line)", color: "var(--gray)" }}
              >
                <th className="px-4 py-3">Order ID</th>
                <th className="px-4 py-3">Pembeli</th>
                <th className="px-4 py-3">Toko</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3 text-right">Tanggal</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: "var(--line)" }}>
              {recentOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-xs" style={{ color: "var(--gray)" }}>
                    Belum ada transaksi masuk.
                  </td>
                </tr>
              ) : (
                recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-black/[0.02]">
                    <td className="font-mono px-4 py-3 text-xs font-semibold">
                      #{order.id.slice(-8).toUpperCase()}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{order.user.name}</p>
                      <p className="text-xs" style={{ color: "var(--gray)" }}>
                        {order.user.email}
                      </p>
                    </td>
                    <td className="px-4 py-3">{order.seller.storeName}</td>
                    <td className="px-4 py-3">
                      <span
                        className="font-mono inline-block rounded border px-2 py-0.5 text-[10.5px] font-semibold uppercase"
                        style={{ borderColor: "var(--line)" }}
                      >
                        {STATUS_LABEL[order.status] ?? order.status}
                      </span>
                    </td>
                    <td className="font-mono px-4 py-3 text-right font-semibold">
                      Rp{order.totalPrice.toLocaleString("id-ID")}
                    </td>
                    <td className="px-4 py-3 text-right text-xs" style={{ color: "var(--gray)" }}>
                      {new Date(order.createdAt).toLocaleDateString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}