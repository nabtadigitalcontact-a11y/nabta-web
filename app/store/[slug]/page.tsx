"use client";
import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { fetchStore, Store, waNumber, listProducts, DbProduct } from "../../lib/stores";

function ProductCard({
  x,
  waLink,
}: {
  x: DbProduct;
  waLink: string;
}) {
  const photos =
    x.images && x.images.length > 0 ? x.images : x.image_url ? [x.image_url] : [];
  const [active, setActive] = useState(0);

  return (
    <article className="overflow-hidden rounded-2xl border bg-white">
      {photos.length > 0 ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={photos[active]}
          alt={x.name}
          className="h-36 w-full object-cover"
        />
      ) : (
        <div className="flex h-36 items-center justify-center bg-slate-200 text-4xl">
          📦
        </div>
      )}

      {photos.length > 1 && (
        <div className="flex gap-1 overflow-x-auto p-2">
          {photos.map((u, i) => (
            <button
              key={u}
              onClick={() => setActive(i)}
              className={
                "h-10 w-10 shrink-0 overflow-hidden rounded-md border-2 " +
                (i === active ? "border-green-700" : "border-transparent")
              }
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      <div className="p-3">
        <h3 className="font-bold">{x.name}</h3>
        <p className="mb-3 text-green-700">{x.price} دج</p>
        <a
          target="_blank"
          rel="noreferrer"
          href={waLink}
          className="block rounded-lg bg-green-700 p-2 text-center text-sm font-bold text-white"
        >
          اطلب عبر واتساب
        </a>
      </div>
    </article>
  );
}

function StoreContent() {
  const params = useParams<{ slug: string }>();
  const [store, setStore] = useState<Store | null>(null);
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<DbProduct[]>([]);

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

  const wa = (x: { name: string; price: number }) =>
    "https://wa.me/" +
    waNumber(store.phone) +
    "?text=" +
    encodeURIComponent("السلام عليكم، أريد طلب: " + x.name + " (" + x.price + " دج)");

  return (
    <main dir="rtl" className="mx-auto min-h-screen max-w-3xl bg-slate-50 p-5">
      <header className="mb-6 rounded-2xl bg-green-700 p-6 text-white">
        <h1 className="text-2xl font-black">{store.name}</h1>
        {store.wilaya && <p className="mt-1 text-green-100">📍 {store.wilaya}</p>}
      </header>

      {items.length === 0 && (
        <p className="text-center text-slate-500">لا توجد منتجات بعد.</p>
      )}

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {items.map((x) => (
          <ProductCard key={x.id} x={x} waLink={wa(x)} />
        ))}
      </div>

      <p className="mt-10 text-center text-sm text-slate-400">
        مدعوم من NABTA STORES 🌱
      </p>
    </main>
  );
}

export default function StorePage() {
  return (
    <Suspense fallback={<p>جاري التحميل...</p>}>
      <StoreContent />
    </Suspense>
  );
}