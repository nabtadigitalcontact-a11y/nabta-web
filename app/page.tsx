
"use client";

import { useMemo, useState } from "react";
import RegisterForm from "./RegisterForm";

type Language = "ar" | "fr" | "en";

const translations = {
  ar: {
    home: "الرئيسية",
    categories: "جميع الأقسام",
    stores: "متاجر التجار",
    about: "من نحن",
    register: "افتح متجرك",
    badge: "سوقك الإلكتروني الشامل في الجزائر",
    headline: "كل ما تبحث عنه",
    headlineAccent: "في مكان واحد",
    description:
      "اكتشف المنتجات من متاجر وتجار مختلفين، وتسوق بسهولة مع الدفع عند الاستلام.",
    browse: "اكتشف الأقسام",
    search: "ابحث عن قسم...",
    categoriesTitle: "تسوق حسب الأقسام",
    categoriesDescription: "اكتشف آلاف المنتجات من مختلف التجار",
    featuresTitle: "تسوق بثقة وسهولة",
    feature1: "تجار متعددون",
    feature2: "منتجات متنوعة",
    feature3: "الدفع عند الاستلام",
    feature4: "توصيل إلى ولايات الجزائر",
    registerTitle: "هل أنت تاجر؟",
    registerDescription: "افتح متجرك واعرض منتجاتك على NABTA MARKET.",
    registerButton: "ابدأ تجارتك الآن",
    footer: "جميع الحقوق محفوظة",
    noResults: "لا توجد أقسام مطابقة للبحث.",
    productsCount: "قسم للتسوق",
  },
  fr: {
    home: "Accueil",
    categories: "Catégories",
    stores: "Boutiques",
    about: "À propos",
    register: "Ouvrir ma boutique",
    badge: "Votre marché en ligne en Algérie",
    headline: "Tout ce que vous cherchez",
    headlineAccent: "au même endroit",
    description:
      "Découvrez des produits de nombreux vendeurs et profitez du paiement à la livraison.",
    browse: "Découvrir les catégories",
    search: "Rechercher une catégorie...",
    categoriesTitle: "Acheter par catégorie",
    categoriesDescription: "Découvrez des milliers de produits de différents vendeurs",
    featuresTitle: "Achetez en toute simplicité",
    feature1: "Plusieurs vendeurs",
    feature2: "Produits variés",
    feature3: "Paiement à la livraison",
    feature4: "Livraison en Algérie",
    registerTitle: "Vous êtes vendeur ?",
    registerDescription: "Ouvrez votre boutique et vendez sur NABTA MARKET.",
    registerButton: "Commencer maintenant",
    footer: "Tous droits réservés",
    noResults: "Aucune catégorie trouvée.",
    productsCount: "catégories",
  },
  en: {
    home: "Home",
    categories: "Categories",
    stores: "Stores",
    about: "About",
    register: "Open your store",
    badge: "Your online marketplace in Algeria",
    headline: "Everything you need",
    headlineAccent: "in one place",
    description:
      "Discover products from multiple sellers and enjoy convenient cash on delivery.",
    browse: "Explore categories",
    search: "Search categories...",
    categoriesTitle: "Shop by category",
    categoriesDescription: "Discover thousands of products from different sellers",
    featuresTitle: "Shopping made easy",
    feature1: "Multiple sellers",
    feature2: "Wide product selection",
    feature3: "Cash on delivery",
    feature4: "Delivery across Algeria",
    registerTitle: "Are you a seller?",
    registerDescription: "Open your store and sell on NABTA MARKET.",
    registerButton: "Start selling",
    footer: "All rights reserved",
    noResults: "No matching categories found.",
    productsCount: "categories",
  },
};

