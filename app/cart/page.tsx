"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CART_EVENT,
  cartTotal,
  clearCart,
  getCart,
  removeItem,
  setQty,
  type CartItem,
} from "../lib/cart";
import { createOrder, reserveStock } from "../lib/stores";
import { WILAYAS, communesOf } from "../lib/algeria";
import { supabase } from "../lib/supabase";

export default function CartPage() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [f, setF] = useState({ name: "", phone: "", wilaya: "", commune: "" });
  const [delivery, setDelivery] = useState<"home" | "office">("home");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [doneIds, setDoneIds] = useState<string[]>([]);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [doneDiscount, setDoneDiscount] = useState(0);
  const [doneWarn, setDoneWarn] = useState("");

  useEffect(() => {
    const sync = () => setItems(getCart());
    const id = setTimeout(() => {
      sync();
      setReady(true);
    }, 0);
    window.addEventListener(CART_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      clearTimeout(id);
      window.removeEventListener(CART_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const total = useMemo(() => cartTotal(items), [items]);
  const storesCount = useMemo(
    () => new Set(items.map((i) => i.storeSlug)).size,
    [items]
  );
  const storesInCart = useMemo(() => {
    const map = new Map<string, string>();
    for (const it of items) if (!map.has(it.storeSlug)) map.set(it.storeSlug, it.storeName);
    return Array.from(map.entries());
  }, [items]);

  const cls =
    "w-full rounded-xl border border-slate-300 bg-white p-3 text-right outline-none focus:border-green-600";

  const submit = async () => {
    if (!items.length || busy) return;
    setErr("");
    if (f.name.trim().length < 2) return setErr("أدخل الاسم الكامل.");
    if (!/^0[5-7]\d{8}$/.test(f.phone.trim()))
      return setErr("رقم الهاتف غير صحيح (مثال: 0550123456).");
    if (!f.wilaya) return setErr("اختر الولاية.");
    if (!f.commune) return setErr("اختر البلدية.");

    setBusy(true);
    try {
      const ids: string[] = [];
      const applied = new Set<string>();
      let totalDiscount = 0;
      let stockWarn = "";
      for (const it of items) {
        const id = await createOrder({
          productId: it.productId,
          quantity: it.qty,
          size: it.size,
          color: it.color,
          name: f.name.trim(),
          phone: f.phone.trim(),
          wilaya: f.wilaya,
          commune: f.commune,
          deliveryType: delivery,
        });
        ids.push(id);
        try {
          const st = await reserveStock(id, f.phone.trim(), it.productId);
          if (st?.error && !stockWarn) stockWarn = st.error;
        } catch {}
        const code = (codes[it.storeSlug] ?? "").trim();
        if (code && !applied.has(it.storeSlug)) {
          applied.add(it.storeSlug);
          try {
            const { data: cp } = await supabase.rpc("apply_coupon", {
              p_order_id: id,
              p_phone: f.phone.trim(),
              p_code: code,
            });
            const res = cp as { ok?: boolean; discount?: number } | null;
            if (res?.ok && res.discount) totalDiscount += Number(res.discount);
          } catch {}
        }
      }

      // Best-effort: attach the orders to the logged-in buyer account (needs 005 migration)
      try {
        const { data } = await supabase.auth.getUser();
        const uid = data.user?.id;
        if (uid) {
          for (const id of ids) {
            try {
              await supabase.from("orders").update({ buyer_id: uid }).eq("id", id);
            } catch {}
          }
        }
      } catch {}

      clearCart();
      setDoneDiscount(totalDiscount);
      setDoneWarn(stockWarn);
      setDoneIds(ids);
    } catch (e) {
      console.error(e);
      setErr("تعذّر إرسال بعض الطلبات، حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  };

  if (!ready) return null;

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
            <Link href="/track" className="text-slate-700 hover:text-green-700">
              تتبع طلب
            </Link>
            <Link href="/account" className="text-slate-700 hover:text-green-700">
              حسابي
            </Link>
            <Link href="/market" className="text-green-700 hover:underline">
              ← السوق
            </Link>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-4xl p-5">
        <h1 className="mb-5 text-2xl font-black">سلة الطلبات</h1>

        {doneIds.length > 0 ? (
          <div className="rounded-3xl border bg-white p-8 text-center shadow-sm">
            <p className="text-4xl">✅</p>
            <h2 className="mt-3 text-xl font-black text-green-700">
              تم إرسال {doneIds.length} طلب بنجاح
            </h2>
            <p className="mt-2 text-slate-600">
              احتفظ برقم الطلب لمتابعته، وسيتواصل معك التاجر لتأكيد الطلب.
            </p>
            {doneDiscount > 0 && (
              <p className="mt-2 font-bold text-green-700">
                تم تطبيق خصومات بقيمة {doneDiscount.toLocaleString("ar-DZ")} دج
              </p>
            )}
            {doneWarn && (
              <p className="mt-2 text-sm text-amber-700">تنبيه المخزون: {doneWarn} سيتواصل معك التاجر.</p>
            )}
            <div className="mx-auto mt-4 flex max-w-md flex-col gap-2 text-sm">
              {doneIds.map((id) => (
                <div key={id} className="flex items-center justify-between gap-2 rounded-xl border p-2">
                  <span className="break-all text-xs text-slate-500" dir="ltr">{id}</span>
                  <Link
                    href={`/track?id=${encodeURIComponent(id)}`}
                    className="shrink-0 text-xs font-bold text-green-700 underline"
                  >
                    تتبع الطلب
                  </Link>
                </div>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/account" className="rounded-xl bg-green-700 px-6 py-3 font-bold text-white">
                طلباتي في حسابي
              </Link>
              <Link href="/market" className="rounded-xl border border-slate-300 px-6 py-3 font-bold text-slate-700">
                مواصلة التسوق
              </Link>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-3xl border bg-white p-10 text-center text-slate-500 shadow-sm">
            <p className="text-4xl">🛒</p>
            <p className="mt-3">سلتك فارغة.</p>
            <Link href="/market" className="mt-5 inline-block rounded-xl bg-green-700 px-6 py-3 font-bold text-white">
              تصفّح السوق
            </Link>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3">
              {items.map((it) => (
                <div key={it.key} className="flex items-center gap-3 rounded-2xl border bg-white p-3">
                  {it.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={it.image} alt={it.name} className="h-16 w-16 rounded-xl object-cover" />
                  ) : (
                    <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-slate-200 text-2xl">📦</div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{it.name}</p>
                    <p className="text-xs text-slate-500">
                      <Link href={`/market/${encodeURIComponent(it.storeSlug)}`} className="hover:underline">
                        {it.storeName}
                      </Link>
                      {(it.size || it.color) && " • "}
                      {it.size && `المقاس: ${it.size}`}
                      {it.size && it.color && " • "}
                      {it.color && `اللون: ${it.color}`}
                    </p>
                    <p className="mt-1 text-sm text-green-700">{it.price} دج</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setQty(it.key, it.qty - 1)}
                      className="h-8 w-8 rounded-lg bg-slate-200 text-lg"
                    >
                      −
                    </button>
                    <span className="w-6 text-center font-bold">{it.qty}</span>
                    <button
                      onClick={() => setQty(it.key, it.qty + 1)}
                      className="h-8 w-8 rounded-lg bg-slate-200 text-lg"
                    >
                      +
                    </button>
                  </div>
                  <button
                    onClick={() => removeItem(it.key)}
                    className="text-sm text-red-600"
                  >
                    حذف
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between rounded-2xl border bg-white p-4">
              <div className="text-sm text-slate-500">
                {items.length} منتج من {storesCount} متجر
              </div>
              <div className="text-lg font-black text-green-700">
                المجموع (دون التوصيل): {total.toLocaleString("ar-DZ")} دج
              </div>
            </div>

            <div className="mt-6 rounded-2xl border bg-white p-5">
              <h2 className="mb-4 font-black">معلومات التوصيل</h2>
              <div className="flex flex-col gap-3">
                <input
                  className={cls}
                  placeholder="الاسم واللقب"
                  value={f.name}
                  onChange={(e) => setF({ ...f, name: e.target.value })}
                />
                <input
                  className={cls}
                  placeholder="رقم الهاتف: 0550123456"
                  inputMode="tel"
                  value={f.phone}
                  onChange={(e) => setF({ ...f, phone: e.target.value })}
                />
                <select
                  className={cls}
                  value={f.wilaya}
                  onChange={(e) => setF({ ...f, wilaya: e.target.value, commune: "" })}
                >
                  <option value="">اختر الولاية</option>
                  {WILAYAS.map((w) => (
                    <option key={w.code} value={w.name}>
                      {w.code} - {w.name}
                    </option>
                  ))}
                </select>
                <select
                  className={cls}
                  value={f.commune}
                  disabled={!f.wilaya}
                  onChange={(e) => setF({ ...f, commune: e.target.value })}
                >
                  <option value="">{f.wilaya ? "اختر البلدية" : "اختر الولاية أولاً"}</option>
                  {communesOf(f.wilaya).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <div>
                  <p className="mb-2 text-sm font-bold">مكان التوصيل</p>
                  <label className="mb-1 flex items-center gap-2">
                    <input type="radio" checked={delivery === "home"} onChange={() => setDelivery("home")} />
                    للمنزل
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="radio" checked={delivery === "office"} onChange={() => setDelivery("office")} />
                    للمكتب
                  </label>
                </div>
              </div>

              {storesInCart.length > 0 && (
                <div className="mt-4 rounded-xl border bg-slate-50 p-3">
                  <p className="mb-2 text-sm font-bold">كود الخصم (اختياري)</p>
                  <div className="flex flex-col gap-2">
                    {storesInCart.map(([slug, name]) => (
                      <input
                        key={slug}
                        className={cls}
                        placeholder={`كود خصم متجر ${name}`}
                        dir="ltr"
                        value={codes[slug] ?? ""}
                        onChange={(e) =>
                          setCodes({ ...codes, [slug]: e.target.value.toUpperCase() })
                        }
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    يُطبَّق كوبون كل متجر على أول طلب منه في هذه السلة.
                  </p>
                </div>
              )}

              {err && <p className="mt-3 text-center text-sm text-red-600">{err}</p>}

              <button
                onClick={submit}
                disabled={busy}
                className="mt-5 w-full rounded-xl bg-green-700 p-3 font-bold text-white disabled:opacity-40"
              >
                {busy ? "جاري إرسال الطلبات..." : `تأكيد الطلب (${items.length} منتج)`}
              </button>
              <p className="mt-2 text-center text-xs text-slate-400">
                لكل متجر طلب مستقل عند شراء منتجات من أكثر من تاجر.
              </p>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
