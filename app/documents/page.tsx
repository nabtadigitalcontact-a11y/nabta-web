"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  DOCUMENT_LABELS,
  fetchMyStore,
  reviewStatusOf,
  submitStoreDocument,
  uploadStoreDocument,
  type DocumentType,
  type Store,
} from "../lib/stores";

export default function DocumentsPage() {
  const [store, setStore] = useState<Store | null>(null);
  const [ready, setReady] = useState(false);
  const [type, setType] = useState<DocumentType>("commercial_register");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetchMyStore()
      .then((s) => {
        setStore(s);
        if (s?.document_type) setType(s.document_type);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const submit = async () => {
    if (!store || busy) return;
    if (!file) {
      setErr("اختر ملف الوثيقة أولاً.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErr("حجم الملف كبير جداً (الحد الأقصى 10 ميغابايت).");
      return;
    }
    setBusy(true);
    setErr("");
    setMsg("");
    try {
      const url = await uploadStoreDocument(file);
      const updated = await submitStoreDocument(store.slug, type, url);
      setStore(updated);
      setFile(null);
      setMsg("تم إرسال الوثيقة — متجرك الآن قيد المراجعة.");
    } catch (e) {
      const detail = (e as { message?: string })?.message ?? "";
      const missing = /does not exist|column|bucket/i.test(detail);
      setErr(
        "تعذّر إرسال الوثيقة: " +
          detail +
          (missing
            ? " — شغّل ملف supabase/migrations/003_admin_review.sql على قاعدة البيانات أولاً."
            : "")
      );
    } finally {
      setBusy(false);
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

  const status = reviewStatusOf(store);
  const badge =
    status === "approved"
      ? "bg-green-100 text-green-800"
      : status === "rejected" || status === "suspended"
      ? "bg-red-100 text-red-700"
      : "bg-amber-100 text-amber-800";

  const cls =
    "w-full rounded-xl border border-slate-300 bg-white p-3 text-right outline-none focus:border-green-600";

  return (
    <main dir="rtl" className="mx-auto max-w-lg p-5">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-black text-green-700">توثيق المتجر</h1>
        <Link href="/dashboard" className="text-sm text-slate-500 underline">
          ← لوحة التحكم
        </Link>
      </div>

      <div className="rounded-3xl border bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-500">
          متجر: <span className="font-bold text-slate-800">{store.name}</span>
        </p>
        <div className="mt-3 flex items-center gap-2">
          <span className="text-sm text-slate-500">حالة التوثيق:</span>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge}`}>
            {status === "pending"
              ? "قيد المراجعة"
              : status === "approved"
              ? "معتمد"
              : status === "rejected"
              ? "مرفوض"
              : "موقوف"}
          </span>
        </div>

        {status === "approved" && (
          <p className="mt-4 text-slate-600">
            متجرك موثّق ومعتمد ✓ — يمكنك الآن البيع واستقبال الطلبات.
          </p>
        )}

        {status === "suspended" && (
          <p className="mt-4 text-red-600">
            متجرك موقوف من قبل الإدارة.
            {store.review_note ? ` ملاحظة: ${store.review_note}` : ""}
          </p>
        )}

        {status === "rejected" && (
          <p className="mt-4 text-red-600">
            رُفضت وثيقتك{store.review_note ? `: ${store.review_note}` : "."} أعد رفع وثيقة صحيحة للمراجعة.
          </p>
        )}

        {status !== "approved" && status !== "suspended" && (
          <>
            <p className="mt-4 text-sm text-slate-600">
              ارفع نسخة واضحة من أحد المستندات التالية (صورة أو PDF):
            </p>
            <div className="mt-4 flex flex-col gap-3">
              <select
                className={cls}
                value={type}
                onChange={(e) => setType(e.target.value as DocumentType)}
              >
                {(Object.keys(DOCUMENT_LABELS) as DocumentType[]).map((k) => (
                  <option key={k} value={k}>
                    {DOCUMENT_LABELS[k]}
                  </option>
                ))}
              </select>

              <label className="cursor-pointer rounded-xl border-2 border-dashed border-green-600 bg-green-50 p-4 text-center font-bold text-green-700">
                {file ? `الملف: ${file.name}` : "📎 اختيار ملف الوثيقة"}
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    setFile(e.target.files?.[0] ?? null);
                    setErr("");
                    setMsg("");
                  }}
                />
              </label>

              <button
                onClick={submit}
                disabled={busy}
                className="w-full rounded-xl bg-green-700 p-3 font-bold text-white disabled:opacity-40"
              >
                {busy ? "جاري الإرسال..." : "إرسال الوثيقة للمراجعة"}
              </button>

              {status === "pending" && store.document_uploaded_at && (
                <p className="text-center text-xs text-slate-500">
                  أُرسلت وثيقة سابقة                   {store.document_type ? ` (${DOCUMENT_LABELS[store.document_type] ?? ""})` : ""} — يمكنك إرسال نسخة جديدة.
                </p>
              )}
            </div>
          </>
        )}

        {msg && (
          <p className="mt-4 rounded-xl bg-green-50 p-3 text-center text-sm font-bold text-green-700">
            {msg}
          </p>
        )}
        {err && <p className="mt-4 text-center text-sm text-red-600">{err}</p>}
      </div>
    </main>
  );
}