const categories = [
  {
    icon: "🏃",
    image: "photo-1461896836934-ffe607ba8211",
    names: { ar: "الرياضة والنشاطات الخارجية", fr: "Sport et plein air", en: "Sports & Outdoor" },
  },
  {
    icon: "💄",
    image: "photo-1596462502278-27bfdc403348",
    names: { ar: "الجمال والصحة", fr: "Beauté et santé", en: "Beauty & Health" },
  },
  {
    icon: "🎧",
    image: "photo-1498049794561-7780e7231661",
    names: { ar: "الإلكترونيات", fr: "Électronique", en: "Electronics" },
  },
  {
    icon: "💍",
    image: "photo-1515562141207-7a88fb7ce338",
    names: { ar: "المجوهرات والإكسسوارات", fr: "Bijoux et accessoires", en: "Jewelry & Accessories" },
  },
  {
    icon: "🧳",
    image: "photo-1553062407-98eeb64c6a62",
    names: { ar: "الحقائب والأمتعة", fr: "Sacs et bagages", en: "Bags & Luggage" },
  },
  {
    icon: "✏️",
    image: "photo-1455390582262-044cdead277a",
    names: { ar: "اللوازم المكتبية والمدرسية", fr: "Fournitures scolaires et bureau", en: "School & Office Supplies" },
  },
  {
    icon: "🏠",
    image: "photo-1556911220-e15b29be8c8f",
    names: { ar: "الأجهزة المنزلية", fr: "Électroménager", en: "Home Appliances" },
  },
  {
    icon: "👗",
    image: "photo-1483985988355-763728e1935b",
    names: { ar: "ملابس نسائية", fr: "Vêtements femme", en: "Women's Clothing" },
  },
  {
    icon: "👔",
    image: "photo-1515886657613-9f3515b0c78f",
    names: { ar: "ملابس رجالية", fr: "Vêtements homme", en: "Men's Clothing" },
  },
  {
    icon: "👟",
    image: "photo-1542291026-7eec264c27ff",
    names: { ar: "الأحذية", fr: "Chaussures", en: "Shoes" },
  },
  {
    icon: "🛋️",
    image: "photo-1555041469-a586c61ea9bc",
    names: { ar: "الأثاث", fr: "Meubles", en: "Furniture" },
  },
  {
    icon: "📱",
    image: "photo-1511707171634-5f897ff02aa9",
    names: { ar: "الهواتف المحمولة وملحقاتها", fr: "Téléphones et accessoires", en: "Phones & Accessories" },
  },
  {
    icon: "🌿",
    image: "photo-1416879595882-3373a0480b5b",
    names: { ar: "الفناء والعشب والحديقة", fr: "Jardin et extérieur", en: "Garden & Outdoor" },
  },
  {
    icon: "💇",
    image: "photo-1522335789203-aabd1fc54bc9",
    names: { ar: "مستلزمات الشعر والشعر المستعار", fr: "Soins capillaires et perruques", en: "Hair Care & Wigs" },
  },
  {
    icon: "🧵",
    image: "photo-1452860606245-08befc0ff44b",
    names: { ar: "الفنون والحرف والخياطة", fr: "Arts, artisanat et couture", en: "Arts, Crafts & Sewing" },
  },
  {
    icon: "🎭",
    image: "photo-1503095396549-807759245b35",
    names: { ar: "ملابس تنكرية واستخدام خاص", fr: "Déguisements et tenues spéciales", en: "Costumes & Special Clothing" },
  },
  {
    icon: "🚗",
    image: "photo-1492144534655-ae79c964c9d7",
    names: { ar: "السيارات", fr: "Automobile", en: "Automotive" },
  },
  {
    icon: "🧸",
    image: "photo-1519238263530-99bdd11df2ea",
    names: { ar: "ملابس الأطفال", fr: "Vêtements enfants", en: "Kids' Clothing" },
  },
];

