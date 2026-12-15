// app/(shop)/orders/[id]/page.tsx

import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import { syncOrderWithMidtrans } from "@/lib/payment-status";
import { getOrderById } from "@/services/order.service";
import { canUserReviewProduct, hasUserReviewedProduct } from "@/services/review.service";
import { ReviewForm } from "@/components/review/ReviewForm";
import { AccountNav } from "@/components/account/AccountNav";
import { PayOrderButton } from "@/components/order/PayOrderButton";
import { CancelOrderButton } from "@/components/order/CancelOrderButton";
import { PendingOrderAutoSync } from "@/components/order/PendingOrderAutoSync";

export const dynamic = "force-dynamic";

const statusLabel: Record<string, string> = {
  PENDING: "Menunggu Pembayaran",
  PAID: "Dikemas",
  PROCESSING: "Dikemas",
  SHIPPED: "Dikirim",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { id } = await params;
  let order = await getOrderById(id, session.user.id);
  if (!order) notFound();

  // Jika masih PENDING, cek langsung ke Midtrans dan ambil ulang data terbaru
  if (order.status === "PENDING") {
    const synced = await syncOrderWithMidtrans(order.id);
    if (synced !== "PENDING") {
      const updated = await getOrderById(id, session.user.id);
      if (updated) order = updated;
    }
  }

  const reviewStatus = new Map<string, "can_review" | "reviewed" | "cannot_review">();

  if (order.status === "COMPLETED") {
    for (const item of order.items) {
      const productId = item.variant.product.id;
      if (reviewStatus.has(productId)) continue;

      const alreadyReviewed = await hasUserReviewedProduct(session.user.id, productId);
      if (alreadyReviewed) {
        reviewStatus.set(productId, "reviewed");
      } else {
        const canReview = await canUserReviewProduct(session.user.id, productId);
        reviewStatus.set(productId, canReview ? "can_review" : "cannot_review");
      }
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
      <PendingOrderAutoSync hasPending={order.status === "PENDING"} />
      <AccountNav />

      <div className="section-title mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <span>Detail Pesanan</span>
          <span className="tag tag-ghost" style={{ paddingLeft: "12px" }}>
            {statusLabel[order.status] ?? order.status}
          </span>
        </div>
        <Link href="/orders" className="see-all">
          ← Semua Pesanan
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-[1.15fr_0.85fr] md:items-start">
        <div className="space-y-4">
          <section
            className="rounded-md border p-5"
            style={{ borderColor: "var(--line)", background: "#fff" }}
          >
            <p className="font-mono mb-3 text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--gray)" }}>
              Manifest Produk ({order.items.length} item)
            </p>
            <div className="divide-y divide-dashed" style={{ borderColor: "var(--line)" }}>
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 text-sm">
                  <span className="min-w-0 flex-1 font-medium">
                    {item.variant.product.name}
                    <span className="font-mono ml-2 text-[11px]" style={{ color: "var(--gray)" }}>
                      ×{item.qty}
                    </span>
                  </span>
                  <span className="font-mono shrink-0 font-semibold">
                    Rp{(item.priceAtOrder * item.qty).toLocaleString("id-ID")}
                  </span>
                </div>
              ))}
            </div>

            <hr className="divider-dash my-4" />

            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span style={{ color: "var(--gray)" }}>Subtotal</span>
                <span className="font-mono">Rp{order.itemsTotal.toLocaleString("id-ID")}</span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: "var(--gray)" }}>Ongkir</span>
                <span className="font-mono">Rp{order.shippingCost.toLocaleString("id-ID")}</span>
              </div>
              <div className="flex justify-between border-t pt-2 text-base font-bold" style={{ borderColor: "var(--line)" }}>
                <span>Total</span>
                <span className="font-mono">Rp{order.totalPrice.toLocaleString("id-ID")}</span>
              </div>
            </div>
          </section>

          {/* ---- Review, hanya untuk pesanan yang sudah selesai ---- */}
          {order.status === "COMPLETED" && (
            <div className="space-y-3">
              {order.items.map((item) => {
                const productId = item.variant.product.id;
                const status = reviewStatus.get(productId);

                if (status === "reviewed") {
                  return (
                    <p
                      key={item.id}
                      className="rounded-sm border px-4 py-3 text-sm"
                      style={{ borderColor: "var(--line)", background: "var(--paper)", color: "var(--moss)" }}
                    >
                      ✓ Kamu sudah mengulas {item.variant.product.name}
                    </p>
                  );
                }

                if (status === "can_review") {
                  return (
                    <div
                      key={item.id}
                      className="rounded-md border p-4"
                      style={{ borderColor: "var(--line)", background: "var(--paper)" }}
                    >
                      <p className="mb-2 text-sm font-semibold">{item.variant.product.name}</p>
                      <ReviewForm productId={productId} />
                    </div>
                  );
                }

                return null;
              })}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <section
            className="rounded-md border p-5"
            style={{ borderColor: "var(--line)", background: "var(--paper)" }}
          >
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--gray)" }}>
              Toko Pengirim
            </p>
            <p className="font-display mt-1 text-base font-extrabold">{order.seller.storeName}</p>
          </section>

          <section
            className="rounded-md border p-5"
            style={{ borderColor: "var(--line)", background: "var(--paper)" }}
          >
            <p className="font-mono mb-2 text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--gray)" }}>
              Alamat &amp; Pengiriman
            </p>
            <p className="text-sm font-medium">{order.address.recipient}</p>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--gray)" }}>
              {order.address.fullAddress}, {order.address.city} {order.address.postalCode}
            </p>
            {order.courierName && (
              <p className="font-mono mt-3 border-t border-dashed pt-2.5 text-[11.5px]" style={{ borderColor: "var(--line)", color: "var(--stamp-blue)" }}>
                Kurir: {order.courierName.toUpperCase()} - {order.courierService}
              </p>
            )}
          </section>

          {order.status === "PENDING" && (
            <section
              className="rounded-md border border-dashed p-5"
              style={{ borderColor: "var(--line)", background: "var(--paper)" }}
            >
              <p className="mb-3 text-[13px]" style={{ color: "var(--gray)" }}>
                Pesanan ini belum dibayar. Selesaikan pembayaran atau batalkan pesanan.
              </p>
              <div className="flex flex-wrap items-start gap-2.5">
                <CancelOrderButton orderId={order.id} />
                <PayOrderButton orderId={order.id} />
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}