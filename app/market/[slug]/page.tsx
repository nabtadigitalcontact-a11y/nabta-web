"use client";
import { Suspense } from "react";
import StoreView from "../../components/StoreView";

export default function MarketStorePage() {
  return (
    <Suspense fallback={<p>جاري التحميل...</p>}>
      <StoreView fromMarket />
    </Suspense>
  );
}
