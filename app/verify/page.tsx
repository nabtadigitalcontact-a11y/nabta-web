"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  fetchMyStore,
  isUnverified,
  sendStoreVerificationCode,
  verifyStoreCode,
  type Store,
  type VerificationMethod,
} from "../lib/stores";
import { supabase } from "../lib/supabase";

export default function VerifyPage() {
  const [store, setStore] = useState<Store | null>(null);
  const [email, setEmail] = useState("");
  const [ready, setReady] = useState(false);

  const [method, setMethod] = useState<VerificationMethod>("email");
  const [target, setTarget] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState<"send" | "verify" | null>(null);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetchMyStore()
      .then(async (s) => {
        setStore(s);
        setTarget(s?.phone ?? "");
        const { data } = await supabase.auth.getUser();
        const mail = data.user?.email ?? "";
        setEmail(mail);
        setTarget(mail || s?.phone || "");
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const switchMethod = (m: VerificationMethod) => {
    setMethod(m);
    setTarget(m === "email" ? email : store?.phone ?? "");
    setSent(false);
    setCode("");
    setErr("");
    setMsg("");
  };

  const send = async () => {
    if (!store || busy) return;
    const value = target.trim();
    if (!value) {
      setErr(method === "email" ? "أدخل البريد الإلكتروني." : "أدخل رقم الهاتف.");
      return;
    }
    if (method === "phone" && !/^0[5-7]\d{8}$/.test(value) && !/^\+213[5-7]\d{8}$/.test(value)) {
      setErr("رقم الهاتف غير صحيح (مثال: 0550123456).");
      return;
    }
    setBusy("send");
    setErr("");
    setMsg("");
    try {
      await sendStoreVerificationCode(method, value);
      setSent(true);
      setMsg(
        method === "email"
          ? `أرسلنا كود التفعيل إلى ${value}`
          : `أرسلنا كود التفعيل برسالة نصية إلى ${value}`
      );
    } catch (e) {
      setErr("تعذّر إرسال الكود: " + ((e as { message?: string })?.message ?? ""));
    } finally {
      setBusy(null);
    }
  };

  const verify = async () => {
    if (!store || busy) return;
    if (!/^\d{6}$/.test(code.trim())) {
      setErr("أدخل الكود المكوّن من 6 أرقام.");
      return;
    }
    setBusy("verify");
    setErr("");
    setMsg("");
    try {
      const updated = await verifyStoreCode(store.slug, method, target.trim(), code.trim());
      setStore(updated);
      setMsg("تم تفعيل متجرك بنجاح ✓");
    } catch (e) {
      const detail = (e as { message?: string })?.message ?? "";
      const missing = /does not exist|column/i.test(detail);
      setErr(
        "تعذّر التفعيل: " +
          detail +
          (missing
            ? " — شغّل ملف supabase/migrations/002_store_verification.sql على قاعدة البيانات أولاً."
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

  if (!isUnverified(store)) {
    return (
      <main dir="rtl" className="mx-auto max-w-md p-10 text-center">
        <div className="rounded-3xl border bg-white p-8 shadow-sm">
          <p className="text-4xl">✅</p>
          <h1 className="mt-4 text-2xl font-black text-green-700">متجرك مفعّل</h1>
          <p className="mt-2 text-slate-600">
            الخطوة التالية: رفع وثيقة توثيق المتجر، ثم اختيار باقة الاشتراك.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/documents"
              className="inline-block rounded-xl bg-green-700 px-6 py-3 font-bold text-white"
            >
              توثيق المتجر
            </Link>
            <Link
              href="/subscription"
              className="inline-block rounded-xl border border-slate-300 px-6 py-3 font-bold text-slate-700"
            >
              باقة الاشتراك
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const cls =
    "w-full rounded-xl border border-slate-300 bg-white p-3 text-right outline-none focus:border-green-600";

  return (
    <main dir="rtl" className="mx-auto max-w-md p-5">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-black text-green-700">تفعيل المتجر</h1>
        <Link href="/dashboard" className="text-sm text-slate-500 underline">
          ← لوحة التحكم
        </Link>
      </div>

      <div className="rounded-3xl border bg-white p-6 shadow-sm">
        <p className="text-sm text-slate-500">
          متجر: <span className="font-bold text-slate-800">{store.name}</span>
        </p>
        <p className="mt-2 text-slate-600">
          يُرسَل إليك كود من 6 أرقام على بريدك الإلكتروني أو رقم هاتفك. أدخله لتفعيل المتجر واستقبال الطلبات.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            onClick={() => switchMethod("email")}
            className={
              "rounded-xl border p-2.5 text-sm font-bold " +
              (method === "email"
                ? "border-green-700 bg-green-50 text-green-800"
                : "border-slate-300 text-slate-600")
            }
          >
            البريد الإلكتروني
          </button>
          <button
            onClick={() => switchMethod("phone")}
            className={
              "rounded-xl border p-2.5 text-sm font-bold " +
              (method === "phone"
                ? "border-green-700 bg-green-50 text-green-800"
                : "border-slate-300 text-slate-600")
            }
          >
            رقم الهاتف
          </button>
        </div>

        <input
          className={cls + " mt-4"}
          placeholder={method === "email" ? "البريد الإلكتروني" : "رقم الهاتف: 0550123456"}
          inputMode={method === "email" ? "email" : "tel"}
          dir={method === "email" ? "ltr" : "rtl"}
          value={target}
          onChange={(e) => {
            setTarget(e.target.value);
            setSent(false);
          }}
        />

        <button
          onClick={send}
          disabled={busy !== null}
          className="mt-3 w-full rounded-xl border border-green-700 p-3 font-bold text-green-700 disabled:opacity-40"
        >
          {busy === "send" ? "جاري الإرسال..." : sent ? "إعادة إرسال الكود" : "إرسال الكود"}
        </button>

        {sent && (
          <>
            <input
              className={cls + " mt-4 text-center tracking-widest"}
              placeholder="000000"
              inputMode="numeric"
              maxLength={6}
              dir="ltr"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
            <button
              onClick={verify}
              disabled={busy !== null}
              className="mt-3 w-full rounded-xl bg-green-700 p-3 font-bold text-white disabled:opacity-40"
            >
              {busy === "verify" ? "جاري التفعيل..." : "تفعيل المتجر"}
            </button>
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
