"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export function PendingOrderAutoSync({ hasPending }: { hasPending: boolean }) {
    const router = useRouter();
    const lastRunRef = useRef(0);

    useEffect(() => {
        if (!hasPending) return;

        const triggerRefresh = () => {
            const now = Date.now();
            if (now - lastRunRef.current < 2000) return;
            lastRunRef.current = now;
            router.refresh();
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState === "visible") {
                triggerRefresh();
            }
        };

        window.addEventListener("focus", triggerRefresh);
        document.addEventListener("visibilitychange", handleVisibilityChange);

        const interval = setInterval(() => {
            if (document.visibilityState === "visible") {
                triggerRefresh();
            }
        }, 5000);

        return () => {
            window.removeEventListener("focus", triggerRefresh);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            clearInterval(interval);
        };
    }, [hasPending, router]);

    return null;
}