"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { User } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { deliveryStatusLabel, providerLabel } from "../lib/delivery-providers";

type BuyerOrder = {
  id: string;
  store_slug: string;
  product_name: string;
  quantity: number;
  total: number;
  status: string;
  created_at: string;
  delivery_company?: string | null;
  tracking_number?: string | null;
  delivery_status?: string | null;
};

const STATUS_LABELS: Record<string, string> = {
  new: "جديد",
  confirmed: "مؤكد",
  shipped: "تم الشحن",
  delivered: "تم التسليم",
  cancelled: "ملغى",
};

export default function AccountPage() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authMsg, setAuthMsg] = useState("");

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");

  const [orders, setOrders] = useState<BuyerOrder[]>([]);
  const [ordersErr, setOrdersErr] = useState("");
  const [ordersReady, setOrdersReady] = useState(false);

  const loadBuyerData = useCallback(async (u: User) => {
    setOrdersErr("");
    setOrdersReady(false);
    try {
      const { data: prof, error: profErr } = await supabase
        .from("buyer_profiles")
        .select("full_name,phone")
        .eq("user_id", u.id)
        .maybeSingle();
      if (profErr) {
        // table may not exist before migration 005
      } else if (prof) {
        setFullName(prof.full_name ?? "");
        setPhone(prof.phone ?? "");
      }

      const { data: ords, error: ordErr } = await supabase
        .from("orders")
        .select("id,store_slug,product_name,quantity,total,status,created_at,delivery_company,tracking_number,delivery_status")
        .eq("buyer_id", u.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (ordErr) {
        const msg = ordErr.message ?? "";
        setOrdersErr(
          /does not exist|column/i.test(msg)
            ? "طلبات الحساب تحتاج تشغيل ملف supabase/migrations/005_buyer_account_cart.sql أولاً."
            : "تعذّر تحميل الطلبات: " + msg
        );
      } else {
        setOrders((ords ?? []) as BuyerOrder[]);
      }
    } catch {
      setOrdersErr("تعذّر تحميل بيانات الحساب.");
    } finally {
      setOrdersReady(true);
    }
  }, []);

  useEffect(() => {
    supabase.auth
      .getUser()
      .then(({ data }) => {
        const u = data.user ?? null;
        setUser(u);
        if (u) loadBuyerData(u);
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [loadBuyerData]);

  const signIn = async () => {
    if (authBusy) return;
    setAuthBusy(true);
    setAuthMsg("");
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setAuthBusy(false);
    if (error) {
      setAuthMsg(error.message);
      return;
    }
    const u = data.user ?? null;
    setUser(u);
    if (u) loadBuyerData(u);
  };

  const signUp = async () => {
    if (authBusy) return;
    setAuthBusy(true);
    setAuthMsg("");
    const { data, error } = await supabase.auth.signUp({ email, password });
    setAuthBusy(false);
    if (error) {
      setAuthMsg(error.message);
      return;
    }
    if (data.session && data.user) {
      setUser(data.user);
      loadBuyerData(data.user);
      setAuthMsg("تم إنشاء الحساب");
    } else {
      setAuthMsg("تم إنشاء الحساب — افتح بريدك الإلكتروني لأكيد الحساب ثم سجّل الدخول.");
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setOrders([]);
    setFullName("");
    setPhone("");
  };

  const saveProfile = async () => {
    if (!user || profileBusy) return;
    setProfileBusy(true);
    setProfileMsg("");
    const { error } = await supabase
      .from("buyer_profiles")
      .upsert({ user_id: user.id, full_name: fullName.trim(), phone: phone.trim() });
    setProfileBusy(false);
    if (error) {
      const msg = error.message ?? "";
      setProfileMsg(
        /does not exist|relation/i.test(msg)
          ? "شغّل ملف supabase/migrations/005_buyer_account_cart.sql أولاً."
          : "تعذّر الحفظ: " + msg
      );
      return;
    }
    setProfileMsg("تم حفظ البيانات ✓");
  };

  const cls =
    "w-full rounded-xl border border-slate-300 bg-white p-3 text-right outline-none focus:border-green-600";

  return (
    <main dir="rtl" className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link href="/market" className="flex items-center gap-2 text-xl font-black text-green-700">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="h-9 w-9" />
            SEMCHA MARKET
          </Link>
          <nav className="flex items-center gap-3 text-sm font-bold">
            <Link href="/track" className="text-slate-700 hover:text-green-700">
              تتبع طلب
            </Link>
            <Link href="/cart" className="text-slate-700 hover:text-green-700">
              السلة
            </Link>
            <Link href="/market" className="text-green-700 hover:underline">
              ← السوق
            </Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-3xl p-5">
        {checking ? null : !user ? (
          <div className="rounded-3xl border bg-white p-8 shadow-sm">
            <h1 className="text-2xl font-black text-green-700">حسابي</h1>
            <p className="mt-2 text-slate-600">
              سجّل الدخول أو أنشئ حساب مشتري لمتابعة طلباتك وحفظ بياناتك.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <input
                className={cls}
                placeholder="البريد الإلكتروني"
                dir="ltr"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <input
                className={cls}
                placeholder="كلمة المرور"
                dir="ltr"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={signIn}
                  disabled={authBusy}
                  className="flex-1 rounded-xl bg-green-700 p-3 font-bold text-white disabled:opacity-40"
                >
                  دخول
                </button>
                <button
                  onClick={signUp}
                  disabled={authBusy}
                  className="flex-1 rounded-xl border border-green-700 p-3 font-bold text-green-700 disabled:opacity-40"
                >
                  إنشاء حساب
                </button>
              </div>
              {authMsg && <p className="text-center text-sm text-red-600">{authMsg}</p>}
            </div>
          </div>
        ) : (
          <>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-black text-green-700">حسابي</h1>
                <p className="text-sm text-slate-500" dir="ltr">{user.email}</p>
              </div>
              <button
                onClick={signOut}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700"
              >
                تسجيل الخروج
              </button>
            </div>

            <div className="rounded-3xl border bg-white p-6 shadow-sm">
              <h2 className="mb-4 font-black">معلوماتي</h2>
              <div className="flex flex-col gap-3">
                <input
                  className={cls}
                  placeholder="الاسم واللقب"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
                <input
                  className={cls}
                  placeholder="رقم الهاتف: 0550123456"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <button
                  onClick={saveProfile}
                  disabled={profileBusy}
                  className="rounded-xl bg-green-700 p-3 font-bold text-white disabled:opacity-40"
                >
                  {profileBusy ? "جاري الحفظ..." : "حفظ المعلومات"}
                </button>
                {profileMsg && (
                  <p className="text-center text-sm text-slate-600">{profileMsg}</p>
                )}
              </div>
            </div>

            <div className="mt-6 rounded-3xl border bg-white p-6 shadow-sm">
              <h2 className="mb-4 font-black">طلباتي ({orders.length})</h2>
              {!ordersReady ? (
                <p className="text-sm text-slate-500">جاري التحميل...</p>
              ) : ordersErr ? (
                <p className="text-sm text-red-600">{ordersErr}</p>
              ) : orders.length === 0 ? (
                <p className="text-sm text-slate-500">لا توجد طلبات مرتبطة بحسابك بعد.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {orders.map((o) => (
                    <div key={o.id} className="rounded-xl border p-3 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold">
                            {o.product_name} × {o.quantity}
                          </p>
                          <p className="text-xs text-slate-500">
                            <Link
                              href={`/market/${encodeURIComponent(o.store_slug)}`}
                              className="hover:underline"
                            >
                              {o.store_slug}
                            </Link>{" "}
                            • {new Date(o.created_at).toLocaleDateString("ar-DZ")}
                          </p>
                          {o.tracking_number && (
                            <p className="text-xs text-slate-600">
                              🚚 {providerLabel(o.delivery_company)} —{" "}
                              <span dir="ltr">{o.tracking_number}</span>
                              {o.delivery_status ? ` • ${deliveryStatusLabel(o.delivery_status)}` : ""}
                            </p>
                          )}
                        </div>
                        <div className="text-left">
                          <p className="font-black text-green-700">{o.total} دج</p>
                          <p className="text-xs text-slate-500">
                            {STATUS_LABELS[o.status] ?? o.status}
                          </p>
                          <Link
                            href={`/track?id=${encodeURIComponent(o.id)}`}
                            className="mt-1 inline-block text-xs font-bold text-green-700 underline"
                          >
                            تتبع الطلب
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
