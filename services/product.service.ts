// services/product.service.ts
//
// Kenapa logika ini tidak langsung ditulis di dalam API route?
// Supaya bisa dipakai ulang di tempat lain (misalnya nanti di Server Action,
// atau di script admin) tanpa harus copy-paste. API route jadi tipis:
// tugasnya cuma "terima request → panggil service → kirim response".

import { prisma } from "@/lib/prisma";
import type { ProductInput } from "@/lib/validations/product";

export class ProductVariantOrderError extends Error {
  constructor() {
    super("Varian yang pernah dipesan tidak dapat dihapus atau diubah.");
    this.name = "ProductVariantOrderError";
  }
}

// Ubah "Kemeja Flanel Pria" jadi "kemeja-flanel-pria-a1b2c3"
// Suffix acak mencegah tabrakan slug kalau ada 2 produk dengan nama sama persis.
function generateSlug(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-");
  const suffix = Math.random().toString(36).slice(2, 8);
  return `${base}-${suffix}`;
}

export async function createProduct(sellerId: string, input: ProductInput) {
  return prisma.product.create({
    data: {
      sellerId,
      categoryId: input.categoryId,
      name: input.name,
      slug: generateSlug(input.name),
      brand: input.brand || null,
      description: input.description,
      price: input.price,
      discountPercent: input.discountPercent ?? 0,
      images: {
        create: input.images.map((url, index) => ({
          url,
          isPrimary: index === 0, // gambar pertama otomatis jadi gambar utama
        })),
      },
      variants: {
        create: input.variants,
      },
    },
    include: { images: true, variants: true },
  });
}

export async function updateProduct(
  productId: string,
  sellerId: string,
  input: ProductInput
) {
  return prisma.$transaction(async (tx) => {
    // Keep variant IDs stable because order items refer to them.
    const existing = await tx.product.findFirst({
      where: { id: productId, sellerId },
      include: { variants: true },
    });

    if (!existing) {
      throw new Error("Produk tidak ditemukan atau bukan milik kamu");
    }

    const existingVariantIds = existing.variants.map((variant) => variant.id);
    const orderedVariantIds = new Set(
      existingVariantIds.length
        ? (
            await tx.orderItem.findMany({
              where: { productVariantId: { in: existingVariantIds } },
              select: { productVariantId: true },
            })
          ).map((item) => item.productVariantId)
        : []
    );

    const retainedVariantIds = new Set<string>();

    for (const variant of input.variants) {
      const matchingVariant = existing.variants.find(
        (current) =>
          !retainedVariantIds.has(current.id) &&
          (current.size || null) === (variant.size || null) &&
          (current.color || null) === (variant.color || null)
      );

      if (matchingVariant) {
        retainedVariantIds.add(matchingVariant.id);
        await tx.productVariant.update({
          where: { id: matchingVariant.id },
          data: { stock: variant.stock },
        });
      } else {
        await tx.productVariant.create({
          data: {
            productId,
            size: variant.size || null,
            color: variant.color || null,
            stock: variant.stock,
          },
        });
      }
    }

    const removedVariantIds = existingVariantIds.filter(
      (id) => !retainedVariantIds.has(id)
    );
    if (removedVariantIds.some((id) => orderedVariantIds.has(id))) {
      throw new ProductVariantOrderError();
    }
    if (removedVariantIds.length) {
      await tx.productVariant.deleteMany({
        where: { id: { in: removedVariantIds } },
      });
    }

    await tx.productImage.deleteMany({ where: { productId } });

    return tx.product.update({
      where: { id: productId },
      data: {
        categoryId: input.categoryId,
        name: input.name,
        brand: input.brand || null,
        description: input.description,
        price: input.price,
        discountPercent: input.discountPercent ?? 0,
        images: {
          create: input.images.map((url, index) => ({
            url,
            isPrimary: index === 0,
          })),
        },
      },
      include: { images: true, variants: true },
    });
  });
}

export async function deleteProduct(productId: string, sellerId: string) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.product.findFirst({
      where: { id: productId, sellerId },
      include: { variants: { select: { id: true } } },
    });

    if (!existing) {
      throw new Error("Produk tidak ditemukan atau bukan milik kamu");
    }

    const hasOrderHistory = existing.variants.length
      ? await tx.orderItem.count({
          where: {
            productVariantId: {
              in: existing.variants.map((variant) => variant.id),
            },
          },
        })
      : 0;

    if (hasOrderHistory) {
      await tx.product.update({
        where: { id: productId },
        data: { isActive: false },
      });
      return { archived: true };
    }

    await tx.product.delete({ where: { id: productId } });
    return { archived: false };
  });
}

