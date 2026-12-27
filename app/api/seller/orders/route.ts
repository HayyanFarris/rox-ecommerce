// app/api/seller/orders/route.ts

import { NextResponse } from "next/server";
import { requireApprovedSeller } from "@/lib/seller-auth";
import { getSellerOrders } from "@/services/order.service";

export async function GET() {
  const authResult = await requireApprovedSeller();
  if (!authResult.ok) return authResult.response;

  const orders = await getSellerOrders(authResult.seller.id);
  return NextResponse.json(orders);
}