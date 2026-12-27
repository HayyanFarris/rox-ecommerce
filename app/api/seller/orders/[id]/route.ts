// app/api/seller/orders/[id]/route.ts

import { NextResponse } from "next/server";
import { requireApprovedSeller } from "@/lib/seller-auth";
import { updateOrderStatus } from "@/services/order.service";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const authResult = await requireApprovedSeller();
  if (!authResult.ok) return authResult.response;

  const { id } = await params;
  const { status } = await request.json();

  if (!status) {
    return NextResponse.json({ error: "Status wajib diisi" }, { status: 400 });
  }

  try {
    const order = await updateOrderStatus(id, authResult.seller.id, status);
    return NextResponse.json(order);
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 400 }
    );
  }
}