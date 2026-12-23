"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  fetchStore,
  Store,
  isUnverified,
  reviewStatusOf,
  isFeatured,
  isLowStock,
  reserveStock,
  listProducts,
  DbProduct,
  createOrder,
} from "../lib/stores";
import { subscriptionStatus } from "../lib/plans";
import { WILAYAS, communesOf } from "../lib/algeria";
import { addToCart } from "../lib/cart";
import CartButton from "./CartButton";
import { supabase } from "../lib/supabase";

const COLOR_MAP: Record<string, string> = {
  أحمر: "#dc2626", احمر: "#dc2626", red: "#dc2626",
  أزرق: "#2563eb", ازرق: "#2563eb", blue: "#2563eb",
  أخضر: "#16a34a", اخضر: "#16a34a", green: "#16a34a",
  أصفر: "#eab308", اصفر: "#eab308", yellow: "#eab308",
  أسود: "#111827", اسود: "#111827", black: "#111827",
  أبيض: "#ffffff", ابيض: "#ffffff", white: "#ffffff",
  رمادي: "#6b7280", gray: "#6b7280", grey: "#6b7280",
  وردي: "#ec4899", pink: "#ec4899",
  بني: "#78350f", brown: "#78350f",
  برتقالي: "#f97316", orange: "#f97316",
  بنفسجي: "#7c3aed", purple: "#7c3aed",
  بيج: "#d6c3a1", beige: "#d6c3a1",
  كحلي: "#1e3a5f", navy: "#1e3a5f",
};

type Review = {
  rating: number;
  comment: string | null;
  reviewer_name: string | null;
  created_at: string;
};

function Stars({ value }: { value: number }) {
  const n = Math.max(0, Math.min(5, Math.round(value)));
  return (
    <span className="text-amber-500" aria-label={`${n} من 5`}>
      {"★".repeat(n)}
      <span className="text-slate-300">{"★".repeat(5 - n)}</span>
    </span>
  );
}

