"use client";
import { STORE_SOLD_OUT, STORE_SOLD_OUT_MESSAGE } from "@/lib/storeStatus";

// Announcement bar shown at the very top of the site (above the navbar)
// whenever the store is in sold-out mode.
export default function SoldOutBanner() {
  if (!STORE_SOLD_OUT) return null;

  return (
    <div className="w-full bg-gold text-black text-center py-2 px-4 font-sans2 text-xs sm:text-sm tracking-wide">
      {STORE_SOLD_OUT_MESSAGE}
    </div>
  );
}