export async function getSellerProductById(productId: string, sellerId: string) {
  return prisma.product.findFirst({
    where: { id: productId, sellerId },
    include: { images: true, variants: true },
  });
}

export async function getSellerProducts(sellerId: string) {
  return prisma.product.findMany({
    where: { sellerId, isActive: true },
    include: {
      images: { where: { isPrimary: true }, take: 1 },
      variants: true,
      category: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

// ==================== SISI BUYER (katalog publik) ====================

type CatalogFilters = {
  search?: string;
  categorySlug?: string;
  sort?: "newest" | "price_asc" | "price_desc" | "discount";
  onlyDiscount?: boolean; // dipakai halaman "/products?promo=1"
  page?: number;
};

const PAGE_SIZE = 12;

export async function getPublicProducts(filters: CatalogFilters) {
  const { search, categorySlug, sort = "newest", onlyDiscount, page = 1 } = filters;
  const trimmedSearch = search?.trim();

  // Bangun kondisi WHERE secara dinamis — cuma tambahkan filter yang
  // benar-benar diisi user, biar query tetap fleksibel.
  // Catatan: MySQL/TiDB tidak mendukung `mode: "insensitive"` dan
  // pencarian `contains` sudah otomatis case-insensitive.
  const where = {
    isActive: true,
    ...(trimmedSearch && {
      name: { contains: trimmedSearch },
    }),
    ...(categorySlug && {
      category: { slug: categorySlug },
    }),
    ...(onlyDiscount && { discountPercent: { gt: 0 } }),
  };

  const orderBy =
    sort === "price_asc"
      ? { price: "asc" as const }
      : sort === "price_desc"
      ? { price: "desc" as const }
      : sort === "discount"
      ? { discountPercent: "desc" as const }
      : { createdAt: "desc" as const };

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        images: { where: { isPrimary: true }, take: 1 },
        seller: { select: { storeName: true } },
      },
    }),
    prisma.product.count({ where }),
  ]);

  return {
    products,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    currentPage: page,
  };
}

// Dipakai khusus untuk section "Promo" di homepage — 10 produk dengan
// diskon terbesar, tanpa perlu pagination.
export async function getPromoProducts(limit = 10) {
  return prisma.product.findMany({
    where: { isActive: true, discountPercent: { gt: 0 } },
    orderBy: { discountPercent: "desc" },
    take: limit,
    include: {
      images: { where: { isPrimary: true }, take: 1 },
      seller: { select: { storeName: true } },
    },
  });
}

export async function getProductBySlug(slug: string) {
  return prisma.product.findUnique({
    where: { slug, isActive: true },
    include: {
      images: true,
      variants: true,
      category: true,
      seller: { select: { storeName: true, storeLogo: true } },
      reviews: {
        include: { user: { select: { name: true, avatar: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });
}

// "Rekomendasi" versi sederhana: produk lain di kategori yang sama.
// Nanti di Tahap 8 kita perkaya dengan riwayat lihat/beli user.
export async function getRelatedProducts(
  categoryId: string,
  excludeProductId: string
) {
  return prisma.product.findMany({
    where: {
      categoryId,
      isActive: true,
      id: { not: excludeProductId },
    },
    include: {
      images: { where: { isPrimary: true }, take: 1 },
    },
    take: 4,
  });
}

// Produk lain dari toko yang sama — dipakai di section "Produk lain dari
// toko ini" pada halaman detail produk, dan di halaman profil toko.
export async function getStoreProducts(
  sellerId: string,
  excludeProductId?: string
) {
  return prisma.product.findMany({
    where: {
      sellerId,
      isActive: true,
      ...(excludeProductId && { id: { not: excludeProductId } }),
    },
    include: {
      images: { where: { isPrimary: true }, take: 1 },
    },
    orderBy: { createdAt: "desc" },
    take: 8,
  });
}

export async function getSellerProfile(sellerId: string) {
  return prisma.seller.findUnique({
    where: { id: sellerId },
    select: {
      id: true,
      storeName: true,
      storeLogo: true,
      description: true,
      storeAddress: true,
      storeCity: true,
      storePostalCode: true,
      createdAt: true,
      _count: { select: { products: true } },
    },
  });
}

export async function updateSellerProfile(
  sellerId: string,
  data: {
    storeName: string;
    description?: string;
    storeAddress: string;
    storeCity: string;
    storePostalCode: string;
  }
) {
  return prisma.seller.update({
    where: { id: sellerId },
    data,
  });
}