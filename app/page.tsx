"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { listFeaturedProducts, type FeaturedProduct } from "./lib/stores";
import RegisterForm from "./RegisterForm";
import CartButton from "./components/CartButton";
import { PLANS } from "./lib/plans";

const FEATURES = [
  ["🛍️", "إدارة المنتجات", "أضف منتجاتك وصورها وأسعارها بسهولة."],
  ["📦", "إدارة الطلبات", "تابع طلبات زبائنك وحالتها لحظة بلحظة."],
  ["🚚", "التوصيل", "نظّم عمليات التوصيل إلى ولايات الجزائر."],
  ["💬", "WhatsApp", "تواصل مباشرة مع زبائنك."],
  ["📊", "الإحصائيات", "تابع أداء متجرك ومبيعاتك."],
  ["💳", "اشتراك مرن", "باقة شهرية أو سنوية تناسب نشاطك."],
];

const FAQ = [
  [
    "كيف أفعّل الاشتراك؟",
    "أنشئ متجرك أولاً، ثم اختر الباقة الشهرية أو السنوية من صفحة الاشتراك ليصبح متجرك جاهزاً لزبائنك.",
  ],
  [
    "هل يمكنني التبديل بين الباقة الشهرية والسنوية؟",
    "نعم، من صفحة «اشتراك متجرك» يمكنك التجديد أو التبديل في أي وقت، وتُضاف المدة الجديدة إلى ما تبقى من اشتراكك.",
  ],
  [
    "ماذا يحدث بعد انتهاء الاشتراك؟",
    "يبقى متجرك محفوظاً، لكنه يُغلق مؤقتاً أمام الزبائن حتى تجدده من نفس الصفحة.",
  ],
];

