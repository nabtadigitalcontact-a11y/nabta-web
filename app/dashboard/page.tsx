"use client";
import { useEffect, useState } from "react";
import {uploadImage, fetchMyStore, current, get, save, Store, listProducts, addProduct, removeProduct, DbProduct } from "../lib/stores";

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
  const [p, setP] = useState({ name: "", price: "", img: "" });
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState("");
const [items, setItems] = useState<DbProduct[]>([]);
useEffect(() => {
  fetchMyStore().then((s) => {
    setStore(s);
    if (s) listProducts(s.slug).then(setItems).catch(() => {});
    setReady(true);
  });
}, []);
  if (!ready) return null;
  if (!store)
    return (
      <main dir="rtl" className="p-10 text-center">
        <p className="mb-4">لا يوجد متجر بعد.</p>
        <a href="/#register" className="rounded-xl bg-green-700 px-6 py-3 text-white">افتح متجرك</a>
      </main>
    );

  const update = (s: Store) => {
    setStore(s);
    save(s);
  };

 const pickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (!file) return;
  setErr("");
  try {
    const data = await resizeImage(file);
    const blob = await (await fetch(data)).blob();
    const url = await uploadImage(blob);
    setP((old) => ({ ...old, img: url }));
  } catch {
    setErr("تعذّر رفع الصورة، جرّب صورة أخرى.");
  }
};

 const add = async () => {
  const price = parseFloat(p.price);
  if (!p.name.trim() || isNaN(price) || !store) return;
  try {
    await addProduct(store.slug, {
      name: p.name.trim(),
      price,
      image_url: p.img,
    });
    setItems(await listProducts(store.slug));
    setP({ name: "", price: "", img: "" });
    setErr("");
  } catch (e) {
    console.error(e);
    const m = (e as { message?: string })?.message ?? "";
    setErr("تعذّر حفظ المنتج: " + m);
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

      <div className="my-5 rounded-xl border bg-white p-4">
        <p className="mb-2 text-sm text-slate-500">رابط متجرك (شاركه مع زبائنك):</p>
        <p className="break-all text-sm" dir="ltr">{link}</p>
        <div className="mt-3 flex gap-2">
          <a href={link} target="_blank" className="rounded-lg bg-green-700 px-4 py-2 text-sm text-white">معاينة المتجر</a>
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
        <input className={cls} placeholder="اسم المنتج" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} />
        <input className={cls} placeholder="السعر (دج)" inputMode="decimal" value={p.price} onChange={(e) => setP({ ...p, price: e.target.value })} />

        <label className="cursor-pointer rounded-xl border-2 border-dashed border-green-600 bg-green-50 p-3 text-center font-bold text-green-700">
          📷 اختيار صورة من جهازك
          <input type="file" accept="image/*" className="hidden" onChange={pickFile} />
        </label>

        {p.img && (
          <div className="flex items-center gap-3 rounded-xl border bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.img} alt="معاينة" className="h-20 w-20 rounded-lg object-cover" />
            <button className="text-red-600" onClick={() => setP({ ...p, img: "" })}>إزالة الصورة</button>
          </div>
        )}

        <input
          className={cls}
          placeholder="أو الصق رابط صورة (اختياري)"
          value={p.img.startsWith("data:") ? "" : p.img}
          onChange={(e) => setP({ ...p, img: e.target.value })}
        />

        {err && <p className="text-sm text-red-600">{err}</p>}
        <button onClick={add} className="rounded-xl bg-green-700 p-3 font-bold text-white">إضافة المنتج</button>
      </div>

      <h2 className="mb-3 mt-8 font-bold">منتجاتك ({items.length})</h2>
      <div className="flex flex-col gap-2">
        {items.map((x) => (
  <div key={x.id} className="flex items-center justify-between rounded-xl border bg-white p-2">
    <div className="flex items-center gap-3">
      {x.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={x.image_url} alt={x.name} className="h-12 w-12 rounded-lg object-cover" />
      )}
      <span>{x.name} — {x.price} دج</span>
    </div>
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
))}
      </div>
    </main>
  );
}