"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "../lib/supabase";

type TrackEvent = { status: string; created_at: string };
type TrackOrder = {
  id: string;
  store_slug: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  total: number;
  status: string;
  created_at: string;
  wilaya: string;
  commune: string | null;
  delivery_type: string;
  size: string | null;
  color: string | null;
};
type TrackResult = { order: TrackOrder; events: TrackEvent[] };

const STEPS: { id: string; label: string; icon: string }[] = [
  { id: "new", label: "تم استلام الطلب", icon: "📝" },
  { id: "confirmed", label: "تم تأكيد الطلب", icon: "✅" },
  { id: "shipped", label: "تم الشحن", icon: "🚚" },
  { id: "delivered", label: "تم التسليم", icon: "📦" },
];

const STATUS_LABEL: Record<string, string> = {
  new: "جديد",
  confirmed: "مؤكد",
  shipped: "تم الشحن",
  delivered: "تم التسليم",
  cancelled: "ملغى",
};

function fmt(iso: string): string {
  return new Date(iso).toLocaleString("ar-DZ", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function TrackContent() {
  const params = useSearchParams();
  const initialId = params.get("id") ?? "";
  const [orderId, setOrderId] = useState(initialId);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<TrackResult | null>(null);
  const prefilled = Boolean(initialId);

  const [existingReview, setExistingReview] = useState<{ rating: number; comment: string | null } | null>(null);
  const [reviewChecked, setReviewChecked] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewMsg, setReviewMsg] = useState("");

  const lookup = useCallback(async (id: string, ph: string) => {
    if (!id.trim() || ph.trim().length < 4) {
      setErr("أدخل رقم الطلب ورقم الهاتف.");
      return;
    }
    setBusy(true);
    setErr("");
    setResult(null);
    setExistingReview(null);
    setReviewChecked(false);
    setRating(0);
    setComment("");
    setReviewMsg("");
    try {
      const { data, error } = await supabase.rpc("track_order", {
        p_order_id: id.trim(),
        p_phone: ph.trim(),
      });
      if (error) {
        const msg = error.message ?? "";
        setErr(
          /does not exist|function/i.test(msg)
            ? "تتبع الطلب يحتاج تشغيل ملف supabase/migrations/006_order_tracking.sql أولاً."
            : "تعذّر البحث: " + msg
        );
        return;
      }
      if (!data) {
        setErr("لم نجد طلباً بهذا الرقم والهاتف. تأكد من البيانات.");
        return;
      }
      const res = data as TrackResult;
      setResult(res);
      setReviewChecked(false);
      try {
        const { data: rev } = await supabase
          .from("reviews")
          .select("rating,comment")
          .eq("order_id", res.order.id)
          .maybeSingle();
        if (rev) setExistingReview(rev as { rating: number; comment: string | null });
      } catch {}
      setReviewChecked(true);
    } catch {
      setErr("تعذّر البحث، حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!initialId) return;
    // If the buyer is logged in with a saved phone, look it up automatically
    (async () => {
      try {
        const { data: u } = await supabase.auth.getUser();
        const uid = u.user?.id;
        if (!uid) return;
        const { data: prof } = await supabase
          .from("buyer_profiles")
          .select("phone")
          .eq("user_id", uid)
          .maybeSingle();
        const savedPhone = (prof?.phone as string | undefined) ?? "";
        if (savedPhone) {
          setPhone(savedPhone);
          lookup(initialId, savedPhone);
        }
      } catch {}
    })();
  }, [initialId, lookup]);

  const cls =
    "w-full rounded-xl border border-slate-300 bg-white p-3 text-right outline-none focus:border-green-600";

  const submitReview = async () => {
    if (!order || reviewBusy) return;
    if (rating < 1) {
      setReviewMsg("اختر عدّ النجوم أولاً.");
      return;
    }
    setReviewBusy(true);
    setReviewMsg("");
    try {
      const { data, error } = await supabase.rpc("submit_review", {
        p_order_id: order.id,
        p_phone: phone.trim(),
        p_rating: rating,
        p_comment: comment.trim(),
      });
      if (error) {
        const msg = error.message ?? "";
        setReviewMsg(
          /does not exist|function/i.test(msg)
            ? "التقييمات تحتاج تشغيل ملف supabase/migrations/007_reviews.sql أولاً."
            : "تعذّر إرسال التقييم: " + msg
        );
        return;
      }
      const res = data as { ok?: boolean; error?: string };
      if (res?.error) {
        setReviewMsg(res.error);
        return;
      }
      setExistingReview({ rating, comment: comment.trim() || null });
      setReviewMsg("تم إرسال تقييمك، شكراً لك ✓");
    } catch {
      setReviewMsg("تعذّر إرسال التقييم، حاول مرة أخرى.");
    } finally {
      setReviewBusy(false);
    }
  };

  const order = result?.order;
  const events = result?.events ?? [];
  const cancelled = order?.status === "cancelled";
  const stepIndex = order
    ? cancelled
      ? -1
      : STEPS.findIndex((s) => s.id === order.status)
    : -1;
  const eventFor = (status: string) => events.find((e) => e.status === status);

  return (
    <div className="mx-auto max-w-2xl p-5">
      <h1 className="text-2xl font-black text-green-700">تتبع الطلب</h1>
      <p className="mt-1 text-sm text-slate-600">
        أدخل رقم الطلب ورقم الهاتف الذي طلبت به لمتابعة حالة طلبك.
      </p>

      <div className="mt-5 rounded-2xl border bg-white p-5">
        <div className="flex flex-col gap-3">
          <input
            className={cls}
            placeholder="رقم الطلب (مثال: 123e4567-...)"
            dir="ltr"
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
          />
          <input
            className={cls}
            placeholder="رقم الهاتف: 0550123456"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <button
            onClick={() => lookup(orderId, phone)}
            disabled={busy}
            className="rounded-xl bg-green-700 p-3 font-bold text-white disabled:opacity-40"
          >
            {busy ? "جاري البحث..." : "تتبع الطلب"}
          </button>
          {prefilled && !phone && (
            <p className="text-center text-xs text-slate-500">
              أدخل رقم هاتفك أو سجّل الدخول من <Link href="/account" className="underline">حسابك</Link> ليُملأ تلقائياً.
            </p>
          )}
        </div>
        {err && <p className="mt-4 text-center text-sm text-red-600">{err}</p>}
      </div>

      {order && (
        <div className="mt-6 rounded-2xl border bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-black">{order.product_name} × {order.quantity}</p>
              <p className="text-xs text-slate-500">
                <Link href={`/market/${encodeURIComponent(order.store_slug)}`} className="underline">
                  {order.store_slug}
                </Link>{" "}
                • {new Date(order.created_at).toLocaleDateString("ar-DZ")}
              </p>
              {(order.size || order.color) && (
                <p className="mt-1 text-xs text-slate-500">
                  {order.size && `المقاس: ${order.size}`}
                  {order.size && order.color && " • "}
                  {order.color && `اللون: ${order.color}`}
                </p>
              )}
              <p className="mt-1 text-xs text-slate-500">
                📍 {order.wilaya}
                {order.commune ? ` - ${order.commune}` : ""} ({order.delivery_type === "office" ? "للمكتب" : "للمنزل"})
              </p>
            </div>
            <div className="text-left">
              <p className="font-black text-green-700">{order.total} دج</p>
              <span className="text-xs font-bold text-slate-500">
                {STATUS_LABEL[order.status] ?? order.status}
              </span>
            </div>
          </div>

          <p className="mt-4 break-all text-xs text-slate-400" dir="ltr">
            رقم الطلب: {order.id}
          </p>

          {cancelled ? (
            <div className="mt-5 rounded-xl border border-red-300 bg-red-50 p-4 text-center font-bold text-red-700">
              تم إلغاء هذا الطلب.
              {eventFor("cancelled") && (
                <p className="mt-1 text-xs font-normal text-red-600">
                  {fmt(eventFor("cancelled")!.created_at)}
                </p>
              )}
            </div>
          ) : (
            <ol className="mt-6 flex flex-col gap-0">
              {STEPS.map((step, i) => {
                const done = i <= stepIndex;
                const ev = eventFor(step.id);
                const last = i === STEPS.length - 1;
                return (
                  <li key={step.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <span
                        className={
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg " +
                          (done ? "bg-green-700 text-white" : "bg-slate-100 text-slate-400")
                        }
                      >
                        {step.icon}
                      </span>
                      {!last && (
                        <span className={"w-0.5 flex-1 " + (i < stepIndex ? "bg-green-700" : "bg-slate-200")} />
                      )}
                    </div>
                    <div className={"pb-5 " + (done ? "" : "opacity-50")}>
                      <p className="font-bold">{step.label}</p>
                      {ev && <p className="text-xs text-slate-500">{fmt(ev.created_at)}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}

      {order && order.status === "delivered" && reviewChecked && (
        <div className="mt-6 rounded-2xl border bg-white p-5">
          <h2 className="font-black">تقييم المنتج</h2>
          {existingReview ? (
            <div className="mt-3">
              <p className="text-lg text-amber-500">
                {"★".repeat(existingReview.rating)}
                <span className="text-slate-300">{"★".repeat(5 - existingReview.rating)}</span>
              </p>
              {existingReview.comment && (
                <p className="mt-1 text-sm text-slate-600">{existingReview.comment}</p>
              )}
              {reviewMsg && <p className="mt-2 text-sm font-bold text-green-700">{reviewMsg}</p>}
            </div>
          ) : (
            <div className="mt-3">
              <p className="text-sm text-slate-600">كيف كان المنتج؟ تقييمك يساعد المشترين الآخرين.</p>
              <div className="mt-3 flex gap-1 text-3xl">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    onClick={() => setRating(n)}
                    className={n <= rating ? "text-amber-500" : "text-slate-300"}
                    aria-label={`${n} نجوم`}
                  >
                    ★
                  </button>
                ))}
              </div>
              <textarea
                className="mt-3 w-full rounded-xl border border-slate-300 bg-white p-3 text-right text-sm outline-none focus:border-green-600"
                rows={3}
                placeholder="اكتب تعليقك (اختياري)..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              <button
                onClick={submitReview}
                disabled={reviewBusy}
                className="mt-3 w-full rounded-xl bg-green-700 p-3 font-bold text-white disabled:opacity-40"
              >
                {reviewBusy ? "جاري الإرسال..." : "إرسال التقييم"}
              </button>
              {reviewMsg && <p className="mt-2 text-center text-sm text-red-600">{reviewMsg}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function TrackPage() {
  return (
    <main dir="rtl" className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <Link href="/market" className="flex items-center gap-2 text-xl font-black text-green-700">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="h-9 w-9" />
            SEMCHA MARKET
          </Link>
          <nav className="flex items-center gap-3 text-sm font-bold">
            <Link href="/cart" className="text-slate-700 hover:text-green-700">
              السلة
            </Link>
            <Link href="/account" className="text-slate-700 hover:text-green-700">
              حسابي
            </Link>
          </nav>
        </div>
      </header>
      <Suspense fallback={<p className="p-10 text-center">جاري التحميل...</p>}>
        <TrackContent />
      </Suspense>
    </main>
  );
}
