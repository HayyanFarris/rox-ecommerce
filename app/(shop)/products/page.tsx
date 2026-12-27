// app/(shop)/products/page.tsx

import { getPublicProducts, searchPublicStores } from "@/services/product.service";
import { prisma } from "@/lib/prisma";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductFilters } from "@/components/product/ProductFilters";
import Link from "next/link";
import { ArrowUpRight, MapPin, Store, X } from "lucide-react";

type SearchParams = {
  search?: string;
  category?: string;
  sort?: "newest" | "price_asc" | "price_desc" | "discount";
  promo?: string;
  page?: string;
};

const SORT_OPTIONS: { value: NonNullable<SearchParams["sort"]>; label: string }[] = [
  { value: "newest", label: "Terbaru" },
  { value: "price_desc", label: "Harga Tinggi ke Rendah" },
  { value: "price_asc", label: "Harga Rendah ke Tinggi" },
  { value: "discount", label: "Diskon Terbesar" },
];

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const isPromoMode = params.promo === "1";
  const currentSort = isPromoMode ? "discount" : params.sort ?? "newest";
  const requestedPage = params.page ? Number(params.page) : 1;

  const [{ products, total, totalPages, currentPage }, stores, categories] = await Promise.all([
    getPublicProducts({
      search: params.search,
      categorySlug: params.category,
      sort: currentSort,
      onlyDiscount: isPromoMode,
      page: requestedPage,
    }),
    requestedPage === 1 ? searchPublicStores(params.search) : Promise.resolve([]),
    prisma.category.findMany({
      orderBy: { name: "asc" },
    }),
  ]);

  const activeCategory = categories.find((c) => c.slug === params.category);

  function buildFilterHref(overrides: Partial<SearchParams>) {
    const next: Record<string, string> = {};
    const merged: SearchParams = {
      search: params.search,
      category: params.category,
      sort: params.sort,
      promo: params.promo,
      ...overrides,
    };

    if (merged.search) next.search = merged.search;
    if (merged.category) next.category = merged.category;
    if (merged.sort && merged.sort !== "newest") next.sort = merged.sort;
    if (merged.promo) next.promo = merged.promo;

    return { pathname: "/products", query: next };
  }

  const hasAnyFilter = Boolean(
    params.search || params.category || (params.sort && params.sort !== "newest") || isPromoMode
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
      <div className="section-title mb-6">
        <div className="flex items-baseline gap-3">
          <span>{isPromoMode ? "Sedang Diskon" : "Katalog Produk"}</span>
          <span className="font-mono text-[11px] font-normal" style={{ color: "var(--gray)" }}>
            {total} item
            {stores.length > 0 && ` • ${stores.length} toko`}
          </span>
        </div>
        {isPromoMode && (
          <Link href="/products" className="see-all">
            Lihat Semua Produk →
          </Link>
        )}
      </div>

      <div className="lg:flex lg:items-start lg:gap-8">
        {/* ---- Sidebar Filter Desktop (lg+) ---- */}
        <aside
          className="hidden w-64 shrink-0 rounded-sm border p-5 lg:sticky lg:top-24 lg:block"
          style={{ background: "var(--paper)", borderColor: "var(--line)" }}
          aria-label="Filter katalog"
        >
          <div className="mb-4 flex items-center justify-between border-b pb-3" style={{ borderColor: "var(--line)" }}>
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em]" style={{ color: "var(--ink)" }}>
              Index Filter
            </span>
            {hasAnyFilter && (
              <Link
                href="/products"
                className="font-mono text-[10px] uppercase tracking-wider hover:underline"
                style={{ color: "var(--stamp-red)" }}
              >
                Reset
              </Link>
            )}
          </div>

          {/* Mode Promo */}
          <div className="mb-5">
            <Link
              href={isPromoMode ? "/products" : "/products?promo=1"}
              className={`flex items-center justify-between rounded-[3px] border px-3 py-2 text-[12.5px] font-semibold transition-colors ${
                isPromoMode ? "text-white" : "hover:bg-black/[0.03]"
              }`}
              style={{
                background: isPromoMode ? "var(--stamp-red)" : "#fff",
                borderColor: isPromoMode ? "var(--stamp-red)" : "var(--line)",
              }}
            >
              <span>Sedang Diskon</span>
              <span className="font-mono text-[10px] uppercase">{isPromoMode ? "Aktif" : "Promo"}</span>
            </Link>
          </div>

          <hr className="divider-dash my-4" />

          {/* Kategori */}
          <div className="mb-5">
            <p
              className="font-mono mb-2.5 text-[10px] font-semibold uppercase tracking-[0.14em]"
              style={{ color: "var(--gray)" }}
            >
              Kategori
            </p>
            <div className="space-y-1">
              <Link
                href={buildFilterHref({ category: undefined, promo: undefined })}
                className="flex items-center justify-between rounded-[3px] px-2.5 py-1.5 text-[13px] transition-colors hover:bg-black/[0.04]"
                style={{
                  background: !params.category && !isPromoMode ? "var(--muted)" : "transparent",
                  fontWeight: !params.category && !isPromoMode ? 600 : 400,
                }}
              >
                <span>Semua Kategori</span>
                {!params.category && !isPromoMode && (
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--stamp-red)" }} />
                )}
              </Link>
              {categories.map((cat) => {
                const active = params.category === cat.slug;
                return (
                  <Link
                    key={cat.id}
                    href={buildFilterHref({ category: cat.slug, promo: undefined })}
                    className="flex items-center justify-between rounded-[3px] px-2.5 py-1.5 text-[13px] transition-colors hover:bg-black/[0.04]"
                    style={{
                      background: active ? "var(--muted)" : "transparent",
                      fontWeight: active ? 600 : 400,
                    }}
                  >
                    <span className="truncate">{cat.name}</span>
                    {active && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: "var(--stamp-red)" }} />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>

          <hr className="divider-dash my-4" />

          {/* Urutkan */}
          <div>
            <p
              className="font-mono mb-2.5 text-[10px] font-semibold uppercase tracking-[0.14em]"
              style={{ color: "var(--gray)" }}
            >
              Urutkan
            </p>
            <div className="space-y-1">
              {SORT_OPTIONS.map((opt) => {
                const active = currentSort === opt.value;
                return (
                  <Link
                    key={opt.value}
                    href={buildFilterHref({ sort: opt.value, promo: undefined })}
                    className="flex items-center justify-between rounded-[3px] px-2.5 py-1.5 text-[13px] transition-colors hover:bg-black/[0.04]"
                    style={{
                      background: active ? "var(--muted)" : "transparent",
                      fontWeight: active ? 600 : 400,
                    }}
                  >
                    <span>{opt.label}</span>
                    {active && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: "var(--ink)" }} />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        </aside>

        {/* ---- Main Catalog Area ---- */}
        <div className="min-w-0 flex-1">
          <ProductFilters
            key={`${params.search ?? ""}-${params.category ?? ""}-${params.sort ?? ""}-${params.promo ?? ""}`}
            categories={categories}
          />

          {/* Active filter chips */}
          {hasAnyFilter && (
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: "var(--gray)" }}>
                Filter aktif:
              </span>
              {isPromoMode && (
                <Link href={buildFilterHref({ promo: undefined })} className="tag">
                  Promo Diskon
                  <X className="h-3 w-3" />
                </Link>
              )}
              {activeCategory && (
                <Link
                  href={buildFilterHref({ category: undefined })}
                  className="tag tag-blue"
                >
                  {activeCategory.name}
                  <X className="h-3 w-3" />
                </Link>
              )}
              {params.search && (
                <Link
                  href={buildFilterHref({ search: undefined })}
                  className="tag tag-ghost"
                >
                  &ldquo;{params.search}&rdquo;
                  <X className="h-3 w-3" />
                </Link>
              )}
              {params.sort && params.sort !== "newest" && (
                <Link
                  href={buildFilterHref({ sort: undefined })}
                  className="tag tag-ghost"
                >
                  {SORT_OPTIONS.find((s) => s.value === params.sort)?.label ?? params.sort}
                  <X className="h-3 w-3" />
                </Link>
              )}
            </div>
          )}

          {/* Hasil Pencarian Toko (muncul saat kata kunci cocok dengan nama/kota toko) */}
          {stores.length > 0 && (
            <section className="mb-7">
              <div className="mb-3 flex items-center justify-between">
                <span
                  className="font-mono inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em]"
                  style={{ color: "var(--gray)" }}
                >
                  <Store className="h-3.5 w-3.5" style={{ color: "var(--stamp-blue)" }} />
                  Toko yang Cocok ({stores.length})
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {stores.map((store) => (
                  <Link
                    key={store.id}
                    href={`/store/${store.id}`}
                    className="group flex items-center gap-3.5 rounded-sm border bg-white p-3.5 transition-colors hover:bg-black/[0.015]"
                    style={{ borderColor: "var(--line)" }}
                  >
                    {store.storeLogo ? (
                      <img
                        src={store.storeLogo}
                        alt={store.storeName}
                        className="h-12 w-12 shrink-0 rounded-full border object-cover"
                        style={{ borderColor: "var(--line)" }}
                      />
                    ) : (
                      <div
                        className="font-display flex h-12 w-12 shrink-0 items-center justify-center rounded-full border text-sm font-extrabold"
                        style={{
                          background: "var(--paper)",
                          borderColor: "var(--line)",
                          color: "var(--stamp-blue)",
                        }}
                      >
                        {store.storeName.slice(0, 2).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <p className="font-display truncate text-[15px] font-extrabold group-hover:underline">
                        {store.storeName}
                      </p>
                      {store.description && (
                        <p className="mt-0.5 truncate text-[12px]" style={{ color: "var(--gray)" }}>
                          {store.description}
                        </p>
                      )}
                      <div
                        className="font-mono mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px]"
                        style={{ color: "var(--gray)" }}
                      >
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {store.storeCity || "Indonesia"}
                        </span>
                        <span>•</span>
                        <span>{store._count.products} produk</span>
                      </div>
                    </div>

                    <span
                      className="font-mono inline-flex shrink-0 items-center gap-1 rounded-[3px] border px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider transition-colors"
                      style={{
                        borderColor: "var(--line)",
                        background: "var(--paper)",
                        color: "var(--stamp-blue)",
                      }}
                    >
                      Profil
                      <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {products.length === 0 ? (
            <div
              className="flex flex-col items-center gap-3 rounded-sm py-16 text-center"
              style={{ border: "1px dashed var(--line)", background: "var(--paper)" }}
            >
              <span className="stamp">Kosong</span>
              <p className="text-[13.5px]" style={{ color: "var(--gray)" }}>
                {stores.length > 0
                  ? "Toko ditemukan di atas, namun belum ada produk yang cocok dengan filter saat ini."
                  : "Tidak ada produk yang cocok dengan filter saat ini."}
              </p>
              {hasAnyFilter && (
                <Link href="/products" className="btn btn-outline mt-1">
                  Reset Filter
                </Link>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  slug={product.slug}
                  name={product.name}
                  price={product.price}
                  discountPercent={product.discountPercent}
                  createdAt={product.createdAt}
                  imageUrl={product.images[0]?.url}
                  storeName={product.seller.storeName}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
              {currentPage > 1 && (
                <Link
                  href={{
                    pathname: "/products",
                    query: { ...params, page: currentPage - 1 },
                  }}
                  className="tag tag-ghost"
                >
                  ← Sebelumnya
                </Link>
              )}

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <Link
                  key={p}
                  href={{
                    pathname: "/products",
                    query: { ...params, page: p },
                  }}
                  className={`tag ${p === currentPage ? "" : "tag-ghost"}`}
                  style={{
                    background: p === currentPage ? "var(--ink)" : undefined,
                    color: p === currentPage ? "#fff" : undefined,
                  }}
                >
                  {p}
                </Link>
              ))}

              {currentPage < totalPages && (
                <Link
                  href={{
                    pathname: "/products",
                    query: { ...params, page: currentPage + 1 },
                  }}
                  className="tag tag-ghost"
                >
                  Berikutnya →
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}