export default function HomePage() {
  const [language, setLanguage] = useState<Language>("ar");
  const [search, setSearch] = useState("");

  const t = translations[language];
  const direction = language === "ar" ? "rtl" : "ltr";

  const filteredCategories = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return categories;

    return categories.filter((category) =>
      category.names[language].toLowerCase().includes(term)
    );
  }, [search, language]);

  return (
    <main
      dir={direction}
      className="min-h-screen bg-[#f8f8f6] text-slate-900"
    >
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <a href="#home" className="text-2xl font-black tracking-tight text-[#17243b]">
            🌱 NABTA <span className="text-[#d19a77]">MARKET</span>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-semibold md:flex">
            <a href="#home" className="hover:text-[#d19a77]">{t.home}</a>
            <a href="#categories" className="hover:text-[#d19a77]">{t.categories}</a>
            <a href="#features" className="hover:text-[#d19a77]">{t.stores}</a>
            <a href="#about" className="hover:text-[#d19a77]">{t.about}</a>
          </nav>

          <div className="flex items-center gap-3">
            <select
              aria-label="Language"
              value={language}
              onChange={(event) => setLanguage(event.target.value as Language)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold"
            >
              <option value="ar">العربية</option>
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>

            <a
              href="#register"
              className="rounded-xl bg-[#17243b] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#263d60]"
            >
              {t.register}
            </a>
          </div>
        </div>
      </header>

      <section
        id="home"
        className="relative overflow-hidden bg-[#17243b] px-5 py-24 text-center text-white"
      >
        <div className="relative mx-auto max-w-4xl">
          <span className="inline-block rounded-full bg-white/10 px-5 py-2 text-sm font-bold text-[#f2c66d]">
            {t.badge}
          </span>

          <h1 className="mt-7 text-4xl font-black leading-tight md:text-6xl">
            {t.headline}
            <span className="mt-3 block text-[#e8b7aa]">
              {t.headlineAccent}
            </span>
          </h1>

          <p className="mx-auto mt-7 max-w-2xl text-lg leading-8 text-slate-200">
            {t.description}
          </p>

          <a
            href="#categories"
            className="mt-10 inline-block rounded-xl bg-[#e8b7aa] px-9 py-4 font-black text-[#17243b] transition hover:bg-white"
          >
            {t.browse}
          </a>
        </div>
      </section>

      <section id="categories" className="mx-auto max-w-7xl px-5 py-20">
        <div className="mb-10 text-center">
          <span className="font-bold text-[#ba8768]">NABTA MARKET</span>
          <h2 className="mt-3 text-3xl font-black md:text-4xl">
            {t.categoriesTitle}
          </h2>
          <p className="mt-3 text-slate-500">
            {t.categoriesDescription}
          </p>
        </div>

        <div className="mx-auto mb-9 max-w-xl">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t.search}
            className="w-full rounded-2xl border border-slate-200 bg-white px-5 py-4 outline-none transition focus:border-[#ba8768] focus:ring-2 focus:ring-[#ba8768]/20"
          />
        </div>

        <p className="mb-5 text-sm text-slate-500">
          {categories.length} {t.productsCount}
        </p>

        {filteredCategories.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filteredCategories.map((category) => (
              <article
                key={category.names.en}
                className="group overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
              >
                <div className="relative h-36 overflow-hidden sm:h-44">
                  <img
                    src={`https://images.unsplash.com/${category.image}?auto=format&fit=crop&w=700&q=80`}
                    alt={category.names[language]}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                  />
                  <span className="absolute bottom-3 right-3 rounded-xl bg-white/95 px-3 py-2 text-xl shadow">
                    {category.icon}
                  </span>
                </div>

                <div className="p-4">
                  <h3 className="text-sm font-black leading-6 text-[#17243b] sm:text-base">
                    {category.names[language]}
                  </h3>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl bg-white p-10 text-center text-slate-500">
            {t.noResults}
          </p>
        )}
      </section>

      <section id="features" className="bg-white px-5 py-16">
        <div className="mx-auto max-w-7xl">
          <h2 className="mb-10 text-center text-3xl font-black">
            {t.featuresTitle}
          </h2>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["🏪", t.feature1],
              ["🛍️", t.feature2],
              ["💵", t.feature3],
              ["🚚", t.feature4],
            ].map(([icon, title]) => (
              <div
                key={title}
                className="rounded-2xl border border-slate-100 bg-[#f8f8f6] p-7 text-center"
              >
                <div className="text-4xl">{icon}</div>
                <h3 className="mt-4 font-black text-[#17243b]">{title}</h3>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="register" className="px-5 py-20">
        <div className="mx-auto max-w-xl rounded-3xl bg-[#17243b] p-8 text-center text-white md:p-12">
          <h2 className="text-3xl font-black">{t.registerTitle}</h2>
          <p className="mt-4 leading-7 text-slate-200">
            {t.registerDescription}
          </p>

          <div className="mt-8 rounded-2xl bg-white p-5 text-slate-900">
            <RegisterForm />
          </div>

          <p className="mt-6 text-sm font-bold text-[#e8b7aa]">
            NABTA MARKET 🌱
          </p>
        </div>
      </section>

      <footer id="about" className="bg-[#101a2c] px-5 py-8 text-center text-white">
        <p className="font-black">NABTA MARKET</p>
        <p className="mt-2 text-sm text-slate-300">
          © 2026 NABTA MARKET - {t.footer}
        </p>
        <p className="mt-2 text-sm text-slate-400">
          {t.feature3}
        </p>
      </footer>
    </main>
  );
}