export default function Home() {
  const [featured, setFeatured] = useState<FeaturedProduct[]>([]);

  useEffect(() => {
    listFeaturedProducts()
      .then(setFeatured)
      .catch(() => {});
  }, []);

  return (
    <main dir="rtl" className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <h1 className="flex items-center gap-2 text-2xl font-black text-green-700">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="SEMCHA MARKET" className="h-10 w-10" />
            SEMCHA MARKET
          </h1>
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#home" className="hover:text-green-700">الرئيسية</a>
            <Link href="/market" className="hover:text-green-700">السوق</Link>
            <a href="#features" className="hover:text-green-700">المميزات</a>
            <a href="#pricing" className="hover:text-green-700">الأسعار</a>
            <a href="#about" className="hover:text-green-700">من نحن</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link
              href="/track"
              className="hidden rounded-xl px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100 sm:block"
            >
              تتبع طلب
            </Link>
            <CartButton />
            <Link
              href="/account"
              className="hidden rounded-xl px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100 sm:block"
            >
              حسابي
            </Link>
            <Link
              href="/login"
              className="hidden rounded-xl px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100 sm:block"
            >
              تسجيل الدخول
            </Link>
            <a
              href="#register"
              className="rounded-xl bg-green-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-green-800"
            >
              افتح متجرك
            </a>
          </div>
        </div>
      </header>

      <section id="home" className="bg-gradient-to-b from-green-50 to-slate-50">
        <div className="mx-auto max-w-4xl px-6 py-20 text-center md:py-28">
          <span className="inline-block rounded-full bg-green-100 px-4 py-1.5 text-sm font-bold text-green-800">
            التجارة الإلكترونية أصبحت أسهل
          </span>
          <h2 className="mt-6 text-4xl font-black leading-tight md:text-6xl">
            أنشئ متجرك الإلكتروني
            <br />
            <span className="text-green-700">باشتراك شهري أو سنوي</span>
          </h2>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600">
            منصتك لبيع المنتجات وإدارة الطلبات والتوصيل والتواصل مع زبائنك من مكان واحد.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <a
              href="#pricing"
              className="rounded-xl bg-green-700 px-8 py-4 text-lg font-bold text-white shadow-lg shadow-green-700/20 hover:bg-green-800"
            >
              شاهد الباقات
            </a>
            <a
              href="#register"
              className="rounded-xl border border-slate-300 bg-white px-8 py-4 text-lg font-bold text-slate-800 hover:bg-slate-100"
            >
              ابدأ الآن
            </a>
          </div>
        </div>
      </section>

      <section id="features" className="bg-white py-20">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="mb-3 text-3xl font-black text-center">
            كل ما يحتاجه متجرك في مكان واحد
          </h2>
          <p className="mx-auto mb-12 max-w-xl text-center text-slate-600">
            أدوات بسيطة وقوية تساعدك على البيع والتسيير من هاتفك.
          </p>
          <div className="grid gap-6 md:grid-cols-3">
            {FEATURES.map(([icon, title, description]) => (
              <div key={title} className="rounded-2xl border bg-slate-50 p-8">
                <div className="text-4xl">{icon}</div>
                <h3 className="mt-4 text-xl font-bold">{title}</h3>
                <p className="mt-3 text-slate-600">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {featured.length > 0 && (
        <section id="featured" className="bg-white py-20">
          <div className="mx-auto max-w-7xl px-6">
            <div className="text-center">
              <span className="inline-block rounded-full bg-amber-100 px-4 py-1.5 text-sm font-bold text-amber-800">
                ⭐ منتجات مميزة
              </span>
              <h2 className="mt-4 text-3xl font-black">منتجات مختارة من متاجر التجار</h2>
            </div>
            <div className="mt-12 grid grid-cols-2 gap-5 md:grid-cols-4">
              {featured.slice(0, 8).map((p) => {
                const thumb = p.images?.[0] ?? p.image_url;
                return (
                  <Link
                    key={p.id}
                    href={`/market/${encodeURIComponent(p.store_slug)}`}
                    className="group overflow-hidden rounded-2xl border bg-white transition hover:-translate-y-0.5 hover:shadow-lg"
                  >
                    {thumb ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb} alt={p.name} className="h-36 w-full object-cover" />
                    ) : (
                      <div className="flex h-36 items-center justify-center bg-slate-200 text-4xl">📦</div>
                    )}
                    <div className="p-3">
                      {p.store_name && (
                        <p className="text-xs text-slate-400">{p.store_name}</p>
                      )}
                      <h3 className="truncate font-bold">{p.name}</h3>
                      <p className="font-bold text-green-700">{p.price} دج</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section id="pricing" className="py-20">
        <div className="mx-auto max-w-5xl px-6">
          <div className="text-center">
            <span className="inline-block rounded-full bg-green-100 px-4 py-1.5 text-sm font-bold text-green-800">
              الأسعار
            </span>
            <h2 className="mt-4 text-3xl font-black">باقات الاشتراك</h2>
            <p className="mx-auto mt-4 max-w-xl text-slate-600">
              باقة واحدة تفتح متجرك كاملاً — اختر الباقة الشهرية أو السنوية.
            </p>
          </div>
          <div className="mx-auto mt-12 grid max-w-3xl gap-6 md:grid-cols-2">
            {Object.values(PLANS).map((plan) => {
              const isYearly = plan.id === "yearly";
              return (
                <div
                  key={plan.id}
                  className={
                    "relative flex flex-col rounded-3xl border p-8 transition hover:shadow-lg " +
                    (isYearly
                      ? "border-green-600 bg-white shadow-md ring-1 ring-green-600/20"
                      : "bg-white")
                  }
                >
                  {plan.badge && (
                    <span className="absolute -top-3 right-6 rounded-full bg-green-700 px-3 py-1 text-xs font-bold text-white shadow">
                      {plan.badge}
                    </span>
                  )}
                  <h3 className="text-xl font-black">{plan.name}</h3>
                  <p className="mt-1 text-sm text-slate-500">{plan.period}</p>
                  <p className="mt-5 text-5xl font-black text-green-700">
                    {plan.price}
                    <span className="mr-2 text-base font-bold text-slate-600">دج</span>
                  </p>
                  <ul className="mt-6 flex-1 space-y-3 text-slate-700">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-green-100 text-xs font-bold text-green-700">
                          ✓
                        </span>
                        {f}
                      </li>
                    ))}
                  </ul>
                  <a
                    href="#register"
                    className={
                      "mt-8 block rounded-xl px-4 py-3 text-center font-bold " +
                      (isYearly
                        ? "bg-green-700 text-white hover:bg-green-800"
                        : "border border-green-700 text-green-700 hover:bg-green-50")
                    }
                  >
                    اختر الباقة
                  </a>
                </div>
              );
            })}
          </div>
          <p className="mt-6 text-center text-xs text-slate-400">
            الأسعار بالدينار الجزائري (دج).
          </p>
        </div>
      </section>

      <section className="bg-white py-20">
        <div className="mx-auto max-w-3xl px-6">
          <h2 className="mb-10 text-center text-3xl font-black">أسئلة شائعة</h2>
          <div className="space-y-4">
            {FAQ.map(([q, a]) => (
              <div key={q} className="rounded-2xl border bg-slate-50 p-6">
                <h3 className="font-bold">{q}</h3>
                <p className="mt-2 text-slate-600">{a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="register" className="py-20 px-6">
        <div className="mx-auto max-w-md rounded-3xl border bg-white p-8 text-center shadow-sm">
          <h2 className="text-3xl font-black">ابدأ تجارتك معنا اليوم</h2>
          <p className="mt-4 text-slate-600">
            أنشئ متجرك، فعّله بالكود، ثم اختر الباقة الشهرية أو السنوية.
          </p>
          <RegisterForm />
          <p className="mt-8 font-bold text-green-700">
            SEMCHA MARKET – تجارتك تبدأ من هنا
          </p>
        </div>
      </section>

      <footer id="about" className="bg-slate-900 p-8 text-center text-white">
        © 2026 SEMCHA MARKET - جميع الحقوق محفوظة
      </footer>
    </main>
  );
}
