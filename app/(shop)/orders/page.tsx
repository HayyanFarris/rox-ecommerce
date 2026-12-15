// app/(shop)/orders/page.tsx

import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { syncOrderWithMidtrans } from "@/lib/payment-status";
import { getUserOrders, getUserOrderCounts } from "@/services/order.service";
import { AccountNav } from "@/components/account/AccountNav";
import { PayOrderButton } from "@/components/order/PayOrderButton";
import { CancelOrderButton } from "@/components/order/CancelOrderButton";
import { PendingOrderAutoSync } from "@/components/order/PendingOrderAutoSync";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "all", label: "Semua", statuses: null as string[] | null },
  { key: "unpaid", label: "Belum Dibayar", statuses: ["PENDING"] },
  { key: "packing", label: "Dikemas", statuses: ["PAID", "PROCESSING"] },
  { key: "shipped", label: "Dikirim", statuses: ["SHIPPED"] },
  { key: "completed", label: "Selesai", statuses: ["COMPLETED"] },
  { key: "cancelled", label: "Dibatalkan", statuses: ["CANCELLED"] },
];

const statusLabel: Record<string, string> = {
  PENDING: "Belum Dibayar",
  PAID: "Dikemas",
  PROCESSING: "Dikemas",
  SHIPPED: "Dikirim",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  // Sinkronkan otomatis semua pesanan PENDING terbaru dengan Midtrans sebelum render
  const pendingOrders = await prisma.order.findMany({
    where: { userId: session.user.id, status: "PENDING" },
    select: { id: true },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  if (pendingOrders.length > 0) {
    await Promise.all(pendingOrders.map((o) => syncOrderWithMidtrans(o.id)));
  }

  const { tab } = await searchParams;
  const activeTab = TABS.find((t) => t.key === tab) ?? TABS[0];

  const [orders, counts] = await Promise.all([
    getUserOrders(session.user.id, activeTab.statuses ?? undefined),
    getUserOrderCounts(session.user.id),
  ]);

  const hasPending = (counts.PENDING ?? 0) > 0;

  const countFor = (statuses: string[] | null) =>
    statuses
      ? statuses.reduce((sum, s) => sum + (counts[s] ?? 0), 0)
      : Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
      <PendingOrderAutoSync hasPending={hasPending} />
      <AccountNav />

      <div className="section-title mb-5">
        <div className="flex items-baseline gap-3">
          <span>Pesanan Saya</span>
          <span className="font-mono text-[11px] font-normal" style={{ color: "var(--gray)" }}>
            {orders.length} manifest
          </span>
        </div>
      </div>

      {/* Tab status — bisa digeser horizontal di mobile */}
      <div className="scroll-rail mb-6 flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const isActive = t.key === activeTab.key;
          const n = countFor(t.statuses);
          return (
            <Link
              key={t.key}
              href={t.key === "all" ? "/orders" : `/orders?tab=${t.key}`}
              className={`tag whitespace-nowrap ${isActive ? "" : "tag-ghost"}`}
              style={{ background: isActive ? "var(--ink)" : undefined }}
            >
              {t.label}
              {n > 0 && <span className="opacity-70">({n})</span>}
            </Link>
          );
        })}
      </div>

      {orders.length === 0 ? (
        <div
          className="flex flex-col items-center gap-3 rounded-sm py-16 text-center"
          style={{ border: "1px dashed var(--line)", background: "var(--paper)" }}
        >
          <span className="stamp">Kosong</span>
          <p className="text-[13px]" style={{ color: "var(--gray)" }}>
            Belum ada pesanan di bagian ini.
          </p>
          <Link href="/products" className="btn btn-outline mt-1">
            Mulai Belanja
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {orders.map((order) => (
            <div
              key={order.id}
              className="flex flex-col justify-between p-4 sm:p-5"
              style={{ border: "1px solid var(--line)", borderRadius: "4px", background: "#fff" }}
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2 border-b pb-3" style={{ borderColor: "var(--line)" }}>
                  <p className="font-display text-[14.5px] font-extrabold">{order.seller.storeName}</p>
                  <span
                    className={`tag ${order.status === "PENDING" ? "" : "tag-ghost"}`}
                    style={{
                      paddingLeft: "12px",
                      background: order.status === "COMPLETED" ? "var(--moss)" : undefined,
                      color: order.status === "COMPLETED" ? "#fff" : undefined,
                      borderColor: order.status === "COMPLETED" ? "transparent" : undefined,
                    }}
                  >
                    {statusLabel[order.status] ?? order.status}
                  </span>
                </div>

                <div className="space-y-3">
                  {order.items.slice(0, 2).map((item) => (
                    <div key={item.id} className="flex gap-3">
                      {item.variant.product.images[0] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.variant.product.images[0].url}
                          alt={item.variant.product.name}
                          className="h-14 w-14 shrink-0 border object-cover"
                          style={{ borderRadius: "3px", borderColor: "var(--line)" }}
                        />
                      ) : (
                        <div className="h-14 w-14 shrink-0" style={{ background: "var(--muted)", borderRadius: "3px" }} />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold">{item.variant.product.name}</p>
                        <p className="font-mono text-[10.5px]" style={{ color: "var(--gray)" }}>
                          {[item.variant.size, item.variant.color].filter(Boolean).join(" / ")} · ×{item.qty}
                        </p>
                      </div>
                    </div>
                  ))}
                  {order.items.length > 2 && (
                    <p className="font-mono text-[10.5px]" style={{ color: "var(--gray)" }}>
                      +{order.items.length - 2} produk lainnya
                    </p>
                  )}
                </div>
              </div>

              <div>
                <hr className="divider-dash" style={{ margin: "14px 0" }} />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase" style={{ color: "var(--gray)" }}>
                      Total Pesanan
                    </p>
                    <p className="product-price">Rp{order.totalPrice.toLocaleString("id-ID")}</p>
                  </div>

                  <div className="flex flex-wrap items-start gap-2">
                    <Link href={`/orders/${order.id}`} className="btn btn-outline">
                      Detail
                    </Link>
                    {order.status === "PENDING" && (
                      <>
                        <CancelOrderButton orderId={order.id} />
                        <PayOrderButton orderId={order.id} />
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}