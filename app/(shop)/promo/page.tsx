// app/(shop)/promo/page.tsx

import Link from "next/link";
import { ArrowRight, Flame, Percent, Store } from "lucide-react";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type SortKey = "discount" | "price_asc" | "newest";

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "discount", label: "Diskon Terbesar" },
  { key: "price_asc", label: "Harga Termurah" },
  { key: "newest", label: "Terbaru" },
];

export default async function PromoPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; sort?: string }>;
}) {
  const { category, sort } = await searchParams;
  const activeSort: SortKey =
    sort === "price_asc" || sort === "newest" ? sort : "discount";

  const basePromoWhere = {
    isActive: true,
    discountPercent: { gt: 0 },
    seller: { isApproved: true },
  };

  const orderBy =
    activeSort === "price_asc"
      ? [{ price: "asc" as const }, { discountPercent: "desc" as const }]
      : activeSort === "newest"
        ? [{ createdAt: "desc" as const }]
        : [{ discountPercent: "desc" as const }, { createdAt: "desc" as const }];

  const [products, categories, promoSummary] = await Promise.all([
    prisma.product.findMany({
      where: {
        ...basePromoWhere,
        ...(category ? { category: { slug: category } } : {}),
      },
      include: {
        category: { select: { name: true, slug: true } },
        seller: { select: { storeName: true } },
        images: {
          orderBy: { isPrimary: "desc" },
          take: 1,
          select: { url: true },
        },
        variants: {
          select: { stock: true },
        },
      },
      orderBy,
    }),
    prisma.category.findMany({
      where: {
        products: {
          some: basePromoWhere,
        },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        _count: {
          select: {
            products: {
              where: basePromoWhere,
            },
          },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.product.aggregate({
      where: basePromoWhere,
      _count: { _all: true },
      _max: { discountPercent: true },
    }),
  ]);

  const totalPromoCount = promoSummary._count._all;
  const maxDiscount = promoSummary._max.discountPercent ?? 0;

  function buildPromoHref(nextCategory?: string, nextSort?: SortKey) {
    const params = new URLSearchParams();
    if (nextCategory) params.set("category", nextCategory);
    if (nextSort && nextSort !== "discount") params.set("sort", nextSort);
    const qs = params.toString();
    return qs ? `/promo?${qs}` : "/promo";
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
      {/* Banner Header Khusus Promo */}
      <section
        className="mb-7 rounded-md border p-6 sm:p-8"
        style={{
          background: "var(--ink)",
          color: "var(--paper)",
          borderColor: "var(--ink)",
        }}
      >
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <span
              className="font-mono inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em]"
              style={{ background: "var(--stamp-red)", color: "#fff" }}
            >
              <Flame className="h-3.5 w-3.5" />
              Penawaran Spesial ROX
            </span>
            <h1 className="font-display mt-3 text-3xl font-black tracking-tight sm:text-4xl">
              Etalase Promo &amp; Diskon
            </h1>
            <p className="mt-2 max-w-xl text-sm text-white/70">
              Kurasi produk pilihan dengan potongan harga langsung dari toko resmi dan
              mitra terverifikasi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              className="rounded border px-4 py-2.5"
              style={{ borderColor: "rgba(255,255,255,0.16)", background: "rgba(255,255,255,0.05)" }}
            >
              <p className="font-mono text-[10px] uppercase tracking-wider text-white/60">
                Diskon Hingga
              </p>
              <p className="font-mono mt-0.5 flex items-center gap-1 text-xl font-bold">
                {maxDiscount}
                <Percent className="h-4 w-4" style={{ color: "var(--stamp-red)" }} />
              </p>
            </div>

            <div
              className="rounded border px-4 py-2.5"
              style={{ borderColor: "rgba(255,255,255,0.16)", background: "rgba(255,255,255,0.05)" }}
            >
              <p className="font-mono text-[10px] uppercase tracking-wider text-white/60">
                Item Promo
              </p>
              <p className="font-mono mt-0.5 text-xl font-bold">{totalPromoCount}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Baris Kategori Promo + Urutkan */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="scroll-rail flex gap-2 overflow-x-auto pb-1">
          <Link
            href={buildPromoHref(undefined, activeSort)}
            className={`tag whitespace-nowrap ${!category ? "" : "tag-ghost"}`}
            style={{ background: !category ? "var(--ink)" : undefined }}
          >
            Semua Promo
            <span className="opacity-70">({totalPromoCount})</span>
          </Link>

          {categories.map((cat) => {
            const isActive = category === cat.slug;
            return (
              <Link
                key={cat.id}
                href={buildPromoHref(cat.slug, activeSort)}
                className={`tag whitespace-nowrap ${isActive ? "" : "tag-ghost"}`}
                style={{ background: isActive ? "var(--ink)" : undefined }}
              >
                {cat.name}
                <span className="opacity-70">({cat._count.products})</span>
              </Link>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {SORT_OPTIONS.map((opt) => {
            const active = activeSort === opt.key;
            return (
              <Link
                key={opt.key}
                href={buildPromoHref(category, opt.key)}
                className="font-mono rounded-[3px] border px-2.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-wider transition-colors"
                style={{
                  borderColor: active ? "var(--ink)" : "var(--line)",
                  background: active ? "var(--paper)" : "#fff",
                  color: active ? "var(--ink)" : "var(--gray)",
                }}
              >
                {opt.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Daftar Produk Promo */}
      {products.length === 0 ? (
        <div
          className="flex flex-col items-center gap-3 rounded-sm py-16 text-center"
          style={{ border: "1px dashed var(--line)", background: "var(--paper)" }}
        >
          <span className="stamp">Belum Ada Promo</span>
          <p className="text-[13.5px]" style={{ color: "var(--gray)" }}>
            Belum ada produk promo untuk kategori ini saat ini.
          </p>
          <Link href="/products" className="btn btn-outline mt-1 inline-flex items-center gap-2">
            Jelajahi Semua Katalog
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {products.map((product) => {
            const discountedPrice = Math.round(
              (product.price * (100 - product.discountPercent)) / 100
            );
            const totalStock = product.variants.reduce((sum, v) => sum + v.stock, 0);
            const primaryImage = product.images[0]?.url;

            return (
              <Link
                key={product.id}
                href={`/products/${product.slug}`}
                className="group flex flex-col overflow-hidden rounded-[4px] border bg-white transition-all hover:-translate-y-0.5 hover:border-[var(--ink)]"
                style={{ borderColor: "var(--line)" }}
              >
                <div
                  className="relative aspect-[4/5] w-full overflow-hidden border-b"
                  style={{ background: "var(--muted)", borderColor: "var(--line)" }}
                >
                  {primaryImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={primaryImage}
                      alt={product.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-mono text-xs uppercase text-black/40">
                      Tanpa Foto
                    </div>
                  )}

                  <span
                    className="font-mono absolute top-2.5 left-2.5 rounded-[2px] px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-white"
                    style={{ background: "var(--stamp-red)" }}
                  >
                    -{product.discountPercent}%
                  </span>

                  {totalStock === 0 && (
                    <span
                      className="font-mono absolute right-2.5 bottom-2.5 rounded-[2px] px-2 py-0.5 text-[10px] font-bold uppercase text-white"
                      style={{ background: "var(--ink)" }}
                    >
                      Habis
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div>
                    <p
                      className="font-mono truncate text-[10px] uppercase tracking-wider"
                      style={{ color: "var(--gray)" }}
                    >
                      {product.brand ?? product.category.name}
                    </p>
                    <h2 className="mt-1 line-clamp-2 text-[13.5px] font-semibold leading-snug group-hover:underline">
                      {product.name}
                    </h2>
                  </div>

                  <div className="mt-3 border-t border-dashed pt-2.5" style={{ borderColor: "var(--line)" }}>
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      <span className="font-mono text-[14.5px] font-bold" style={{ color: "var(--stamp-red)" }}>
                        Rp{discountedPrice.toLocaleString("id-ID")}
                      </span>
                      <span
                        className="font-mono text-[11px] line-through"
                        style={{ color: "var(--gray)" }}
                      >
                        Rp{product.price.toLocaleString("id-ID")}
                      </span>
                    </div>

                    <p
                      className="mt-1.5 flex items-center gap-1 truncate text-[11px]"
                      style={{ color: "var(--gray)" }}
                    >
                      <Store className="h-3 w-3 shrink-0" />
                      <span className="truncate">{product.seller.storeName}</span>
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}