"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    throw new Error("Akses ditolak. Khusus administrator.");
  }
  return session;
}

function toSlug(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function toggleSellerApproval(sellerId: string, nextApproved: boolean) {
  await requireAdmin();

  const seller = await prisma.seller.update({
    where: { id: sellerId },
    data: { isApproved: nextApproved },
    select: { userId: true, storeName: true, isApproved: true },
  });

  await prisma.notification.create({
    data: {
      userId: seller.userId,
      title: seller.isApproved ? "Toko Disetujui" : "Toko Dinonaktifkan",
      body: seller.isApproved
        ? `Toko "${seller.storeName}" telah disetujui oleh admin dan kini aktif berjualan.`
        : `Toko "${seller.storeName}" sementara dinonaktifkan oleh admin.`,
      href: "/dashboard",
    },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/sellers");
  return { ok: true };
}

export async function createCategory(rawName: string) {
  await requireAdmin();

  const name = rawName.trim();
  if (name.length < 2) {
    return { ok: false, error: "Nama kategori minimal 2 karakter." };
  }

  const slug = toSlug(name);
  if (!slug) {
    return { ok: false, error: "Nama kategori tidak valid." };
  }

  const existing = await prisma.category.findUnique({ where: { slug } });
  if (existing) {
    return { ok: false, error: `Kategori dengan slug "${slug}" sudah ada.` };
  }

  await prisma.category.create({
    data: { name, slug },
  });

  revalidatePath("/admin");
  revalidatePath("/admin/categories");
  revalidatePath("/products");
  return { ok: true };
}

export async function deleteCategory(categoryId: string) {
  await requireAdmin();

  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    include: {
      _count: { select: { products: true, children: true } },
    },
  });

  if (!category) {
    return { ok: false, error: "Kategori tidak ditemukan." };
  }

  if (category._count.products > 0) {
    return {
      ok: false,
      error: `Tidak bisa dihapus karena masih dipakai oleh ${category._count.products} produk.`,
    };
  }

  if (category._count.children > 0) {
    return {
      ok: false,
      error: "Tidak bisa dihapus karena masih memiliki sub-kategori.",
    };
  }

  await prisma.category.delete({ where: { id: categoryId } });

  revalidatePath("/admin");
  revalidatePath("/admin/categories");
  revalidatePath("/products");
  return { ok: true };
}