"use client";

import { useTransition } from "react";
import { toggleSellerApproval } from "@/app/(admin)/admin/actions";

export function SellerApprovalButton({
    sellerId,
    isApproved,
}: {
    sellerId: string;
    isApproved: boolean;
}) {
    const [isPending, startTransition] = useTransition();

    function handleClick() {
        startTransition(async () => {
            await toggleSellerApproval(sellerId, !isApproved);
        });
    }

    return (
        <button
            type="button"
            onClick={handleClick}
            disabled={isPending}
            className="font-mono rounded border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide transition-opacity hover:opacity-80 disabled:opacity-50"
            style={
                isApproved
                    ? {
                        background: "#fff",
                        color: "var(--stamp-red)",
                        borderColor: "var(--stamp-red)",
                    }
                    : {
                        background: "var(--ink)",
                        color: "var(--paper)",
                        borderColor: "var(--ink)",
                    }
            }
        >
            {isPending ? "Memproses..." : isApproved ? "Nonaktifkan" : "Setujui Toko"}
        </button>
    );
}