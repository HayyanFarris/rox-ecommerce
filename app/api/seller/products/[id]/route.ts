// app/api/seller/products/[id]/route.ts

import { NextResponse } from "next/server";
import { requireApprovedSeller } from "@/lib/seller-auth";
import { productSchema } from "@/lib/validations/product";
import {
  updateProduct,
  deleteProduct,
  getSellerProductById,
  ProductVariantOrderError,
} from "@/services/product.service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireApprovedSeller();
  if (!authResult.ok) return authResult.response;

  const { id } = await params;
  const product = await getSellerProductById(id, authResult.seller.id);

  if (!product) {
    return NextResponse.json({ error: "Produk tidak ditemukan" }, { status: 404 });
  }

  return NextResponse.json(product);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireApprovedSeller();
  if (!authResult.ok) return authResult.response;

  const { id } = await params;

  const body = await request.json();
  const parsed = productSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const product = await updateProduct(id, authResult.seller.id, parsed.data);
    return NextResponse.json(product);
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message },
      { status: error instanceof ProductVariantOrderError ? 409 : 403 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireApprovedSeller();
  if (!authResult.ok) return authResult.response;

  const { id } = await params;

  try {
    const result = await deleteProduct(id, authResult.seller.id);
    return NextResponse.json({
      message: result.archived
        ? "Produk dihapus dari katalog; riwayat pesanan tetap disimpan."
        : "Produk dihapus",
    });
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 403 }
    );
  }
}