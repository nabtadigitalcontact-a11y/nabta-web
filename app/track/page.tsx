"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { supabase } from "../lib/supabase";
import { deliveryStatusLabel, providerLabel } from "../lib/delivery-providers";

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
  delivery_company?: string | null;
  tracking_number?: string | null;
  delivery_status?: string | null;
};
type TrackResult = { order: TrackOrder; events: TrackEvent[] };
type Msg = { id: string; sender: string; body: string; created_at: string };

type Issue = {
  id: string;
  kind: string;
  reason: string;
  status: string;
  resolution_note: string | null;
  created_at: string;
};

const ISSUE_STATUS: Record<string, string> = {
  open: "قيد المعالجة",
  approved: "تمت الموافقة",
  rejected: "مرفوض",
  resolved: "تمت التسوية",
};

const ISSUE_REASONS = [
  "المنتج تالف أو به عيب",
  "المنتج غير مطابق للوصف",
  "وصل منتج خاطئ",
  "لم يصل المنتج",
  "سبب آخر",
];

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

function uploadName(safe: string): string {
  return Date.now() + "-" + Math.random().toString(36).slice(2) + "-" + safe;
}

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

  const [issue, setIssue] = useState<Issue | null>(null);
  const [issueChecked, setIssueChecked] = useState(false);
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [issueKind, setIssueKind] = useState<"return" | "dispute">("return");
  const [issueReason, setIssueReason] = useState(ISSUE_REASONS[0]);
  const [issueDesc, setIssueDesc] = useState("");
  const [issueFiles, setIssueFiles] = useState<File[]>([]);
  const [issueBusy, setIssueBusy] = useState(false);
  const [issueMsg, setIssueMsg] = useState("");

  const [messages, setMessages] = useState<Msg[]>([]);
  const [messagesLoaded, setMessagesLoaded] = useState(false);
  const [msgText, setMsgText] = useState("");
  const [msgBusy, setMsgBusy] = useState(false);
  const [msgErr, setMsgErr] = useState("");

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
    setIssue(null);
    setIssueChecked(false);
    setShowIssueForm(false);
    setIssueMsg("");
    setMessages([]);
    setMessagesLoaded(false);
    setMsgText("");
    setMsgErr("");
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
      try {
        const { data: iss, error: issErr } = await supabase.rpc("get_order_issue", {
          p_order_id: res.order.id,
          p_phone: ph.trim(),
        });
        if (!issErr && iss) setIssue(iss as Issue);
      } catch {}
      setIssueChecked(true);
      try {
        const { data: msgs, error: msgErr2 } = await supabase.rpc("get_order_messages", {
          p_order_id: res.order.id,
          p_phone: ph.trim(),
        });
        if (!msgErr2 && Array.isArray(msgs)) setMessages(msgs as Msg[]);
      } catch {}
      setMessagesLoaded(true);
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

  const submitIssue = async () => {
    if (!order || issueBusy) return;
    setIssueBusy(true);
    setIssueMsg("");
    try {
      const urls: string[] = [];
      for (const file of issueFiles.slice(0, 4)) {
        if (file.size > 5 * 1024 * 1024) {
          throw new Error("حجم إحدى الصور يتجاوز 5 ميغابايت.");
        }
        const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const name = uploadName(safe);
        const { error: upErr } = await supabase.storage
          .from("issue-images")
          .upload(name, file, { contentType: file.type || "image/jpeg" });
        if (upErr) throw upErr;
        urls.push(supabase.storage.from("issue-images").getPublicUrl(name).data.publicUrl);
      }
      const { data, error } = await supabase.rpc("submit_issue", {
        p_order_id: order.id,
        p_phone: phone.trim(),
        p_kind: issueKind,
        p_reason: issueReason,
        p_description: issueDesc.trim(),
        p_images: urls,
      });
      if (error) {
        const msg = error.message ?? "";
        setIssueMsg(
          /does not exist|function|bucket/i.test(msg)
            ? "الإرجاع والنزاعات تحتاج تشغيل ملف supabase/migrations/008_returns_disputes.sql أولاً."
            : "تعذّر إرسال الطلب: " + msg
        );
        return;
      }
      const res = data as { ok?: boolean; error?: string };
      if (res?.error) {
        setIssueMsg(res.error);
        return;
      }
      setIssue({
        id: String(res.ok ? "new" : ""),
        kind: issueKind,
        reason: issueReason,
        status: "open",
        resolution_note: null,
        created_at: new Date().toISOString(),
      });
      setShowIssueForm(false);
      setIssueMsg("تم إرسال طلبك، ستتولى الإدارة مراجعته ✓");
    } catch (e) {
      setIssueMsg(
        "تعذّر إرسال الطلب: " + ((e as { message?: string })?.message ?? "")
      );
    } finally {
      setIssueBusy(false);
    }
  };

  const sendMessage = async () => {
    if (!order || msgBusy) return;
    const body = msgText.trim();
    if (!body) {
      setMsgErr("اكتب رسالتك أولاً.");
      return;
    }
    setMsgBusy(true);
    setMsgErr("");
    try {
      const { data, error } = await supabase.rpc("send_order_message", {
        p_order_id: order.id,
        p_phone: phone.trim(),
        p_body: body,
      });
      if (error) {
        const msg = error.message ?? "";
        setMsgErr(
          /does not exist|function/i.test(msg)
            ? "المراسلة تحتاج تشغيل ملف supabase/migrations/009_order_messages.sql أولاً."
            : "تعذّر إرسال الرسالة: " + msg
        );
        return;
      }
      const res = data as { ok?: boolean; error?: string };
      if (res?.error) {
        setMsgErr(res.error);
        return;
      }
      setMsgText("");
      const { data: msgs } = await supabase.rpc("get_order_messages", {
        p_order_id: order.id,
        p_phone: phone.trim(),
      });
      if (Array.isArray(msgs)) setMessages(msgs as Msg[]);
    } catch {
      setMsgErr("تعذّر إرسال الرسالة، حاول مرة أخرى.");
    } finally {
      setMsgBusy(false);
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
              {order.tracking_number && (
                <p className="mt-1 text-xs text-slate-600">
                  🚚 {providerLabel(order.delivery_company)} —{" "}
                  <span dir="ltr" className="font-bold">{order.tracking_number}</span>
                  {order.delivery_status ? ` • ${deliveryStatusLabel(order.delivery_status)}` : ""}
                </p>
              )}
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

      {order && messagesLoaded && (
        <div className="mt-6 rounded-2xl border bg-white p-5">
          <h2 className="font-black">مراسلة التاجر</h2>
          {messages.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">
              لا توجد رسائل بعد — اكتب رسالة إلى التاجر بخصوص هذا الطلب.
            </p>
          ) : (
            <div className="mt-3 flex max-h-64 flex-col gap-2 overflow-y-auto">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={
                    "max-w-[85%] rounded-2xl px-3 py-2 text-sm " +
                    (m.sender === "buyer"
                      ? "self-start bg-green-700 text-white"
                      : "self-end bg-slate-100 text-slate-800")
                  }
                >
                  <p>{m.body}</p>
                  <p className={"mt-1 text-[10px] " + (m.sender === "buyer" ? "text-green-100" : "text-slate-400")}>
                    {m.sender === "buyer" ? "أنت" : "التاجر"} • {fmt(m.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
          <div className="mt-3 flex gap-2">
            <input
              className="flex-1 rounded-xl border border-slate-300 bg-white p-3 text-right text-sm outline-none focus:border-green-600"
              placeholder="اكتب رسالتك..."
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") sendMessage();
              }}
            />
            <button
              onClick={sendMessage}
              disabled={msgBusy}
              className="rounded-xl bg-green-700 px-5 p-3 text-sm font-bold text-white disabled:opacity-40"
            >
              {msgBusy ? "..." : "إرسال"}
            </button>
          </div>
          {msgErr && <p className="mt-2 text-center text-sm text-red-600">{msgErr}</p>}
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

      {order && order.status === "delivered" && issueChecked && (
        <div className="mt-6 rounded-2xl border bg-white p-5">
          <h2 className="font-black">الإرجاع والنزاعات</h2>

          {issue ? (
            <div className="mt-3 text-sm">
              <p>
                <span className="font-bold">{issue.kind === "return" ? "طلب إرجاع" : "نزاع"}:</span>{" "}
                {issue.reason}
              </p>
              <p className="mt-1 text-slate-600">
                الحالة:{" "}
                <span
                  className={
                    "font-bold " +
                    (issue.status === "open"
                      ? "text-amber-700"
                      : issue.status === "rejected"
                      ? "text-red-600"
                      : "text-green-700")
                  }
                >
                  {ISSUE_STATUS[issue.status] ?? issue.status}
                </span>
              </p>
              {issue.resolution_note && (
                <p className="mt-1 text-slate-600">ملاحظة الإدارة: {issue.resolution_note}</p>
              )}
              {issueMsg && <p className="mt-2 font-bold text-green-700">{issueMsg}</p>}
            </div>
          ) : showIssueForm ? (
            <div className="mt-3 flex flex-col gap-3">
              <select
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-right outline-none focus:border-green-600"
                value={issueKind}
                onChange={(e) => setIssueKind(e.target.value as "return" | "dispute")}
              >
                <option value="return">طلب إرجاع</option>
                <option value="dispute">فتح نزاع</option>
              </select>
              <select
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-right outline-none focus:border-green-600"
                value={issueReason}
                onChange={(e) => setIssueReason(e.target.value)}
              >
                {ISSUE_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <textarea
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-right text-sm outline-none focus:border-green-600"
                rows={3}
                placeholder="اشرح المشكلة بالتفصيل..."
                value={issueDesc}
                onChange={(e) => setIssueDesc(e.target.value)}
              />
              <label className="cursor-pointer rounded-xl border-2 border-dashed border-green-600 bg-green-50 p-3 text-center text-sm font-bold text-green-700">
                {issueFiles.length > 0
                  ? `الصور المختارة: ${issueFiles.map((f) => f.name).join("، ")}`
                  : "📷 إرفاق صور (اختياري، 4 كحد أقصى)"}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => setIssueFiles(Array.from(e.target.files ?? []).slice(0, 4))}
                />
              </label>
              <div className="flex gap-2">
                <button
                  onClick={submitIssue}
                  disabled={issueBusy}
                  className="flex-1 rounded-xl bg-green-700 p-3 font-bold text-white disabled:opacity-40"
                >
                  {issueBusy ? "جاري الإرسال..." : "إرسال الطلب"}
                </button>
                <button
                  onClick={() => {
                    setShowIssueForm(false);
                    setIssueMsg("");
                  }}
                  className="rounded-xl border border-slate-300 px-4 p-3 text-sm font-bold text-slate-600"
                >
                  إلغاء
                </button>
              </div>
              {issueMsg && <p className="text-center text-sm text-red-600">{issueMsg}</p>}
            </div>
          ) : (
            <div className="mt-3">
              <p className="text-sm text-slate-600">
                إذا كان المنتج به مشكلة يمكنك طلب إرجاعه أو فتح نزاع مع إرفاق صور.
              </p>
              <button
                onClick={() => setShowIssueForm(true)}
                className="mt-3 w-full rounded-xl border border-green-700 p-3 font-bold text-green-700"
              >
                طلب إرجاع أو فتح نزاع
              </button>
              {issueMsg && <p className="mt-2 text-center text-sm font-bold text-green-700">{issueMsg}</p>}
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
