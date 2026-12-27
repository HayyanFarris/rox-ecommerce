// lib/seller-auth.ts

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function requireApprovedSeller(): Promise<
  | {
      ok: true;
      userId: string;
      seller: { id: string; isApproved: boolean };
    }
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

  if (!seller || seller.isApproved !== true) {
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

  return { ok: true, userId: session.user.id, seller };
}