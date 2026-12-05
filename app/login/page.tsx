"use client";
import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");

  async function signUp() {
    const { error } = await supabase.auth.signUp({ email, password });
    setMsg(error ? error.message : "تم إنشاء الحساب");
  }

  async function signIn() {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setMsg(error.message);
    else window.location.href = "/dashboard";
  }

  return (
    <main dir="rtl" className="max-w-sm mx-auto p-6 space-y-3">
      <h1 className="text-2xl font-bold">تسجيل الدخول</h1>
      <input className="border p-3 w-full rounded" placeholder="البريد الإلكتروني"
        value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="border p-3 w-full rounded" type="password" placeholder="كلمة المرور"
        value={password} onChange={(e) => setPassword(e.target.value)} />
      <button onClick={signIn} className="bg-green-600 text-white p-3 w-full rounded">دخول</button>
      <button onClick={signUp} className="border p-3 w-full rounded">حساب جديد</button>
      <p className="text-red-600">{msg}</p>
    </main>
  );
}