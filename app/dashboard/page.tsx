"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  uploadImage,
  fetchMyStore,
  Store,
  listProducts,
  addProduct,
  removeProduct,
  DbProduct,
  listOrders,
  setOrderStatus,
  isFeatured,
  isLowStock,
  setProductFeatured,
  setProductStock,
  DbOrder,
} from "../lib/stores";
import { subscriptionStatus } from "../lib/plans";

type Coupon = {
  id: string;
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  min_total: number;
  usage_limit: number | null;
  used_count: number;
  active: boolean;
  expires_at: string | null;
  created_at: string;
};
import { buildStatement, commissionRateOf } from "../lib/statement";
import { parseProductsFile } from "../lib/import-products";
import { supabase } from "../lib/supabase";
import { isUnverified, reviewStatusOf, isAdmin } from "../lib/stores";
import { WILAYAS } from "../lib/algeria";
import {
  DELIVERY_PROVIDERS,
  callDelivery,
  deliveryStatusLabel,
  getStoreDelivery,
  providerInfo,
  providerLabel,
  saveStoreDelivery,
  type DeliveryCommune,
  type DeliveryDesk,
  type StoreDelivery,
} from "../lib/delivery";

const MAX_IMAGES = 5;

function parseList(s: string): string[] {
  const parts = s
    .split(/[,،\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
  return Array.from(new Set(parts));
}

function resizeImage(file: File, maxW = 600): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read"));
    reader.onload = () => {
      const im = new Image();
      im.onerror = () => reject(new Error("img"));
      im.onload = () => {
        const scale = Math.min(1, maxW / im.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(im.width * scale);
        canvas.height = Math.round(im.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("ctx"));
        ctx.drawImage(im, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.7));
      };
      im.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export default function Dashboard() {
  const [store, setStore] = useState<Store | null>(null);
  const [ready, setReady] = useState(false);
  const [p, setP] = useState({ name: "", price: "", sizes: "", colors: "", stock: "" });
  const [stockEdit, setStockEdit] = useState<Record<string, string>>({});
  const [imgs, setImgs] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState("");
  const [items, setItems] = useState<DbProduct[]>([]);
  const [orders, setOrders] = useState<DbOrder[]>([]);
  const [admin, setAdmin] = useState(false);
  const [chatOrder, setChatOrder] = useState<string | null>(null);
  const [chatMsgs, setChatMsgs] = useState<
    Record<string, { id: string; sender: string; body: string; created_at: string }[]>
  >({});
  const [chatText, setChatText] = useState<Record<string, string>>({});
  const [chatBusy, setChatBusy] = useState<string | null>(null);
  const [chatErr, setChatErr] = useState("");
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [couponForm, setCouponForm] = useState({
    code: "",
    type: "percent" as "percent" | "fixed",
    value: "",
    min: "",
    limit: "",
    expires: "",
  });
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponMsg, setCouponMsg] = useState("");
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState("");
  const [issues, setIssues] = useState<
    {
      id: string;
      product_name: string | null;
      kind: string;
      reason: string;
      description: string | null;
      images: string[];
      status: string;
      resolution_note: string | null;
      created_at: string;
    }[]
  >([]);

  const [deliveryCfg, setDeliveryCfg] = useState<StoreDelivery | null>(null);
  const [deliveryLoaded, setDeliveryLoaded] = useState(false);
  const [deliveryMissing, setDeliveryMissing] = useState(false);
  const [deliveryErr, setDeliveryErr] = useState("");
  const [deliveryMsg, setDeliveryMsg] = useState("");
  const [deliveryBusy, setDeliveryBusy] = useState<string | null>(null);
  const [deliveryForm, setDeliveryForm] = useState<{
    provider: string;
    credentials: Record<string, string>;
    from_wilaya: string;
  }>({ provider: "yalidine", credentials: {}, from_wilaya: "" });

  const [shipOpen, setShipOpen] = useState<string | null>(null);
  const [shipBusy, setShipBusy] = useState<string | null>(null);
  const [shipErr, setShipErr] = useState<Record<string, string>>({});
  const [shipMsg, setShipMsg] = useState<Record<string, string>>({});
  const [shipAddr, setShipAddr] = useState<Record<string, string>>({});
  const [shipCommune, setShipCommune] = useState<Record<string, string>>({});
  const [shipDesk, setShipDesk] = useState<Record<string, string>>({});
  const [shipCommunes, setShipCommunes] = useState<Record<string, DeliveryCommune[]>>({});
  const [shipDesks, setShipDesks] = useState<Record<string, DeliveryDesk[]>>({});
  const [shipCompany, setShipCompany] = useState<Record<string, string>>({});
  const [shipTracking, setShipTracking] = useState<Record<string, string>>({});

  useEffect(() => {
    isAdmin().then(setAdmin).catch(() => {});
    fetchMyStore().then((s) => {
      setStore(s);
      if (s) {
        listProducts(s.slug).then(setItems).catch(() => {});
        listOrders(s.slug).then(setOrders).catch(() => {});
        supabase
          .from("order_issues")
          .select("*")
          .eq("store_slug", s.slug)
          .order("created_at", { ascending: false })
          .then(({ data }) => {
            if (data) setIssues(data as typeof issues);
          });
        supabase
          .from("coupons")
          .select("*")
          .eq("store_slug", s.slug)
          .order("created_at", { ascending: false })
          .then(({ data }) => {
            if (data) setCoupons(data as Coupon[]);
          });
        getStoreDelivery(s.slug)
          .then((d) => {
            setDeliveryCfg(d);
            if (d) {
              setDeliveryForm({
                provider: d.provider,
                credentials: d.credentials ?? {},
                from_wilaya: d.from_wilaya ? String(d.from_wilaya) : "",
              });
            }
          })
          .catch((e) => {
            const msg = (e as { message?: string })?.message ?? "";
            if (/relation|does not exist|schema/i.test(msg)) {
              setDeliveryMissing(true);
              setDeliveryErr("ربط شركة التوصيل يحتاج تشغيل ملف supabase/migrations/013_delivery.sql أولاً.");
            } else {
              setDeliveryErr("تعذّر تحميل إعدادات التوصيل: " + msg);
            }
          })
          .finally(() => setDeliveryLoaded(true));
      }
      setReady(true);
    });
  }, []);

  const openChat = async (orderId: string) => {
    if (chatOrder === orderId) {
      setChatOrder(null);
      return;
    }
    setChatOrder(orderId);
    setChatErr("");
    try {
      const { data, error } = await supabase
        .from("order_messages")
        .select("id,sender,body,created_at")
        .eq("order_id", orderId)
        .order("created_at");
      if (error) {
        const msg = error.message ?? "";
        setChatErr(
          /does not exist|relation/i.test(msg)
            ? "المراسلة تحتاج تشغيل ملف supabase/migrations/009_order_messages.sql أولاً."
            : "تعذّر تحميل الرسائل: " + msg
        );
        return;
      }
      setChatMsgs((m) => ({ ...m, [orderId]: (data ?? []) as (typeof chatMsgs)[string] }));
    } catch {}
  };

  const sendChat = async (orderId: string) => {
    if (chatBusy || !store) return;
    const body = (chatText[orderId] ?? "").trim();
    if (!body) return;
    setChatBusy(orderId);
    setChatErr("");
    try {
      const { error } = await supabase.from("order_messages").insert({
        order_id: orderId,
        store_slug: store.slug,
        sender: "merchant",
        body,
      });
      if (error) {
        setChatErr("تعذّر إرسال الرسالة: " + (error.message ?? ""));
        return;
      }
      setChatText((t) => ({ ...t, [orderId]: "" }));
      const { data } = await supabase
        .from("order_messages")
        .select("id,sender,body,created_at")
        .eq("order_id", orderId)
        .order("created_at");
      setChatMsgs((m) => ({ ...m, [orderId]: (data ?? []) as (typeof chatMsgs)[string] }));
    } catch {
      setChatErr("تعذّر إرسال الرسالة، حاول مرة أخرى.");
    } finally {
      setChatBusy(null);
    }
  };

  const reloadCoupons = async (slug: string) => {
    const { data } = await supabase
      .from("coupons")
      .select("*")
      .eq("store_slug", slug)
      .order("created_at", { ascending: false });
    if (data) setCoupons(data as Coupon[]);
  };

  const addCoupon = async () => {
    if (couponBusy || !store) return;
    setCouponMsg("");
    const code = couponForm.code.trim().toUpperCase();
    const value = parseFloat(couponForm.value.replace(",", "."));
    if (code.length < 3) return setCouponMsg("أدخل كوداً من 3 أحرف على الأقل.");
    if (!Number.isFinite(value) || value <= 0) return setCouponMsg("أدخل قيمة خصم صحيحة.");
    if (couponForm.type === "percent" && value > 100) return setCouponMsg("النسبة لا تتجاوز 100%.");
    setCouponBusy(true);
    try {
      const min = parseFloat(couponForm.min.replace(",", "."));
      const limit = parseInt(couponForm.limit, 10);
      const { error } = await supabase.from("coupons").insert({
        store_slug: store.slug,
        code,
        discount_type: couponForm.type,
        discount_value: value,
        min_total: Number.isFinite(min) && min > 0 ? min : 0,
        usage_limit: Number.isFinite(limit) && limit > 0 ? limit : null,
        expires_at: couponForm.expires ? new Date(couponForm.expires + "T23:59:59").toISOString() : null,
      });
      if (error) {
        const msg = error.message ?? "";
        setCouponMsg(
          /relation|does not exist/i.test(msg)
            ? "الكوبونات تحتاج تشغيل ملف supabase/migrations/010_coupons.sql أولاً."
            : /duplicate|unique/i.test(msg)
            ? "هذا الكود موجود مسبقاً."
            : "تعذّر إنشاء الكوبون: " + msg
        );
        return;
      }
      setCouponForm({ code: "", type: "percent", value: "", min: "", limit: "", expires: "" });
      await reloadCoupons(store.slug);
      setCouponMsg("تم إنشاء الكوبون ✓");
    } catch {
      setCouponMsg("تعذّر إنشاء الكوبون.");
    } finally {
      setCouponBusy(false);
    }
  };

  const toggleCoupon = async (c: Coupon) => {
    await supabase.from("coupons").update({ active: !c.active }).eq("id", c.id);
    if (store) await reloadCoupons(store.slug);
  };

  const deleteCoupon = async (c: Coupon) => {
    await supabase.from("coupons").delete().eq("id", c.id);
    if (store) await reloadCoupons(store.slug);
  };

  const importExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !store) return;
    setImporting(true);
    setImportMsg("");
    try {
      const { ok, errors } = await parseProductsFile(file);
      let done = 0;
      const failed = [...errors];
      for (const row of ok) {
        try {
          await addProduct(store.slug, {
            name: row.name,
            price: row.price,
            images: row.images,
            sizes: row.sizes,
            colors: row.colors,
            stock: row.stock,
          });
          done += 1;
        } catch {
          failed.push({ row: 0, message: `تعذّر حفظ المنتج: ${row.name}` });
        }
      }
      setItems(await listProducts(store.slug));
      setImportMsg(
        `تم استيراد ${done} منتج بنجاح` +
          (failed.length
            ? ` — وتعذّر ${failed.length} صف` +
              (failed.length <= 5
                ? ": " + failed.map((f) => `${f.row ? `صف ${f.row}: ` : ""}${f.message}`).join("؛ ")
                : ".")
            : ".")
      );
    } catch (err) {
      setImportMsg("تعذّر قراءة الملف: " + ((err as { message?: string })?.message ?? ""));
    } finally {
      setImporting(false);
    }
  };

  const saveDelivery = async () => {
    if (!store || deliveryBusy) return;
    setDeliveryMsg("");
    setDeliveryErr("");
    const info = providerInfo(deliveryForm.provider);
    if (!info) return setDeliveryErr("اختر شركة توصيل.");
    const creds: Record<string, string> = {};
    for (const f of info.fields) {
      const v = (deliveryForm.credentials[f.key] ?? "").trim();
      if (!v) return setDeliveryErr(`أدخل ${f.label}.`);
      creds[f.key] = v;
    }
    const fromWilaya = deliveryForm.from_wilaya ? parseInt(deliveryForm.from_wilaya, 10) : null;
    if (info.needsOriginWilaya && !fromWilaya) return setDeliveryErr("اختر ولاية انطلاق الطرود.");
    setDeliveryBusy("save");
    try {
      const saved = await saveStoreDelivery({
        store_slug: store.slug,
        provider: deliveryForm.provider,
        credentials: creds,
        from_wilaya: fromWilaya,
        enabled: true,
      });
      setDeliveryCfg(saved);
      setDeliveryMsg("تم حفظ إعدادات التوصيل ✓");
    } catch (e) {
      const msg = (e as { message?: string })?.message ?? "";
      setDeliveryErr(
        /relation|does not exist/i.test(msg)
          ? "ربط شركة التوصيل يحتاج تشغيل ملف supabase/migrations/013_delivery.sql أولاً."
          : "تعذّر حفظ الإعدادات: " + msg
      );
    } finally {
      setDeliveryBusy(null);
    }
  };

  const testDelivery = async () => {
    if (deliveryBusy) return;
    setDeliveryMsg("");
    setDeliveryErr("");
    const info = providerInfo(deliveryForm.provider);
    if (!info || !info.integrated) return setDeliveryErr("اختر شركة توصيل مدعومة.");
    setDeliveryBusy("test");
    const res = await callDelivery<{ rate?: { deliveryFee?: number } }>({
      action: "test",
      provider: deliveryForm.provider,
      credentials: deliveryForm.credentials,
      fromWilaya: deliveryForm.from_wilaya ? parseInt(deliveryForm.from_wilaya, 10) : 16,
    });
    setDeliveryBusy(null);
    if (res.ok) {
      const fee = res.data?.rate?.deliveryFee;
      setDeliveryMsg(
        "الاتصال ناجح ✓" + (typeof fee === "number" ? ` — أجرة التوصيل داخل الولاية: ${fee} دج` : "")
      );
    } else {
      setDeliveryErr(res.error ?? "فشل الاختبار.");
    }
  };

  const openShipping = async (o: DbOrder) => {
    if (shipOpen === o.id) {
      setShipOpen(null);
      return;
    }
    setShipOpen(o.id);
    setShipErr((m) => ({ ...m, [o.id]: "" }));
    setShipMsg((m) => ({ ...m, [o.id]: "" }));
    const cfg = deliveryCfg;
    if (!cfg || !providerInfo(cfg.provider)?.integrated) return;
    const w = WILAYAS.find((x) => x.name === o.wilaya);
    const code = w ? parseInt(w.code, 10) : NaN;
    if (!Number.isFinite(code)) {
      setShipErr((m) => ({ ...m, [o.id]: "ولاية الطلب غير معروفة." }));
      return;
    }
    if (!shipCommunes[o.id]) {
      const res = await callDelivery<DeliveryCommune[]>({ action: "communes", wilayaCode: code });
      if (res.ok && Array.isArray(res.data)) {
        const list = res.data as DeliveryCommune[];
        setShipCommunes((m) => ({ ...m, [o.id]: list }));
        const wanted = (o.commune ?? "").trim();
        const match = list.find(
          (c) => c.nameAr?.trim() === wanted || c.nameFr?.trim() === wanted
        );
        if (match) setShipCommune((m) => ({ ...m, [o.id]: match.nameFr }));
      } else if (!res.ok) {
        setShipErr((m) => ({ ...m, [o.id]: res.error ?? "تعذّر جلب البلديات." }));
      }
    }
    if (o.delivery_type === "office" && !shipDesks[o.id]) {
      const res = await callDelivery<DeliveryDesk[]>({ action: "desks", orderId: o.id });
      if (res.ok && Array.isArray(res.data)) {
        setShipDesks((m) => ({ ...m, [o.id]: res.data as DeliveryDesk[] }));
      } else if (!res.ok) {
        setShipErr((m) => ({ ...m, [o.id]: res.error ?? "تعذّر جلب مراكز الاستلام." }));
      }
    }
  };

  const createShipment = async (o: DbOrder) => {
    if (!store || shipBusy) return;
    setShipErr((m) => ({ ...m, [o.id]: "" }));
    setShipMsg((m) => ({ ...m, [o.id]: "" }));
    setShipBusy(o.id);
    const res = await callDelivery<{ order?: DbOrder }>({
      action: "create",
      orderId: o.id,
      communeName: shipCommune[o.id] ?? o.commune ?? "",
      addressLine: shipAddr[o.id] ?? "",
      stopDeskId: shipDesk[o.id] ?? "",
    });
    setShipBusy(null);
    if (!res.ok) {
      setShipErr((m) => ({ ...m, [o.id]: res.error ?? "تعذّر إنشاء الطرد." }));
      return;
    }
    setOrders(await listOrders(store.slug));
    setShipMsg((m) => ({
      ...m,
      [o.id]: "تم إنشاء الطرد ✓ رقم التتبع: " + (res.data?.order?.tracking_number ?? ""),
    }));
  };

  const refreshDelivery = async (o: DbOrder) => {
    if (!store || shipBusy) return;
    setShipErr((m) => ({ ...m, [o.id]: "" }));
    setShipMsg((m) => ({ ...m, [o.id]: "" }));
    setShipBusy(o.id);
    const res = await callDelivery<{ status?: string }>({ action: "track", orderId: o.id });
    setShipBusy(null);
    if (!res.ok) {
      setShipErr((m) => ({ ...m, [o.id]: res.error ?? "تعذّر تحديث الحالة." }));
      return;
    }
    setOrders(await listOrders(store.slug));
    setShipMsg((m) => ({ ...m, [o.id]: "حالة الطرد: " + deliveryStatusLabel(res.data?.status) }));
  };

  const saveManualTracking = async (o: DbOrder) => {
    if (!store || shipBusy) return;
    setShipErr((m) => ({ ...m, [o.id]: "" }));
    setShipMsg((m) => ({ ...m, [o.id]: "" }));
    const tracking = (shipTracking[o.id] ?? "").trim();
    if (!tracking) {
      setShipErr((m) => ({ ...m, [o.id]: "أدخل رقم التتبع." }));
      return;
    }
    setShipBusy(o.id);
    const patch: Record<string, unknown> = {
      delivery_company: (shipCompany[o.id] ?? "").trim() || "manual",
      tracking_number: tracking,
      delivery_status: o.delivery_status ?? "created",
      shipped_at: new Date().toISOString(),
    };
    if (o.status === "new" || o.status === "confirmed") patch.status = "shipped";
    const { error } = await supabase.from("orders").update(patch).eq("id", o.id);
    setShipBusy(null);
    if (error) {
      setShipErr((m) => ({ ...m, [o.id]: "تعذّر حفظ رقم التتبع: " + error.message }));
      return;
    }
    setOrders(await listOrders(store.slug));
  };

  if (!ready) return null;
  if (!store)
    return (
      <main dir="rtl" className="p-10 text-center">
        <p className="mb-4">لا يوجد متجر بعد.</p>
        <Link href="/#register" className="rounded-xl bg-green-700 px-6 py-3 text-white">
          افتح متجرك
        </Link>
      </main>
    );

  const pickFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;

    const room = MAX_IMAGES - imgs.length;
    if (room <= 0) {
      setErr(`الحد الأقصى ${MAX_IMAGES} صور لكل منتج.`);
      return;
    }

    setErr("");
    setUploading(true);
    try {
      for (const file of files.slice(0, room)) {
        const data = await resizeImage(file);
        const blob = await (await fetch(data)).blob();
        const url = await uploadImage(blob);
        setImgs((old) => [...old, url]);
      }
      if (files.length > room) {
        setErr(`الحد الأقصى ${MAX_IMAGES} صور، تم رفع ${room} فقط.`);
      }
    } catch {
      setErr("تعذّر رفع بعض الصور، جرّب صورًا أخرى.");
    } finally {
      setUploading(false);
    }
  };

  const add = async () => {
    const price = parseFloat(p.price);
    if (!p.name.trim() || isNaN(price) || !store || uploading) return;
    let stock: number | undefined;
    if (p.stock.trim() !== "") {
      const n = parseInt(p.stock.trim(), 10);
      if (!Number.isFinite(n) || n < 0) {
        setErr("المخزون يجب أن يكون رقماً صحيحاً (أو اتركه فارغاً لغير محدود).");
        return;
      }
      stock = n;
    }
    try {
      await addProduct(store.slug, {
        name: p.name.trim(),
        price,
        images: imgs,
        sizes: parseList(p.sizes),
        colors: parseList(p.colors),
        stock,
      });
      setItems(await listProducts(store.slug));
      setP({ name: "", price: "", sizes: "", colors: "", stock: "" });
      setImgs([]);
      setErr("");
    } catch (e) {
      console.error(e);
      const m = (e as { message?: string })?.message ?? "";
      setErr(
        /column|does not exist/i.test(m)
          ? "المخزون يحتاج تشغيل ملف supabase/migrations/012_stock.sql أولاً: " + m
          : "تعذّر حفظ المنتج: " + m
      );
    }
  };

  const link =
    (typeof window !== "undefined" ? window.location.origin : "") +
    "/store/" +
    encodeURIComponent(store.slug);
  const cls = "w-full rounded-xl border border-slate-300 bg-white p-3 text-right";

  return (
    <main dir="rtl" className="mx-auto max-w-2xl p-5">
      <h1 className="text-2xl font-black text-green-700">🌱 {store.name}</h1>
      <p className="text-slate-500">مرحباً {store.owner}</p>
      {admin && (
        <a
          href="/admin"
          className="mt-2 inline-block rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-bold text-white"
        >
          لوحة الإدارة
        </a>
      )}

      {isUnverified(store) && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
          <div>
            <p className="font-bold text-amber-800">متجرك غير مفعّل بعد</p>
            <p className="text-sm text-amber-700">
              أدخل كود التفعيل المُرسل إلى بريدك الإلكتروني أو رقم هاتفك.
            </p>
          </div>
          <Link
            href="/verify"
            className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-bold text-white"
          >
            تفعيل المتجر
          </Link>
        </div>
      )}

      {(() => {
        const status = reviewStatusOf(store);
        if (status === "approved") return null;
        return (
          <div
            className={
              "mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 " +
              (status === "pending"
                ? "border-amber-300 bg-amber-50"
                : "border-red-300 bg-red-50")
            }
          >
            <div>
              <p className={"font-bold " + (status === "pending" ? "text-amber-800" : "text-red-700")}>
                {status === "pending"
                  ? "توثيق المتجر قيد المراجعة"
                  : status === "rejected"
                  ? "توثيق المتجر مرفوض"
                  : "متجرك موقوف"}
              </p>
              <p className="text-sm text-slate-600">
                {status === "pending"
                  ? store.document_url
                    ? "أُرسلت وثيقتك وتنتظر موافقة الإدارة."
                    : "ارفع وثيقة التوثيق (السجل التجاري أو بطاقة الحرفي أو المقاول الذاتي)."
                  : store.review_note
                  ? `ملاحظة الإدارة: ${store.review_note}`
                  : status === "rejected"
                  ? "راجع الإدارة وأعد رفع وثيقة صحيحة."
                  : "تواصل مع الإدارة."}
              </p>
            </div>
            <a
              href="/documents"
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-bold text-white"
            >
              {store.document_url ? "توثيق المتجر" : "رفع الوثيقة"}
            </a>
          </div>
        );
      })()}

      {(() => {
        const sub = subscriptionStatus(store);
        return (
          <div className="my-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4">
            <div>
              <p className="text-sm text-slate-500">اشتراك متجرك</p>
              {sub.active ? (
                <>
                  <p className="font-bold text-green-700">
                    مفعّل — {sub.plan?.name ?? "باقة"}
                  </p>
                  <p className="text-xs text-slate-500">
                    ينتهي في {new Date(sub.expiresAt ?? "").toLocaleDateString("ar-DZ")} — متبقٍ{" "}
                    {sub.daysLeft} يوماً
                  </p>
                </>
              ) : sub.expiresAt ? (
                <p className="font-bold text-red-600">
                  منتهي — انتهى في {new Date(sub.expiresAt).toLocaleDateString("ar-DZ")}
                </p>
              ) : (
                <p className="font-bold text-slate-700">غير مفعّل</p>
              )}
            </div>
            <a
              href="/subscription"
              className="rounded-lg bg-green-700 px-4 py-2 text-sm font-bold text-white"
            >
              {sub.active ? "إدارة الاشتراك" : "تفعيل الاشتراك"}
            </a>
          </div>
        );
      })()}

      {(() => {
        const st = buildStatement(orders, commissionRateOf(store));
        return (
          <div className="my-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4">
            <div>
              <p className="text-sm text-slate-500">كشف الحساب</p>
              <p className="font-bold text-green-700">
                صافي مستحق: {st.netTotal.toLocaleString("ar-DZ")} دج
              </p>
              <p className="text-xs text-slate-500">
                مبيعات مسلّمة: {st.deliveredGoods.toLocaleString("ar-DZ")} دج • العمولة ({st.rate}%):{" "}
                {st.commissionTotal.toLocaleString("ar-DZ")} دج
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href="/stats"
                className="rounded-lg border border-green-700 px-4 py-2 text-sm font-bold text-green-700"
              >
                إحصائيات المتجر
              </a>
              <a
                href="/statement"
                className="rounded-lg bg-green-700 px-4 py-2 text-sm font-bold text-white"
              >
                كشف الحساب
              </a>
            </div>
          </div>
        );
      })()}

      <div className="my-5 rounded-xl border bg-white p-4">
        <p className="mb-1 font-bold">🚚 شركة التوصيل</p>
        <p className="mb-3 text-xs text-slate-500">
          اربط حساب متجرك لدى شركة التوصيل لإنشاء الطرود واستلام رقم التتبع من الطلبات مباشرة.
        </p>
        {!deliveryLoaded ? (
          <p className="text-sm text-slate-400">جاري التحميل...</p>
        ) : deliveryMissing ? (
          <p className="text-sm text-red-600">{deliveryErr}</p>
        ) : (
          <div className="flex flex-col gap-2 text-sm">
            <label>
              <span className="mb-1 block font-bold">الشركة</span>
              <select
                className={cls}
                value={deliveryForm.provider}
                onChange={(e) =>
                  setDeliveryForm({ ...deliveryForm, provider: e.target.value, credentials: {} })
                }
              >
                {DELIVERY_PROVIDERS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            {(providerInfo(deliveryForm.provider)?.fields ?? []).map((f) => (
              <label key={f.key}>
                <span className="mb-1 block font-bold">{f.label}</span>
                <input
                  className={cls}
                  dir="ltr"
                  type={f.secret ? "password" : "text"}
                  placeholder={f.placeholder ?? ""}
                  value={deliveryForm.credentials[f.key] ?? ""}
                  onChange={(e) =>
                    setDeliveryForm({
                      ...deliveryForm,
                      credentials: { ...deliveryForm.credentials, [f.key]: e.target.value },
                    })
                  }
                />
              </label>
            ))}
            {providerInfo(deliveryForm.provider)?.needsOriginWilaya && (
              <label>
                <span className="mb-1 block font-bold">ولاية انطلاق الطرود</span>
                <select
                  className={cls}
                  value={deliveryForm.from_wilaya}
                  onChange={(e) =>
                    setDeliveryForm({ ...deliveryForm, from_wilaya: e.target.value })
                  }
                >
                  <option value="">اختر الولاية</option>
                  {WILAYAS.map((w) => (
                    <option key={w.code} value={w.code}>
                      {w.code} - {w.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {deliveryMsg && <p className="text-sm text-green-700">{deliveryMsg}</p>}
            {deliveryErr && <p className="text-sm text-red-600">{deliveryErr}</p>}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={saveDelivery}
                disabled={deliveryBusy !== null}
                className="rounded-lg bg-green-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
              >
                {deliveryBusy === "save" ? "جاري الحفظ..." : "حفظ إعدادات التوصيل"}
              </button>
              {providerInfo(deliveryForm.provider)?.integrated && (
                <button
                  onClick={testDelivery}
                  disabled={deliveryBusy !== null}
                  className="rounded-lg border border-green-700 px-4 py-2 text-sm font-bold text-green-700 disabled:opacity-40"
                >
                  {deliveryBusy === "test" ? "جاري الاختبار..." : "اختبار الاتصال"}
                </button>
              )}
            </div>
            <p className="text-xs text-slate-400">
              {deliveryCfg
                ? `الشركة المرتبطة حاليًا: ${providerLabel(deliveryCfg.provider)}`
                : "لم تُربط شركة توصيل بعد."}
            </p>
          </div>
        )}
      </div>

      {(() => {
        const low = items.filter((x) => isLowStock(x));
        if (low.length === 0) return null;
        return (
          <div className="my-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">
            <p className="font-bold">
              ⚠️ تنبيه المخزون: {low.length} منتج قارب على النفاد أو نفد
            </p>
            <p className="mt-1">
              {low.map((x) => `${x.name} (${x.stock === 0 ? "نفد" : `بقي ${x.stock}`})`).join("، ")}
            </p>
          </div>
        );
      })()}

      <div className="my-5 rounded-xl border bg-white p-4">
        <p className="mb-2 text-sm text-slate-500">رابط متجرك (شاركه مع زبائنك):</p>
        <p className="break-all text-sm" dir="ltr">{link}</p>
        <div className="mt-3 flex gap-2">
          <a href={link} target="_blank" className="rounded-lg bg-green-700 px-4 py-2 text-sm text-white">
            معاينة المتجر
          </a>
          <button
            className="rounded-lg bg-slate-200 px-4 py-2 text-sm"
            onClick={() => {
              navigator.clipboard?.writeText(link);
              setCopied(true);
            }}
          >
            {copied ? "تم النسخ ✓" : "نسخ الرابط"}
          </button>
        </div>
      </div>

      <h2 className="mb-3 font-bold">إضافة منتج</h2>
      <div className="flex flex-col gap-3">
        <input
          className={cls}
          placeholder="اسم المنتج"
          value={p.name}
          onChange={(e) => setP({ ...p, name: e.target.value })}
        />
        <input
          className={cls}
          placeholder="السعر (دج)"
          inputMode="decimal"
          value={p.price}
          onChange={(e) => setP({ ...p, price: e.target.value })}
        />
        <input
          className={cls}
          placeholder="المقاسات (اختياري): S, M, L, XL أو 40, 41, 42"
          value={p.sizes}
          onChange={(e) => setP({ ...p, sizes: e.target.value })}
        />
        <input
          className={cls}
          placeholder="الألوان (اختياري): أحمر، أسود، أبيض"
          value={p.colors}
          onChange={(e) => setP({ ...p, colors: e.target.value })}
        />
        <input
          className={cls}
          placeholder="المخزون (اختياري): اتركه فارغاً لغير محدود"
          inputMode="numeric"
          value={p.stock}
          onChange={(e) => setP({ ...p, stock: e.target.value })}
        />

        <label className="cursor-pointer rounded-xl border-2 border-dashed border-green-600 bg-green-50 p-3 text-center font-bold text-green-700">
          {uploading ? "جاري رفع الصور..." : `📷 اختيار الصور (${imgs.length}/${MAX_IMAGES})`}
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            disabled={uploading}
            onChange={pickFiles}
          />
        </label>

        {imgs.length > 0 && (
          <div className="flex flex-wrap gap-2 rounded-xl border bg-white p-2">
            {imgs.map((u, i) => (
              <div key={u} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt={`صورة ${i + 1}`} className="h-20 w-20 rounded-lg object-cover" />
                {i === 0 && (
                  <span className="absolute bottom-0 right-0 rounded bg-green-700 px-1 text-xs text-white">
                    رئيسية
                  </span>
                )}
                <button
                  className="absolute -left-2 -top-2 h-6 w-6 rounded-full bg-red-600 text-white"
                  onClick={() => setImgs(imgs.filter((x) => x !== u))}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        {err && <p className="text-sm text-red-600">{err}</p>}
        <button
          onClick={add}
          disabled={uploading}
          className="rounded-xl bg-green-700 p-3 font-bold text-white disabled:opacity-40"
        >
          إضافة المنتج
        </button>
      </div>

      <div className="mt-4 rounded-xl border bg-white p-4">
        <p className="font-bold">استيراد المنتجات من Excel</p>
        <p className="mt-1 text-xs text-slate-500">
          الملف بصيغة xlsx أو xls أو csv، وأعمدة: الاسم، السعر، والمقاسات والألوان والصور (روابط) والمخزون اختيارية.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="cursor-pointer rounded-lg bg-slate-800 px-4 py-2 text-xs font-bold text-white">
            {importing ? "جاري الاستيراد..." : "📂 اختيار ملف Excel"}
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              disabled={importing}
              onChange={importExcel}
            />
          </label>
          <a
            href={
              "data:text/csv;charset=utf-8," +
              encodeURIComponent(
                "\uFEFFالاسم,السعر,المقاسات,الألوان,الصور,المخزون\nمنتج تجريبي,1500,\"S, M, L\",\"أحمر، أسود\",https://example.com/image.jpg,10\n"
              )
            }
            download="قالب-المنتجات.csv"
            className="text-xs font-bold text-green-700 underline"
          >
            تحميل قالب جاهز
          </a>
        </div>
        {importMsg && <p className="mt-2 text-sm text-slate-700">{importMsg}</p>}
      </div>

      <h2 className="mb-3 mt-8 font-bold">منتجاتك ({items.length})</h2>
      <div className="flex flex-col gap-2">
        {items.map((x) => {
          const thumb = x.images?.[0] ?? x.image_url;
          return (
            <div key={x.id} className="flex items-center justify-between rounded-xl border bg-white p-2">
              <div className="flex items-center gap-3">
                {thumb && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumb} alt={x.name} className="h-12 w-12 rounded-lg object-cover" />
                )}
                <div>
                  <p>
                    {isFeatured(x) && (
                      <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                        مميز
                      </span>
                    )}
                    {x.name} — {x.price} دج
                    {x.images?.length > 1 && ` (${x.images.length} صور)`}
                  </p>
                  {(x.sizes?.length > 0 || x.colors?.length > 0) && (
                    <p className="text-xs text-slate-500">
                      {x.sizes?.length > 0 && `المقاسات: ${x.sizes.join("، ")}`}
                      {x.sizes?.length > 0 && x.colors?.length > 0 && " | "}
                      {x.colors?.length > 0 && `الألوان: ${x.colors.join("، ")}`}
                    </p>
                  )}
                  <p className="mt-1 text-xs">
                    {x.stock === null || x.stock === undefined ? (
                      <span className="text-slate-400">المخزون: غير محدود</span>
                    ) : x.stock <= 0 ? (
                      <span className="font-bold text-red-600">نفد المخزون</span>
                    ) : isLowStock(x) ? (
                      <span className="font-bold text-amber-700">المخزون: {x.stock} (منخفض)</span>
                    ) : (
                      <span className="text-slate-500">المخزون: {x.stock}</span>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  inputMode="numeric"
                  className="w-16 rounded-lg border border-slate-300 p-1 text-center text-xs"
                  placeholder="المخزون"
                  title="المخزون (فارغ = غير محدود)"
                  value={
                    stockEdit[x.id] ?? (x.stock === null || x.stock === undefined ? "" : String(x.stock))
                  }
                  onChange={(e) => setStockEdit({ ...stockEdit, [x.id]: e.target.value })}
                />
                <button
                  className="text-xs font-bold text-green-700"
                  onClick={async () => {
                    if (!store) return;
                    const raw = (stockEdit[x.id] ?? (x.stock === null || x.stock === undefined ? "" : String(x.stock))).trim();
                    const val = raw === "" ? null : parseInt(raw, 10);
                    if (val !== null && (!Number.isFinite(val) || val < 0)) {
                      setErr("أدخل كمية مخزون صحيحة.");
                      return;
                    }
                    try {
                      await setProductStock(x.id, val);
                      setStockEdit((se) => {
                        const copy = { ...se };
                        delete copy[x.id];
                        return copy;
                      });
                      setItems(await listProducts(store.slug));
                      setErr("");
                    } catch (e) {
                      const msg = (e as { message?: string })?.message ?? "";
                      setErr(
                        /column|does not exist/i.test(msg)
                          ? "المخزون يحتاج تشغيل ملف supabase/migrations/012_stock.sql أولاً."
                          : "تعذّر تحديث المخزون: " + msg
                      );
                    }
                  }}
                >
                  حفظ المخزون
                </button>
                <button
                  className="text-xs font-bold text-amber-700"
                  onClick={async () => {
                    try {
                      await setProductFeatured(x.id, !isFeatured(x));
                      setItems(await listProducts(store.slug));
                    } catch (e) {
                      const msg = (e as { message?: string })?.message ?? "";
                      setErr(
                        /column|does not exist/i.test(msg)
                          ? "المنتجات المميزة تحتاج تشغيل ملف supabase/migrations/011_featured_products.sql أولاً."
                          : "تعذّر تحديث التمييز: " + msg
                      );
                    }
                  }}
                >
                  {isFeatured(x) ? "إلغاء التمييز" : "⭐ تمييز"}
                </button>
                <button
                  className="text-red-600"
                  onClick={async () => {
                    await removeProduct(x.id);
                    setItems(await listProducts(store.slug));
                  }}
                >
                  حذف
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="mb-3 mt-10 font-bold">الطلبات ({orders.length})</h2>
      <div className="flex flex-col gap-2">
        {orders.length === 0 && (
          <p className="text-sm text-slate-500">لا توجد طلبات بعد.</p>
        )}
        {orders.map((o) => (
          <div key={o.id} className="rounded-xl border bg-white p-3 text-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-bold">
                  {o.product_name} × {o.quantity}
                </p>
                {(o.size || o.color) && (
                  <p className="text-slate-500">
                    {o.size && `المقاس: ${o.size}`}
                    {o.size && o.color && " | "}
                    {o.color && `اللون: ${o.color}`}
                  </p>
                )}
              </div>
              <p className="font-black text-green-700">{o.total} دج</p>
            </div>

            <p className="mt-2">
              👤 {o.customer_name} —{" "}
              <a href={`tel:${o.customer_phone}`} className="text-blue-600" dir="ltr">
                {o.customer_phone}
              </a>
            </p>
            <p className="text-slate-500">
              📍 {o.wilaya}
              {o.commune ? ` - ${o.commune}` : ""} ({o.delivery_type === "office" ? "للمكتب" : "للمنزل"})
            </p>
            <p className="text-xs text-slate-400">
              {new Date(o.created_at).toLocaleString("ar-DZ")}
            </p>

            <select
              className="mt-2 rounded-lg border p-2"
              value={o.status}
              onChange={async (e) => {
                await setOrderStatus(o.id, e.target.value);
                setOrders(await listOrders(store.slug));
              }}
            >
              <option value="new">جديد</option>
              <option value="confirmed">مؤكد</option>
              <option value="shipped">تم الشحن</option>
              <option value="delivered">تم التسليم</option>
              <option value="cancelled">ملغى</option>
            </select>

            {o.tracking_number ? (
              <div className="mt-2 rounded-lg border border-green-200 bg-green-50 p-2 text-xs">
                <p className="font-bold text-green-800">
                  🚚 {providerLabel(o.delivery_company)} — رقم التتبع:{" "}
                  <span dir="ltr">{o.tracking_number}</span>
                </p>
                {o.delivery_status && (
                  <p className="mt-1 text-green-700">
                    حالة التوصيل: {deliveryStatusLabel(o.delivery_status)}
                  </p>
                )}
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {deliveryCfg && providerInfo(deliveryCfg.provider)?.integrated && (
                    <button
                      onClick={() => refreshDelivery(o)}
                      disabled={shipBusy !== null}
                      className="rounded-lg border border-green-700 px-2 py-1 font-bold text-green-700 disabled:opacity-40"
                    >
                      {shipBusy === o.id ? "جاري التحديث..." : "تحديث حالة التوصيل"}
                    </button>
                  )}
                  {o.delivery_label_url && (
                    <a
                      href={o.delivery_label_url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-green-700 underline"
                    >
                      بطاقة الطرد
                    </a>
                  )}
                </div>
              </div>
            ) : deliveryCfg ? (
              <div className="mt-2">
                <button
                  onClick={() => openShipping(o)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700"
                >
                  🚚{" "}
                  {shipOpen === o.id
                    ? "إخفاء"
                    : providerInfo(deliveryCfg.provider)?.integrated
                    ? `إنشاء طرد (${providerLabel(deliveryCfg.provider)})`
                    : "إدخال رقم التتبع"}
                </button>
                {shipOpen === o.id && (
                  <div className="mt-2 rounded-xl border bg-slate-50 p-3 text-xs">
                    {providerInfo(deliveryCfg.provider)?.integrated ? (
                      <>
                        {o.delivery_type === "office" ? (
                          <>
                            <p className="mb-1 font-bold">مركز الاستلام (المكتب)</p>
                            <select
                              className={cls}
                              value={shipDesk[o.id] ?? ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setShipDesk((m) => ({ ...m, [o.id]: val }));
                                const d = (shipDesks[o.id] ?? []).find((x) => x.id === val);
                                if (d?.communeName)
                                  setShipCommune((m) => ({ ...m, [o.id]: d.communeName as string }));
                              }}
                            >
                              <option value="">اختر المركز</option>
                              {(shipDesks[o.id] ?? []).map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.name}
                                  {d.address ? ` — ${d.address}` : ""}
                                </option>
                              ))}
                            </select>
                            {(shipDesks[o.id] ?? []).length === 0 && (
                              <p className="mt-1 text-slate-500">لا توجد مراكز استلام في هذه الولاية.</p>
                            )}
                          </>
                        ) : (
                          <>
                            <p className="mb-1 font-bold">عنوان التوصيل</p>
                            <input
                              className={cls}
                              placeholder="الحي، الشارع، رقم المنزل"
                              value={shipAddr[o.id] ?? ""}
                              onChange={(e) =>
                                setShipAddr((m) => ({ ...m, [o.id]: e.target.value }))
                              }
                            />
                          </>
                        )}
                        <p className="mb-1 mt-2 font-bold">البلدية (كما تعتمدها شركة التوصيل)</p>
                        <select
                          className={cls}
                          value={shipCommune[o.id] ?? ""}
                          onChange={(e) =>
                            setShipCommune((m) => ({ ...m, [o.id]: e.target.value }))
                          }
                        >
                          <option value="">اختر البلدية</option>
                          {(shipCommunes[o.id] ?? []).map((c) => (
                            <option key={c.nameFr} value={c.nameFr}>
                              {c.nameFr} — {c.nameAr}
                            </option>
                          ))}
                        </select>
                        <p className="mt-2 text-slate-500">
                          المبلغ المستحق للتحصيل عند التوصيل: {o.total} دج
                        </p>
                        <button
                          onClick={() => createShipment(o)}
                          disabled={shipBusy !== null}
                          className="mt-2 rounded-lg bg-green-700 px-3 py-2 font-bold text-white disabled:opacity-40"
                        >
                          {shipBusy === o.id ? "جاري إنشاء الطرد..." : "تأكيد إنشاء الطرد"}
                        </button>
                      </>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <input
                          className={cls + " flex-1"}
                          placeholder="اسم شركة التوصيل"
                          value={shipCompany[o.id] ?? ""}
                          onChange={(e) =>
                            setShipCompany((m) => ({ ...m, [o.id]: e.target.value }))
                          }
                        />
                        <input
                          className={cls + " flex-1"}
                          dir="ltr"
                          placeholder="رقم التتبع"
                          value={shipTracking[o.id] ?? ""}
                          onChange={(e) =>
                            setShipTracking((m) => ({ ...m, [o.id]: e.target.value }))
                          }
                        />
                        <button
                          onClick={() => saveManualTracking(o)}
                          disabled={shipBusy !== null}
                          className="rounded-lg bg-green-700 px-3 py-2 font-bold text-white disabled:opacity-40"
                        >
                          {shipBusy === o.id ? "..." : "حفظ رقم التتبع"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : null}
            {shipErr[o.id] && <p className="mt-1 text-xs text-red-600">{shipErr[o.id]}</p>}
            {shipMsg[o.id] && <p className="mt-1 text-xs text-green-700">{shipMsg[o.id]}</p>}

            <button
              onClick={() => openChat(o.id)}
              className="mt-2 ml-2 rounded-lg border border-green-700 px-3 py-2 text-xs font-bold text-green-700"
            >
              {chatOrder === o.id ? "إخفاء المراسلة" : "💬 مراسلة الزبون"}
            </button>

            {chatOrder === o.id && (
              <div className="mt-3 rounded-xl border bg-slate-50 p-3">
                {(chatMsgs[o.id] ?? []).length === 0 ? (
                  <p className="text-xs text-slate-500">لا توجد رسائل بعد.</p>
                ) : (
                  <div className="mb-2 flex max-h-56 flex-col gap-2 overflow-y-auto">
                    {(chatMsgs[o.id] ?? []).map((m) => (
                      <div
                        key={m.id}
                        className={
                          "max-w-[85%] rounded-2xl px-3 py-2 text-sm " +
                          (m.sender === "merchant"
                            ? "self-start bg-green-700 text-white"
                            : "self-end bg-white text-slate-800 shadow-sm")
                        }
                      >
                        <p>{m.body}</p>
                        <p className={"mt-1 text-[10px] " + (m.sender === "merchant" ? "text-green-100" : "text-slate-400")}>
                          {m.sender === "merchant" ? "أنت" : "الزبون"} • {new Date(m.created_at).toLocaleString("ar-DZ")}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    className="flex-1 rounded-lg border border-slate-300 bg-white p-2 text-sm"
                    placeholder="اكتب ردك..."
                    value={chatText[o.id] ?? ""}
                    onChange={(e) => setChatText({ ...chatText, [o.id]: e.target.value })}
                  />
                  <button
                    onClick={() => sendChat(o.id)}
                    disabled={chatBusy !== null}
                    className="rounded-lg bg-green-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
                  >
                    {chatBusy === o.id ? "..." : "إرسال"}
                  </button>
                </div>
                {chatErr && <p className="mt-2 text-xs text-red-600">{chatErr}</p>}
              </div>
            )}
          </div>
        ))}
      </div>

      <h2 className="mb-3 mt-10 font-bold">كوبونات التخفيض ({coupons.length})</h2>
      <div className="mb-4 rounded-xl border bg-white p-4">
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            className="rounded-lg border border-slate-300 p-2 text-sm"
            placeholder="الكود (مثال: WELCOME10)"
            dir="ltr"
            value={couponForm.code}
            onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
          />
          <select
            className="rounded-lg border border-slate-300 p-2 text-sm"
            value={couponForm.type}
            onChange={(e) =>
              setCouponForm({ ...couponForm, type: e.target.value as "percent" | "fixed" })
            }
          >
            <option value="percent">نسبة مئوية %</option>
            <option value="fixed">مبلغ ثابت (دج)</option>
          </select>
          <input
            className="rounded-lg border border-slate-300 p-2 text-sm"
            placeholder={couponForm.type === "percent" ? "قيمة الخصم %" : "قيمة الخصم دج"}
            inputMode="decimal"
            value={couponForm.value}
            onChange={(e) => setCouponForm({ ...couponForm, value: e.target.value })}
          />
          <input
            className="rounded-lg border border-slate-300 p-2 text-sm"
            placeholder="الحد الأدنى للطلب (اختياري)"
            inputMode="decimal"
            value={couponForm.min}
            onChange={(e) => setCouponForm({ ...couponForm, min: e.target.value })}
          />
          <input
            className="rounded-lg border border-slate-300 p-2 text-sm"
            placeholder="عدد الاستخدامات (اختياري)"
            inputMode="numeric"
            value={couponForm.limit}
            onChange={(e) => setCouponForm({ ...couponForm, limit: e.target.value })}
          />
          <input
            className="rounded-lg border border-slate-300 p-2 text-sm"
            type="date"
            value={couponForm.expires}
            onChange={(e) => setCouponForm({ ...couponForm, expires: e.target.value })}
          />
        </div>
        <button
          onClick={addCoupon}
          disabled={couponBusy}
          className="mt-3 w-full rounded-lg bg-green-700 p-3 font-bold text-white disabled:opacity-40"
        >
          {couponBusy ? "جاري الإنشاء..." : "إنشاء كوبون"}
        </button>
        {couponMsg && <p className="mt-2 text-center text-sm text-slate-600">{couponMsg}</p>}
      </div>

      <div className="flex flex-col gap-2">
        {coupons.length === 0 && (
          <p className="text-sm text-slate-500">لا توجد كوبونات بعد.</p>
        )}
        {coupons.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white p-3 text-sm">
            <div>
              <p className="font-black" dir="ltr">{c.code}</p>
              <p className="text-xs text-slate-500">
                {c.discount_type === "percent"
                  ? `خصم ${c.discount_value}%`
                  : `خصم ${c.discount_value} دج`}
                {Number(c.min_total) > 0 && ` • الحد الأدنى ${c.min_total} دج`}
                {c.usage_limit != null && ` • استُعمل ${c.used_count}/${c.usage_limit}`}
                {c.expires_at && ` • ينتهي ${new Date(c.expires_at).toLocaleDateString("ar-DZ")}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={
                  "rounded-full px-2 py-1 text-xs font-bold " +
                  (c.active ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-500")
                }
              >
                {c.active ? "مفعّل" : "موقوف"}
              </span>
              <button
                onClick={() => toggleCoupon(c)}
                className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-bold"
              >
                {c.active ? "إيقاف" : "تفعيل"}
              </button>
              <button
                onClick={() => deleteCoupon(c)}
                className="text-xs font-bold text-red-600"
              >
                حذف
              </button>
            </div>
          </div>
        ))}
      </div>

      <h2 className="mb-3 mt-10 font-bold">الإرجاع والنزاعات ({issues.length})</h2>
      <div className="flex flex-col gap-2">
        {issues.length === 0 && (
          <p className="text-sm text-slate-500">لا توجد طلبات إرجاع أو نزاعات.</p>
        )}
        {issues.map((it) => {
          const label: Record<string, string> = {
            open: "قيد المعالجة",
            approved: "تمت الموافقة",
            rejected: "مرفوض",
            resolved: "تمت التسوية",
          };
          return (
            <div key={it.id} className="rounded-xl border bg-white p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold">
                    {it.kind === "return" ? "طلب إرجاع" : "نزاع"} — {it.product_name ?? ""}
                  </p>
                  <p className="text-slate-600">السبب: {it.reason}</p>
                  {it.description && <p className="text-slate-500">{it.description}</p>}
                  {it.images?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {it.images.map((u, i) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={i} src={u} alt="" className="h-14 w-14 rounded-lg object-cover" />
                      ))}
                    </div>
                  )}
                  {it.resolution_note && (
                    <p className="mt-1 text-slate-500">ملاحظة الإدارة: {it.resolution_note}</p>
                  )}
                </div>
                <span
                  className={
                    "shrink-0 rounded-full px-2 py-1 text-xs font-bold " +
                    (it.status === "open"
                      ? "bg-amber-100 text-amber-800"
                      : it.status === "rejected"
                      ? "bg-red-100 text-red-700"
                      : "bg-green-100 text-green-800")
                  }
                >
                  {label[it.status] ?? it.status}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}