function Gallery({ photos, name }: { photos: string[]; name: string }) {
  const [active, setActive] = useState(0);
  if (photos.length === 0)
    return (
      <div className="flex h-56 items-center justify-center rounded-xl bg-slate-200 text-5xl">
        📦
      </div>
    );
  return (
    <div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photos[active]} alt={name} className="h-56 w-full rounded-xl object-cover" />
      {photos.length > 1 && (
        <div className="mt-2 flex gap-2 overflow-x-auto">
          {photos.map((u, i) => (
            <button
              key={u}
              onClick={() => setActive(i)}
              className={
                "h-12 w-12 shrink-0 overflow-hidden rounded-md border-2 " +
                (i === active ? "border-green-700" : "border-transparent")
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function OrderModal({
  x,
  storeSlug,
  storeName,
  onClose,
}: {
  x: DbProduct;
  storeSlug: string;
  storeName: string;
  onClose: () => void;
}) {
  const photos = x.images?.length ? x.images : x.image_url ? [x.image_url] : [];
  const [size, setSize] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [f, setF] = useState({ name: "", phone: "", wilaya: "", commune: "" });
  const [delivery, setDelivery] = useState<"home" | "office">("home");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const [coupon, setCoupon] = useState("");
  const [discount, setDiscount] = useState(0);
  const [stockError, setStockError] = useState("");
  const [reviews, setReviews] = useState<Review[]>([]);

  useEffect(() => {
    supabase
      .from("reviews")
      .select("rating,comment,reviewer_name,created_at")
      .eq("store_slug", storeSlug)
      .eq("product_name", x.name)
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        if (data) setReviews(data as Review[]);
      });
  }, [storeSlug, x.name]);

  const needSize = (x.sizes?.length ?? 0) > 0;
  const needColor = (x.colors?.length ?? 0) > 0;
  const total = x.price * qty;
  const cls = "w-full rounded-xl border border-slate-300 bg-white p-3 text-right";

  const outOfStock = x.stock !== null && x.stock !== undefined && x.stock <= 0;
  const maxQty = x.stock !== null && x.stock !== undefined ? Math.min(20, Math.max(1, x.stock)) : 20;

  const addToCartClick = () => {
    setErr("");
    if (outOfStock) return setErr("هذا المنتج غير متوفر حالياً.");
    if (needSize && !size) return setErr("اختر المقاس.");
    if (needColor && !color) return setErr("اختر اللون.");
    addToCart({
      productId: x.id,
      name: x.name,
      price: x.price,
      image: photos[0] ?? null,
      storeSlug,
      storeName,
      size,
      color,
      qty,
    });
    onClose();
  };

  const submit = async () => {
    setErr("");
    if (outOfStock) return setErr("هذا المنتج غير متوفر حالياً.");
    if (needSize && !size) return setErr("اختر المقاس.");
    if (needColor && !color) return setErr("اختر اللون.");
    if (f.name.trim().length < 2) return setErr("أدخل الاسم الكامل.");
    if (!/^0[5-7]\d{8}$/.test(f.phone.trim())) return setErr("رقم الهاتف غير صحيح (مثال: 0550123456).");
    if (!f.wilaya) return setErr("اختر الولاية.");
    if (!f.commune) return setErr("اختر البلدية.");
    setBusy(true);
    try {
      const orderId = await createOrder({
        productId: x.id,
        quantity: qty,
        size,
        color,
        name: f.name.trim(),
        phone: f.phone.trim(),
        wilaya: f.wilaya.trim(),
        commune: f.commune.trim(),
        deliveryType: delivery,
      });
      try {
        const st = await reserveStock(orderId, f.phone.trim(), x.id);
        if (st?.error) setStockError(st.error);
      } catch {}
      if (coupon.trim()) {
        try {
          const { data: cp } = await supabase.rpc("apply_coupon", {
            p_order_id: orderId,
            p_phone: f.phone.trim(),
            p_code: coupon.trim(),
          });
          const res = cp as { ok?: boolean; discount?: number } | null;
          if (res?.ok && res.discount) setDiscount(Number(res.discount));
        } catch {}
      }
      setDone(true);
    } catch (e) {
      console.error(e);
      setErr("تعذّر إرسال الطلب، حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 md:items-center"
      onClick={onClose}
    >
      <div
        dir="rtl"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 md:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl font-black">{x.name}</h2>
          <button onClick={onClose} className="text-2xl text-slate-500">×</button>
        </div>

        {done ? (
          <div className="py-10 text-center">
            <p className="mb-2 text-5xl">✅</p>
            <p className="text-lg font-bold text-green-700">تم استلام طلبك</p>
            {discount > 0 && (
              <p className="mt-2 font-bold text-green-700">
                تم تطبيق خصم: {discount.toLocaleString("ar-DZ")} دج
              </p>
            )}
            {stockError && (
              <p className="mt-2 text-sm text-amber-700">تنبيه المخزون: {stockError}</p>
            )}
            <p className="mt-1 text-slate-500">سيتصل بك البائع قريبًا لتأكيد الطلب.</p>
            <button onClick={onClose} className="mt-6 rounded-xl bg-green-700 px-6 py-3 font-bold text-white">
              إغلاق
            </button>
          </div>
        ) : (
          <>
            <Gallery photos={photos} name={x.name} />
            <p className="my-3 text-2xl font-black text-green-700">{x.price} دج</p>
            {x.stock !== null && x.stock !== undefined && (
              <p className={"mb-2 text-sm font-bold " + (outOfStock ? "text-red-600" : "text-slate-600")}>
                {outOfStock ? "نفد المخزون" : `المتوفر: ${x.stock}`}
              </p>
            )}

            {reviews.length > 0 && (() => {
              const avg = reviews.reduce((a, r) => a + r.rating, 0) / reviews.length;
              return (
                <div className="mb-3 rounded-xl border bg-slate-50 p-3">
                  <p className="flex items-center gap-2 text-sm font-bold">
                    <Stars value={avg} />
                    <span>
                      {avg.toFixed(1)} من 5 ({reviews.length} تقييم)
                    </span>
                  </p>
                  <div className="mt-2 flex max-h-32 flex-col gap-2 overflow-y-auto">
                    {reviews.slice(0, 5).map((r, i) => (
                      <div key={i} className="text-xs">
                        <p className="font-bold">
                          {r.reviewer_name ?? "مشترٍ"} <Stars value={r.rating} />
                        </p>
                        {r.comment && <p className="text-slate-600">{r.comment}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {needColor && (
              <div className="mb-3">
                <p className="mb-2 font-bold">اللون</p>
                <div className="flex flex-wrap gap-2">
                  {x.colors.map((c) => {
                    const hex = COLOR_MAP[c.trim().toLowerCase()];
                    return (
                      <button
                        key={c}
                        onClick={() => setColor(c)}
                        className={
                          "flex items-center gap-2 rounded-full border-2 px-3 py-1 text-sm " +
                          (color === c ? "border-green-700 bg-green-50" : "border-slate-300")
                        }
                      >
                        {hex && (
                          <span
                            className="inline-block h-4 w-4 rounded-full border"
                            style={{ background: hex }}
                          />
                        )}
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {needSize && (
              <div className="mb-3">
                <p className="mb-2 font-bold">المقاس</p>
                <div className="flex flex-wrap gap-2">
                  {x.sizes.map((s) => (
                    <button
                      key={s}
                      onClick={() => setSize(s)}
                      className={
                        "min-w-12 rounded-lg border-2 px-3 py-2 text-sm font-bold " +
                        (size === s ? "border-green-700 bg-green-700 text-white" : "border-slate-300")
                      }
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-col gap-3 rounded-xl border bg-slate-50 p-3">
              <p className="font-bold">املأ الاستمارة للطلب</p>
              <input className={cls} placeholder="الاسم واللقب" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
              <input className={cls} placeholder="رقم الهاتف" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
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
                <option value="">
                  {f.wilaya ? "اختر البلدية" : "اختر الولاية أولاً"}
                </option>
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

            <div className="my-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button onClick={() => setQty(Math.max(1, qty - 1))} className="h-9 w-9 rounded-lg bg-slate-200 text-xl">−</button>
                <span className="w-6 text-center font-bold">{qty}</span>
                <button onClick={() => setQty(Math.min(maxQty, qty + 1))} className="h-9 w-9 rounded-lg bg-slate-200 text-xl">+</button>
              </div>
              <div className="text-left">
                <p className="text-sm text-slate-500">المجموع (دون التوصيل)</p>
                <p className="text-xl font-black text-green-700">{total} دج</p>
              </div>
            </div>

            <input
              className={cls}
              placeholder="كود الخصم (اختياري)"
              value={coupon}
              onChange={(e) => setCoupon(e.target.value.toUpperCase())}
              dir="ltr"
            />

            {err && <p className="mb-2 text-sm text-red-600">{err}</p>}
            <button
              onClick={submit}
              disabled={busy || outOfStock}
              className="w-full rounded-xl bg-green-700 p-3 font-bold text-white disabled:opacity-40"
            >
              {busy ? "جاري الإرسال..." : "اطلب الآن"}
            </button>
            <button
              onClick={addToCartClick}
              disabled={busy || outOfStock}
              className="mt-2 w-full rounded-xl border border-green-700 p-3 font-bold text-green-700 disabled:opacity-40"
            >
              🛒 أضف إلى السلة
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function StoreView({ fromMarket = false }: { fromMarket?: boolean }) {
  const params = useParams<{ slug: string }>();
  const [store, setStore] = useState<Store | null>(null);
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<DbProduct[]>([]);
  const [open, setOpen] = useState<DbProduct | null>(null);

  useEffect(() => {
    const slug = decodeURIComponent(params.slug);
    Promise.all([
      fetchStore(slug).then(setStore).catch(() => {}),
      listProducts(slug).then(setItems).catch(() => {}),
    ]).finally(() => setReady(true));
  }, [params.slug]);

  if (!ready) return null;
  if (!store)
    return (
      <main dir="rtl" className="p-10 text-center">
        المتجر غير موجود.
      </main>
    );

  const expired =
    Boolean(store.subscription_expires_at) && !subscriptionStatus(store).active;
  const pending = isUnverified(store);
  const review = reviewStatusOf(store);
  const closed = expired || pending || review !== "approved";

  return (
    <main dir="rtl" className="mx-auto min-h-screen max-w-3xl bg-slate-50 p-5">
      <div className="mb-4 flex items-center justify-between text-sm">
        <Link href="/market" className="font-bold text-green-700 hover:underline">
          ← السوق
        </Link>
        <div className="flex items-center gap-1">
          {fromMarket && (
            <span className="rounded-lg bg-green-50 px-2 py-1 text-xs font-bold text-green-700">
              من السوق
            </span>
          )}
          <CartButton />
          <Link href="/account" className="rounded-xl px-3 py-2 font-bold text-slate-700 hover:bg-slate-100">
            حسابي
          </Link>
        </div>
      </div>

      <header className="mb-6 rounded-2xl bg-green-700 p-6 text-white">
        <h1 className="text-2xl font-black">{store.name}</h1>
        {store.wilaya && <p className="mt-1 text-green-100">📍 {store.wilaya}</p>}
      </header>

      {pending && (
        <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-center font-bold text-amber-800">
          هذا المتجر قيد التفعيل — لم يُؤكَّد بعد.
        </div>
      )}
      {!pending && review === "pending" && (
        <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-center font-bold text-amber-800">
          هذا المتجر قيد المراجعة من الإدارة.
        </div>
      )}
      {!pending && review === "suspended" && (
        <div className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-center font-bold text-red-700">
          هذا المتجر موقوف حالياً.
        </div>
      )}
      {!pending && review === "rejected" && (
        <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-center font-bold text-amber-800">
          هذا المتجر غير متاح حالياً.
        </div>
      )}
      {!pending && review === "approved" && expired && (
        <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-center font-bold text-amber-800">
          هذا المتجر مغلق مؤقتاً — اشتراك التاجر منتهي.
        </div>
      )}

      {items.length === 0 && (
        <p className="text-center text-slate-500">لا توجد منتجات بعد.</p>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {[...items]
          .sort((a, b) => Number(isFeatured(b)) - Number(isFeatured(a)))
          .map((x) => {
          const thumb = x.images?.[0] ?? x.image_url;
          return (
            <article
              key={x.id}
              onClick={() => {
                if (!closed && !(x.stock !== null && x.stock !== undefined && x.stock <= 0)) setOpen(x);
              }}
              className={
                "overflow-hidden rounded-2xl border bg-white " +
                (closed ? "opacity-60" : "cursor-pointer")
              }
            >
              {thumb ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumb} alt={x.name} className="h-36 w-full object-cover" />
              ) : (
                <div className="flex h-36 items-center justify-center bg-slate-200 text-4xl">📦</div>
              )}
              <div className="p-3">
                {isFeatured(x) && (
                  <span className="mb-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                    ⭐ مميز
                  </span>
                )}
                <h3 className="font-bold">{x.name}</h3>
                <p className="mb-1 text-green-700">{x.price} دج</p>
                {x.stock !== null && x.stock !== undefined && x.stock <= 0 && (
                  <p className="mb-2 text-xs font-bold text-red-600">نفد المخزون</p>
                )}
                {x.stock !== null && x.stock !== undefined && x.stock > 0 && isLowStock(x) && (
                  <p className="mb-2 text-xs font-bold text-amber-700">بقي {x.stock} فقط</p>
                )}
                <span
                  className={
                    "block rounded-lg p-2 text-center text-sm font-bold text-white " +
                    (x.stock !== null && x.stock !== undefined && x.stock <= 0
                      ? "bg-slate-400"
                      : "bg-green-700")
                  }
                >
                  {pending
                    ? "قيد التفعيل"
                    : review !== "approved"
                    ? "المتجر غير متاح"
                    : expired
                    ? "المتجر مغلق مؤقتاً"
                    : x.stock !== null && x.stock !== undefined && x.stock <= 0
                    ? "غير متوفر"
                    : "اطلب الآن"}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      <p className="mt-10 flex items-center justify-center gap-2 text-center text-sm text-slate-400">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" className="h-6 w-6" />
        مدعوم من SEMCHA MARKET
      </p>

      {open && (
        <OrderModal
          x={open}
          storeSlug={store.slug}
          storeName={store.name}
          onClose={() => setOpen(null)}
        />
      )}
    </main>
  );
}
