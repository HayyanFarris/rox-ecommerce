// app/api/seller/stats/route.ts

import { NextResponse } from "next/server";
import { requireApprovedSeller } from "@/lib/seller-auth";
import { getSellerStats } from "@/services/order.service";

export async function GET() {
  const authResult = await requireApprovedSeller();
  if (!authResult.ok) return authResult.response;

  const stats = await getSellerStats(authResult.seller.id);
  return NextResponse.json(stats);
}