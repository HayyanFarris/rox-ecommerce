// app/(shop)/checkout/page.tsx

"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Script from "next/script";
import { MapPin, Truck } from "lucide-react";

type CartGroup = {
  sellerId: string;
  storeName: string;
  itemsTotal: number;
  totalWeight: number;
  items: {
    id: string;
    qty: number;
    variant: {
      size: string | null;
      color: string | null;
      product: {
        name: string;
        price: number;
        weight: number;
        images: { url: string }[];
      };
    };
  }[];
};

type Address = {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  fullAddress: string;
  city: string;
  postalCode: string;
  isDefault: boolean;
};

type CourierRate = {
  courier_name: string;
  courier_service_name: string;
  duration: string;
  price: number;
  estimated?: boolean;
};

export default function CheckoutPage() {
  const router = useRouter();

  const [groups, setGroups] = useState<CartGroup[]>([]);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);

  // Nyimpan hasil cek ongkir & kurir yang dipilih, per sellerId
  const [rates, setRates] = useState<Record<string, CourierRate[]>>({});
  const [checkingRates, setCheckingRates] = useState<string | null>(null);
  const [selectedCourier, setSelectedCourier] = useState<
    Record<string, CourierRate>
  >({});

  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const payingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      const requestedItemIds = new URLSearchParams(window.location.search)
        .get("items")
        ?.split(",")
        .filter(Boolean);
      const summaryUrl = requestedItemIds
        ? `/api/checkout/summary?items=${encodeURIComponent(requestedItemIds.join(","))}`
        : "/api/checkout/summary";
      const [summaryRes, addressRes] = await Promise.all([
        fetch(summaryUrl),
        fetch("/api/addresses"),
      ]);

      if (summaryRes.ok) {
        const data: CartGroup[] = await summaryRes.json();
        setGroups(data);
        setSelectedItemIds(
          requestedItemIds ?? data.flatMap((group) => group.items.map((item) => item.id))
        );
      }
      if (addressRes.ok) {
        const data: Address[] = await addressRes.json();
        setAddresses(data);
        const defaultAddress = data.find((a) => a.isDefault) ?? data[0];
        if (defaultAddress) setSelectedAddressId(defaultAddress.id);
      }
      setLoading(false);
    }
    loadData();
  }, []);

  async function handleCheckRates(group: CartGroup) {
    if (!selectedAddressId) {
      setError("Pilih alamat pengiriman dulu");
      return;
    }
    setError(null);
    setCheckingRates(group.sellerId);

    const res = await fetch("/api/shipping/rates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        addressId: selectedAddressId,
        sellerId: group.sellerId,
        items: group.items.map((item) => ({
          name: item.variant.product.name,
          value: item.variant.product.price,
          weight: item.variant.product.weight,
          quantity: item.qty,
        })),
      }),
    });

    setCheckingRates(null);

    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Gagal cek ongkir");
      return;
    }

    const data: CourierRate[] = await res.json();
    setRates((prev) => ({ ...prev, [group.sellerId]: data }));
  }

  function handleSelectCourier(sellerId: string, rate: CourierRate) {
    setSelectedCourier((prev) => ({ ...prev, [sellerId]: rate }));
  }

  const allCourierSelected =
    groups.length > 0 && groups.every((g) => selectedCourier[g.sellerId]);

  const itemsSubtotal = groups.reduce((sum, g) => sum + g.itemsTotal, 0);
  const shippingSubtotal = Object.values(selectedCourier).reduce((sum, c) => sum + c.price, 0);
  const grandTotal = itemsSubtotal + shippingSubtotal;

  async function handlePay() {
    if (payingRef.current) return;
    if (!selectedAddressId || !allCourierSelected) return;
    payingRef.current = true;
    setPaying(true);
    setError(null);

    const stop = () => {
      payingRef.current = false;
      setPaying(false);
    };

    try {
      const shipments = groups.map((g) => ({
        sellerId: g.sellerId,
        courierName: selectedCourier[g.sellerId].courier_name,
        courierService: selectedCourier[g.sellerId].courier_service_name,
        shippingCost: selectedCourier[g.sellerId].price,
      }));

      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addressId: selectedAddressId,
          shipments,
          itemIds: selectedItemIds,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? "Checkout gagal");
        stop();
        return;
      }

      const { paymentSessions } = await res.json();

      const processNext = (index: number) => {
        if (index >= paymentSessions.length) {
          router.push("/orders");
          return;
        }

        let handled = false;
        const next = () => {
          if (handled) return;
          handled = true;
          processNext(index + 1);
        };

        window.snap.pay(paymentSessions[index].snapToken, {
          onSuccess: next,
          onPending: next,
          onError: next,
          onClose: next,
        });
      };

      processNext(0);
    } catch {
      setError("Terjadi kesalahan jaringan. Cek menu Pesanan sebelum mencoba lagi.");
      stop();
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <p className="font-mono text-xs uppercase tracking-wider" style={{ color: "var(--gray)" }}>
          Memuat checkout...
        </p>
      </div>
    );
  }

  if (groups.length === 0) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div
          className="flex flex-col items-center gap-3 rounded-sm py-16 text-center"
          style={{ border: "1px dashed var(--line)", background: "var(--paper)" }}
        >
          <span className="stamp">Kosong</span>
          <p className="text-[13.5px]" style={{ color: "var(--gray)" }}>
            Keranjang kamu kosong.
          </p>
          <Link href="/products" className="btn btn-outline mt-1">
            Mulai Belanja →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <Script
        src="https://app.sandbox.midtrans.com/snap/snap.js"
        data-client-key={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY}
        strategy="afterInteractive"
      />

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <div className="section-title mb-6">
          <span>Checkout</span>
          <Link href="/cart" className="see-all">
            ← Kembali ke Keranjang
          </Link>
        </div>

        <div className="lg:grid lg:grid-cols-[1fr_360px] lg:items-start lg:gap-8">
          <div className="space-y-6">
            {/* ---- 01 Alamat ---- */}
            <section
              className="rounded-md border p-4 sm:p-5"
              style={{ borderColor: "var(--line)", background: "var(--paper)" }}
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: "var(--line)" }}>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4" style={{ color: "var(--stamp-red)" }} />
                  <h2 className="font-display text-[15px] font-extrabold">01. Alamat Pengiriman</h2>
                </div>
                <Link
                  href="/profile"
                  className="font-mono text-[10.5px] uppercase tracking-wider hover:underline"
                  style={{ color: "var(--stamp-blue)" }}
                >
                  Kelola Alamat →
                </Link>
              </div>

              {addresses.length === 0 ? (
                <p className="text-sm" style={{ color: "var(--gray)" }}>
                  Kamu belum punya alamat.{" "}
                  <Link href="/profile" className="font-semibold underline" style={{ color: "var(--stamp-blue)" }}>
                    Tambah alamat dulu
                  </Link>
                </p>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {addresses.map((address) => {
                    const active = selectedAddressId === address.id;
                    return (
                      <label
                        key={address.id}
                        className="flex cursor-pointer items-start gap-2.5 rounded-[4px] border p-3 text-sm transition-colors"
                        style={{
                          background: "#fff",
                          borderColor: active ? "var(--ink)" : "var(--line)",
                          boxShadow: active ? "0 0 0 1px var(--ink)" : "none",
                        }}
                      >
                        <input
                          type="radio"
                          checked={active}
                          onChange={() => {
                            setSelectedAddressId(address.id);
                            setRates({});
                            setSelectedCourier({});
                          }}
                          className="mt-1"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <strong className="text-[13px]">{address.label}</strong>
                            {address.isDefault && (
                              <span
                                className="font-mono rounded-[2px] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white"
                                style={{ background: "var(--ink)" }}
                              >
                                Utama
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[12.5px] font-medium">
                            {address.recipient} · {address.phone}
                          </p>
                          <p className="mt-0.5 text-[12px] leading-snug" style={{ color: "var(--gray)" }}>
                            {address.fullAddress}, {address.city} {address.postalCode}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </section>

            {/* ---- 02 Per toko: item + ongkir ---- */}
            <div className="space-y-4">
              {groups.map((group, idx) => (
                <section
                  key={group.sellerId}
                  className="rounded-md border p-4 sm:p-5"
                  style={{ borderColor: "var(--line)", background: "#fff" }}
                >
                  <div
                    className="mb-3.5 flex items-center justify-between border-b pb-3"
                    style={{ borderColor: "var(--line)" }}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold" style={{ color: "var(--stamp-blue)" }}>
                        02.{idx + 1}
                      </span>
                      <h3 className="font-display text-[15px] font-extrabold">{group.storeName}</h3>
                    </div>
                    <span className="font-mono text-[10.5px]" style={{ color: "var(--gray)" }}>
                      Berat: {group.totalWeight}g
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {group.items.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-3 text-[13px]">
                        <span className="min-w-0 truncate">
                          {item.variant.product.name}
                          {item.variant.size && ` (${item.variant.size})`}
                          <span className="font-mono ml-1.5 text-[11px]" style={{ color: "var(--gray)" }}>
                            ×{item.qty}
                          </span>
                        </span>
                        <span className="font-mono shrink-0 font-semibold">
                          Rp{(item.variant.product.price * item.qty).toLocaleString("id-ID")}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div
                    className="mt-3 flex justify-between border-t border-dashed pt-3 text-[13px] font-semibold"
                    style={{ borderColor: "var(--line)" }}
                  >
                    <span>Subtotal Toko</span>
                    <span className="font-mono">Rp{group.itemsTotal.toLocaleString("id-ID")}</span>
                  </div>

                  {/* Ongkir */}
                  <div className="mt-4">
                    {!rates[group.sellerId] ? (
                      <button
                        type="button"
                        onClick={() => handleCheckRates(group)}
                        disabled={checkingRates === group.sellerId}
                        className="btn btn-outline flex items-center gap-2 py-2.5 px-4 text-[11.5px]"
                      >
                        <Truck className="h-3.5 w-3.5" />
                        {checkingRates === group.sellerId
                          ? "Mengecek ongkir..."
                          : "Cek Ongkir Kurir"}
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <p className="font-mono text-[10px] uppercase tracking-wider" style={{ color: "var(--gray)" }}>
                          Pilih Layanan Pengiriman
                        </p>
                        {rates[group.sellerId].some((r) => r.estimated) && (
                          <p
                            className="mb-1 text-[11.5px]"
                            style={{ color: "var(--gray)" }}
                          >
                            Ongkir berupa estimasi (layanan tarif kurir sedang tidak
                            tersedia). Biaya final bisa sedikit berbeda.
                          </p>
                        )}
                        <div className="grid gap-2 sm:grid-cols-2">
                          {rates[group.sellerId].map((rate, i) => {
                            const active = selectedCourier[group.sellerId] === rate;
                            return (
                              <label
                                key={`${rate.courier_name}-${rate.courier_service_name}-${rate.price}-${i}`}
                                className="flex cursor-pointer items-center justify-between gap-2 rounded-[4px] border px-3 py-2.5 text-[13px] transition-colors"
                                style={{
                                  background: active ? "var(--paper)" : "#fff",
                                  borderColor: active ? "var(--ink)" : "var(--line)",
                                }}
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  <input
                                    type="radio"
                                    name={`courier-${group.sellerId}`}
                                    checked={active}
                                    onChange={() => handleSelectCourier(group.sellerId, rate)}
                                  />
                                  <span className="truncate">
                                    <strong>{rate.courier_name.toUpperCase()}</strong>{" "}
                                    {rate.courier_service_name}{" "}
                                    <span className="font-mono text-[11px]" style={{ color: "var(--gray)" }}>
                                      ({rate.duration})
                                    </span>
                                  </span>
                                </span>
                                <span className="font-mono shrink-0 font-semibold">
                                  Rp{rate.price.toLocaleString("id-ID")}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              ))}
            </div>
          </div>

          {/* Ringkasan Pembayaran Manifest (sticky di desktop, card di bawah pada mobile/tablet) */}
          <aside
            className="mt-6 rounded-md border p-5 lg:sticky lg:top-24 lg:mt-0"
            style={{ background: "var(--paper)", borderColor: "var(--line)" }}
          >
            <p
              className="font-mono border-b pb-3 text-[10.5px] font-semibold uppercase tracking-[0.16em]"
              style={{ borderColor: "var(--line)", color: "var(--ink)" }}
            >
              Ringkasan Pembayaran
            </p>

            <div className="mt-4 space-y-2.5 text-[13px]">
              <div className="flex justify-between">
                <span style={{ color: "var(--gray)" }}>Subtotal Produk ({groups.length} toko)</span>
                <span className="font-mono font-semibold">Rp{itemsSubtotal.toLocaleString("id-ID")}</span>
              </div>
              <div className="flex justify-between">
                <span style={{ color: "var(--gray)" }}>Total Ongkos Kirim</span>
                <span className="font-mono font-semibold">Rp{shippingSubtotal.toLocaleString("id-ID")}</span>
              </div>
            </div>

            <div className="mt-4 space-y-1.5 rounded-sm border border-dashed p-3 text-[11.5px]" style={{ borderColor: "var(--line)" }}>
              {groups.map((g) => {
                const courier = selectedCourier[g.sellerId];
                return (
                  <div key={g.sellerId} className="flex items-center justify-between gap-2">
                    <span className="truncate" style={{ color: "var(--gray)" }}>{g.storeName}</span>
                    <span
                      className="font-mono shrink-0 text-[10.5px]"
                      style={{ color: courier ? "var(--moss)" : "var(--stamp-red)" }}
                    >
                      {courier
                        ? `${courier.courier_name.toUpperCase()} · Rp${courier.price.toLocaleString("id-ID")}`
                        : "Belum pilih kurir"}
                    </span>
                  </div>
                );
              })}
            </div>

            <hr className="divider-dash my-4" />

            <div className="flex items-baseline justify-between">
              <span className="font-mono text-[10.5px] uppercase tracking-wider" style={{ color: "var(--gray)" }}>
                Total Bayar
              </span>
              <strong className="font-mono text-xl font-bold">
                Rp{grandTotal.toLocaleString("id-ID")}
              </strong>
            </div>

            {error && (
              <p className="mt-3 text-[12.5px]" style={{ color: "var(--stamp-red)" }}>
                {error}
              </p>
            )}

            <button
              onClick={handlePay}
              disabled={!allCourierSelected || paying}
              className="btn btn-primary mt-5 w-full"
            >
              {paying ? "Memproses..." : "Bayar Sekarang →"}
            </button>
            {!allCourierSelected && (
              <p className="font-mono mt-2 text-center text-[10px]" style={{ color: "var(--gray)" }}>
                Pilih kurir untuk semua toko terlebih dahulu
              </p>
            )}
          </aside>
        </div>
      </div>
    </>
  );
}