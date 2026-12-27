// app/api/seller/products/route.ts

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { productSchema } from "@/lib/validations/product";
import {
  createProduct,
  getSellerProducts,
} from "@/services/product.service";

async function requireApprovedSeller(): Promise<
  | { ok: true; seller: { id: string; isApproved: boolean } }
  | { ok: false; response: NextResponse }
> {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "SELLER") {
    return {
      ok: false,
      response: NextResponse.json({ error: "Tidak diizinkan" }, { status: 401 }),
    };
  }

  const seller = await prisma.seller.findUnique({
    where: { userId: session.user.id },
    select: { id: true, isApproved: true },
  });

  if (!seller || !seller.isApproved) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Toko kamu masih menunggu persetujuan admin sebelum dapat mengakses fitur penjual.",
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, seller };
}

export async function GET() {
  const authResult = await requireApprovedSeller();
  if (!authResult.ok) return authResult.response;

  const products = await getSellerProducts(authResult.seller.id);
  return NextResponse.json(products);
}

export async function POST(request: Request) {
  const authResult = await requireApprovedSeller();
  if (!authResult.ok) return authResult.response;

  const body = await request.json();
  const parsed = productSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const product = await createProduct(authResult.seller.id, parsed.data);
  return NextResponse.json(product, { status: 201 });
}