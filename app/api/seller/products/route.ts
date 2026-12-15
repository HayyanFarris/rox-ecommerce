// app/api/seller/products/route.ts

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { productSchema } from "@/lib/validations/product";
import {
  createProduct,
  getSellerProducts,
} from "@/services/product.service";

async function requireApprovedSeller() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "SELLER") {
    return {
      error: NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 }),
    };
  }

  const seller = await prisma.seller.findUnique({
    where: { userId: session.user.id },
    select: { id: true, isApproved: true },
  });

  if (!seller || !seller.isApproved) {
    return {
      error: NextResponse.json(
        {
          error:
            "Toko kamu masih menunggu persetujuan admin sebelum dapat mengakses fitur penjual.",
        },
        { status: 403 }
      ),
    };
  }

  return { seller };
}

export async function GET() {
  const { seller, error } = await requireApprovedSeller();
  if (error || !seller) return error;

  const products = await getSellerProducts(seller.id);
  return NextResponse.json(products);
}

export async function POST(request: Request) {
  const { seller, error } = await requireApprovedSeller();
  if (error || !seller) return error;

  const body = await request.json();
  const parsed = productSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const product = await createProduct(seller.id, parsed.data);
  return NextResponse.json(product, { status: 201 });
}