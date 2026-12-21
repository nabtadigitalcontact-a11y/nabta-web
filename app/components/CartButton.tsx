"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CART_EVENT, cartCount } from "../lib/cart";

export default function CartButton({ dark = false }: { dark?: boolean }) {
  const [n, setN] = useState(0);

  useEffect(() => {
    const upd = () => setN(cartCount());
    upd();
    window.addEventListener(CART_EVENT, upd);
    window.addEventListener("storage", upd);
    return () => {
      window.removeEventListener(CART_EVENT, upd);
      window.removeEventListener("storage", upd);
    };
  }, []);

  return (
    <Link
      href="/cart"
      className={
        "relative inline-flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-bold " +
        (dark ? "text-white hover:bg-white/10" : "text-slate-700 hover:bg-slate-100")
      }
    >
      🛒 السلة
      {n > 0 && (
        <span className="rounded-full bg-green-700 px-1.5 text-xs text-white">{n}</span>
      )}
    </Link>
  );
}
