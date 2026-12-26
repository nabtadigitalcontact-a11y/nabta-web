"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { activateSubscription, fetchMyStore, isUnverified, type Store } from "../lib/stores";
import { PLANS, subscriptionStatus, isTrial, type PlanId } from "../lib/plans";

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("ar-DZ", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function SubscriptionPage() {
  const [store, setStore] = useState<Store | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState<PlanId | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetchMyStore()
      .then(setStore)
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const buy = async (id: PlanId) => {
    if (!store || busy) return;
    setBusy(id);
    setErr("");
    setMsg("");
    try {
      const updated = await activateSubscription(store.slug, id);
      setStore(updated);
      setMsg("تم تفعيل الاشتراك بنجاح ✓");
    } catch (e) {
      const detail = (e as { message?: string })?.message ?? "";
      const missingColumns = /does not exist|column/i.test(detail);
      setErr(
        "تعذّر تفعيل الاشتراك: " +
          detail +
          (missingColumns
            ? " — شغّل ملف supabase/migrations/001_subscriptions.sql على قاعدة البيانات أولاً."
            : "")
      );
    } finally {
      setBusy(null);
    }
  };

  if (!ready) return null;

  if (!store) {
    return (
      <main dir="rtl" className="p-10 text-center">
        <p className="mb-4">لا يوجد متجر بعد.</p>
        <Link href="/#register" className="rounded-xl bg-green-700 px-6 py-3 text-white">
          افتح متجرك
        </Link>
      </main>
    );
  }

  const sub = subscriptionStatus(store);
  const onTrial = isTrial(store);
  const unverified = isUnverified(store);
  const totalDays = sub.plan?.days ?? 0;
  const progress =
    sub.active && totalDays > 0
      ? Math.min(100, Math.max(0, Math.round((sub.daysLeft / totalDays) * 100)))
      : 0;

  return (
    <main dir="rtl" className="mx-auto max-w-4xl p-5">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-green-700">اشتراك متجرك</h1>
          <p className="text-sm text-slate-500">{store.name}</p>
        </div>
        <Link
          href="/dashboard"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100"
        >
          ← العودة إلى لوحة التحكم
        </Link>
      </div>

      {unverified && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <p className="font-bold text-amber-800">
            فعّل متجرك بالكود أولاً قبل اختيار الباقة.
          </p>
          <Link
            href="/verify"
            className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-bold text-white"
          >
            تفعيل المتجر
          </Link>
        </div>
      )}

      <div className="rounded-3xl border bg-white p-6 shadow-sm">
        <p className="text-sm font-bold text-slate-500">حالة الاشتراك</p>

        {sub.active ? (
          <>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-lg font-black text-green-700">
                  <span className="inline-block h-2.5 w-2.5 rounded-full bg-green-600" />
                  مفعّل — {onTrial ? "تجربة مجانية" : sub.plan?.name ?? "باقة"}
                </p>
                <p className="mt-1 text-slate-600">
                  ينتهي في {formatDate(sub.expiresAt)} — متبقٍ {sub.daysLeft} يوماً
                </p>
              </div>
              <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800">
                {onTrial ? "تجربة" : "نشط"}
              </span>
            </div>
            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-green-600"
                style={{ width: `${progress}%` }}
              />
            </div>
          </>
        ) : sub.expiresAt ? (
          <>
            <p className="mt-3 flex items-center gap-2 text-lg font-black text-red-600">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500" />
              {onTrial ? "انتهت التجربة المجانية" : "منتهي"}
            </p>
            <p className="mt-1 text-slate-600">
              انتهى الاشتراك في {formatDate(sub.expiresAt)} — اختر باقة لتفتح متجرك من جديد.
            </p>
          </>
        ) : (
          <p className="mt-3 text-lg font-black text-slate-700">
            غير مفعّل — اختر باقة أدناه لتفعيل متجرك.
          </p>
        )}
      </div>

      {msg && (
        <p className="mt-4 rounded-xl bg-green-50 p-3 text-center font-bold text-green-700">
          {msg}
        </p>
      )}
      {err && <p className="mt-4 text-center text-sm text-red-600">{err}</p>}

      {onTrial && sub.active && (
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-center text-sm font-bold text-amber-800">
          أنت في فترة التجربة المجانية. اشترك قبل انتهائها حتى لا يتوقف متجرك.
        </p>
      )}

      <h2 className="mb-4 mt-8 text-lg font-black">اختر باقتك</h2>
      <div className="grid gap-5 md:grid-cols-2">
        {Object.values(PLANS).map((plan) => {
          const isYearly = plan.id === "yearly";
          return (
            <div
              key={plan.id}
              className={
                "relative flex flex-col rounded-3xl border p-6 transition hover:shadow-lg " +
                (isYearly
                  ? "border-green-600 bg-white shadow-md ring-1 ring-green-600/20"
                  : "bg-white")
              }
            >
              {plan.badge && (
                <span className="absolute -top-3 right-5 rounded-full bg-green-700 px-3 py-1 text-xs font-bold text-white shadow">
                  {plan.badge}
                </span>
              )}
              <h3 className="text-xl font-black">{plan.name}</h3>
              <p className="mt-1 text-sm text-slate-500">{plan.period}</p>
              <p className="mt-4 text-4xl font-black text-green-700">
                {plan.price}
                <span className="mr-2 text-base font-bold text-slate-600">دج</span>
              </p>
              <ul className="mt-5 flex-1 space-y-3 text-slate-700">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-green-100 text-xs font-bold text-green-700">
                      ✓
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
              <button
                onClick={() => buy(plan.id)}
                disabled={busy !== null || unverified}
                className={
                  "mt-6 w-full rounded-xl p-3 font-bold disabled:opacity-40 " +
                  (isYearly
                    ? "bg-green-700 text-white hover:bg-green-800"
                    : "border border-green-700 text-green-700 hover:bg-green-50")
                }
              >
                {busy === plan.id
                  ? "جاري التفعيل..."
                  : sub.active
                  ? `تجديد أو التبديل إلى ${plan.name}`
                  : `تفعيل ${plan.name}`}
              </button>
            </div>
          );
        })}
      </div>

      <p className="mt-6 text-center text-xs text-slate-400">
        ملاحظة: ربط الدفع الإلكتروني لم يُضف بعد — التفعيل حالياً فوري من هنا.
      </p>
    </main>
  );
}