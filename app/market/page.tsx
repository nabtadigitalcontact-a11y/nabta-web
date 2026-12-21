"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { listStores, reviewStatusOf, type StoreSummary } from "../lib/stores";
import { subscriptionStatus } from "../lib/plans";
import CartButton from "../components/CartButton";

export default function MarketPage() {
  const [stores, setStores] = useState<StoreSummary[]>([]);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [wilaya, setWilaya] = useState("");

  useEffect(() => {
    listStores()
      .then(setStores)
      .catch(() => setErr("تعذّر تحميل المتاجر، حاول مرة أخرى."))
      .finally(() => setReady(true));
  }, []);

  const visible = useMemo(
    () =>
      stores.filter(
        (s) =>
          s.verified_at !== null &&
          reviewStatusOf(s) === "approved" &&
          (!s.subscription_expires_at || subscriptionStatus(s).active)
      ),
    [stores]
  );

  const wilayas = useMemo(
    () =>
      Array.from(
        new Set(
          visible
            .map((s) => (s.wilaya ?? "").trim())
            .filter(Boolean)
        )
      ).sort((a, b) => a.localeCompare(b, "ar")),
    [visible]
  );

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return visible.filter((s) => {
      const matchWilaya = !wilaya || (s.wilaya ?? "").trim() === wilaya;
      const matchTerm =
        !term ||
        s.name.toLowerCase().includes(term) ||
        (s.wilaya ?? "").toLowerCase().includes(term);
      return matchWilaya && matchTerm;
    });
  }, [visible, q, wilaya]);

  return (
    <main dir="rtl" className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2 text-xl font-black text-green-700">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="SEMCHA MARKET" className="h-9 w-9" />
            SEMCHA MARKET
          </Link>
          <nav className="flex items-center gap-4 text-sm font-medium">
            <Link href="/" className="text-slate-600 hover:text-green-700">
              الرئيسية
            </Link>
            <Link href="/market" className="font-bold text-green-700">
              السوق
            </Link>
            <CartButton />
            <Link href="/account" className="text-slate-600 hover:text-green-700">
              حسابي
            </Link>
            <Link href="/login" className="text-slate-600 hover:text-green-700">
              تسجيل الدخول
            </Link>
          </nav>
        </div>
      </header>

      <section className="bg-gradient-to-b from-green-50 to-slate-50">
        <div className="mx-auto max-w-6xl px-6 py-14 text-center">
          <span className="inline-block rounded-full bg-green-100 px-4 py-1.5 text-sm font-bold text-green-800">
            سوق SEMCHA
          </span>
          <h1 className="mt-4 text-3xl font-black md:text-5xl">
            تسوّق من متاجر التجار
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-slate-600">
            اكتشف كل المتاجر النشطة على المنصة واختر ما يعجبك.
          </p>

          <div className="mx-auto mt-8 flex max-w-xl flex-col gap-3 sm:flex-row">
            <input
              className="w-full rounded-xl border border-slate-300 bg-white p-3 text-right outline-none focus:border-green-600"
              placeholder="ابحث باسم المتجر أو الولاية..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <select
              className="rounded-xl border border-slate-300 bg-white p-3 outline-none focus:border-green-600"
              value={wilaya}
              onChange={(e) => setWilaya(e.target.value)}
            >
              <option value="">كل الولايات</option>
              {wilayas.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-20">
        {!ready && (
          <p className="text-center text-slate-500">جاري تحميل المتاجر...</p>
        )}

        {err && (
          <p className="rounded-xl bg-red-50 p-4 text-center text-red-600">{err}</p>
        )}

        {ready && !err && filtered.length === 0 && (
          <p className="rounded-2xl border bg-white p-10 text-center text-slate-500">
            {visible.length === 0
              ? "لا توجد متاجر منشورة بعد."
              : "لا توجد متاجر مطابقة لبحثك."}
          </p>
        )}

        {filtered.length > 0 && (
          <>
            <p className="mb-4 text-sm text-slate-500">
              {filtered.length} متجر{filtered.length === 1 ? "" : "اً"} متاح
            </p>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((s) => (
                <Link
                  key={s.slug}
                  href={`/market/${encodeURIComponent(s.slug)}`}
                  className="group rounded-2xl border bg-white p-6 transition hover:-translate-y-0.5 hover:border-green-600 hover:shadow-lg"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-green-100 text-2xl font-black text-green-700">
                      {s.name.trim().charAt(0) || "🌱"}
                    </div>
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-black">{s.name}</h2>
                      {s.wilaya && (
                        <p className="text-sm text-slate-500">📍 {s.wilaya}</p>
                      )}
                    </div>
                  </div>
                  <div className="mt-5 flex items-center justify-between text-sm">
                    <span className="text-slate-500">
                      {s.product_count ?? 0} منتج
                    </span>
                    <span className="font-bold text-green-700 group-hover:underline">
                      زيارة المتجر ←
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </section>

      <footer className="bg-slate-900 p-8 text-center text-sm text-white">
        © 2026 SEMCHA MARKET - جميع الحقوق محفوظة
      </footer>
    </main>
  );
}
