"use client";
import { Suspense } from "react";
import StoreView from "../../components/StoreView";

export default function StorePage() {
  return (
    <Suspense fallback={<p>جاري التحميل...</p>}>
      <StoreView />
    </Suspense>
  );
}
