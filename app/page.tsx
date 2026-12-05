"use client";
import RegisterForm from "./RegisterForm";

export default function home() {
  return (
    <main dir="rtl" className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-white border-b">
        <div className="max-w-7xl mx-auto px-6 py-5 flex justify-between items-center">
          <h1 className="text-3xl font-black text-green-700">
            🌱 NABTA STORES
          </h1>
          <nav className="hidden md:flex gap-8 font-medium">
            <a href="#home">الرئيسية</a>
            <a href="#features">المميزات</a>
            <a href="#about">من نحن</a>
          </nav>
          <a href="#register" className="bg-green-700 text-white px-5 py-3 rounded-xl">
            افتح متجرك مجاناً
          </a>
        </div>
      </header>

      <section id="home" className="max-w-7xl mx-auto px-6 py-24 text-center">
        <span className="text-green-700 font-bold">
          التجارة الإلكترونية أصبحت أسهل
        </span>
        <h2 className="text-4xl md:text-6xl font-black mt-6 leading-tight">
          أنشئ متجرك الإلكتروني
          <br />
          <span className="text-green-700">مجاناً في الجزائر</span>
        </h2>
        <p className="text-lg text-slate-600 mt-7 max-w-2xl mx-auto">
          منصتك لبيع المنتجات وإدارة الطلبات والتوصيل
          والتواصل مع الزبائن من مكان واحد.
        </p>
        <a href="#register" className="inline-block mt-10 bg-green-700 text-white px-10 py-4 rounded-xl text-lg font-bold">
          ابدأ الآن مجاناً
        </a>
      </section>

      <section id="features" className="bg-white py-20">
        <div className="max-w-7xl mx-auto px-6">
          <h2 className="text-3xl font-black text-center mb-12">
            كل ما يحتاجه متجرك في مكان واحد
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              ["🛍️", "إدارة المنتجات", "أضف منتجاتك وصورها وأسعارها."],
              ["📦", "إدارة الطلبات", "تابع طلبات زبائنك بسهولة."],
              ["🚚", "التوصيل", "نظم عمليات التوصيل."],
              ["💬", "WhatsApp", "تواصل مباشرة مع زبائنك."],
              ["📊", "الإحصائيات", "تابع أداء متجرك ومبيعاتك."],
              ["🆓", "متجر مجاني", "افتح متجرك دون اشتراك شهري."]
            ].map(([icon, title, description]) => (
              <div key={title} className="p-8 rounded-2xl bg-slate-50 border">
                <div className="text-4xl">{icon}</div>
                <h3 className="text-xl font-bold mt-4">{title}</h3>
                <p className="text-slate-600 mt-3">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="register" className="py-20 px-6">
        <div className="max-w-md mx-auto text-center">
          <h2 className="text-3xl font-black">ابدأ تجارتك معنا اليوم</h2>
          <p className="mt-4 text-slate-600">فتح المتاجر مجاني دائماً.</p>
          <RegisterForm />
          <p className="mt-8 text-green-700 font-bold">
            NABTA STORES – تجارتك تبدأ من هنا 🌱
          </p>
        </div>
      </section>

      <footer id="about" className="bg-slate-900 text-white text-center p-8">
        © 2026 NABTA STORES - جميع الحقوق محفوظة
      </footer>
    </main>
  );
}