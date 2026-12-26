"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { uniqueSlug, save, setCurrent, startTrial } from "./lib/stores";
import type { Store } from "./lib/stores";
import { supabase } from "./lib/supabase";

const cls =
  "w-full rounded-xl border border-gray-300 px-4 py-3 text-right outline-none focus:border-green-600";

export default function RegisterForm() {
  const router = useRouter();

  const [f, setF] = useState({
    name: "",
    owner: "",
    phone: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const set = (k: keyof typeof f) =>
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setF((old) => ({ ...old, [k]: e.target.value }));
    };

  const ok =
    f.name.trim().length >= 2 &&
    f.owner.trim().length >= 2 &&
    /^0\d{9}$/.test(f.phone.trim());

  const submit = async () => {
    if (!ok || loading) return;

    setLoading(true);
    setError("");

    const slug = uniqueSlug(f.name);
    const { data: userData } = await supabase.auth.getUser();
    const user = userData.user;

    if (!user) {
      setLoading(false);
      router.push("/login");
      return;
    }

    const { data, error: dbError } = await supabase
      .from("stores")
      .insert({
        slug,
        name: f.name.trim(),
        owner: f.owner.trim(),
        phone: f.phone.trim(),
        wilaya: "",
        owner_id: user.id,
      })
      .select()
      .single();

    if (dbError) {
      setError("تعذر إنشاء المتجر: " + dbError.message);
      setLoading(false);
      return;
    }

    try {
      await startTrial(slug);
    } catch (e) {
      console.warn((e as Error).message);
    }

    const store: Store = {
      ...data,
      products: [],
    };

    save(store);
    setCurrent(slug);

    router.push("/verify");
  };

  return (
    <div dir="rtl" className="mt-8 flex flex-col gap-3">
      <input
        className={cls}
        placeholder="اسم المتجر"
        value={f.name}
        onChange={set("name")}
      />

      <input
        className={cls}
        placeholder="اسمك الكامل"
        value={f.owner}
        onChange={set("owner")}
      />

      <input
        className={cls}
        placeholder="رقم الهاتف: 0550123456"
        inputMode="tel"
        value={f.phone}
        onChange={set("phone")}
      />

      <button
        disabled={!ok || loading}
        onClick={submit}
        className="rounded-xl bg-green-600 py-3 font-bold text-white disabled:opacity-40"
      >
        {loading ? "جاري إنشاء المتجر..." : "ابدأ تجربتك المجانية لمدة شهر"}
      </button>

      {error && <p className="text-center text-red-600">{error}</p>}
    </div>
  );
}