"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  fetchMyStore,
  listOrders,
  listPayouts,
  type DbOrder,
  type Payout,
  type Store,
} from "../lib/stores";
import { buildStatement, commissionRateOf } from "../lib/statement";

function money(n: number): string {
  return n.toLocaleString("ar-DZ", { maximumFractionDigits: 2 }) + " دج";
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("ar-DZ");
}

export default function StatementPage() {
  const [store, setStore] = useState<Store | null>(null);
  const [orders, setOrders] = useState<DbOrder[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      const s = await fetchMyStore();
      setStore(s);
      if (s) {
        try {
          const [o, p] = await Promise.all([listOrders(s.slug), listPayouts(s.slug).catch(() => [])]);
          setOrders(o);
          setPayouts(p);
        } catch (e) {
          setErr("تعذّر تحميل الطلبات: " + ((e as { message?: string })?.message ?? ""));
        }
      }
    })()
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const st = useMemo(
    () => buildStatement(orders, commissionRateOf(store)),
    [orders, store]
  );
  const paidOut = useMemo(
    () => Math.round(payouts.reduce((a, p) => a + Number(p.amount), 0) * 100) / 100,
    [payouts]
  );
  const remaining = Math.round((st.netTotal - paidOut) * 100) / 100;

  if (!ready) return null;
  if (!store) {
    return (
      <main dir="rtl" className="p-10 text-center">
        <p className="mb-4">لا يوجد متجر بعد.</p>
        <Link href="/#register" className="rounded-xl bg-green-700 px-6 py-3 text-white">
          افتح متجرك
        </Link>
      </main>
    );
  }

  const inProgressGoods = st.inProgress.reduce(
    (a, o) => a + Math.max(0, o.total - (o.delivery_price ?? 0)),
    0
  );

  return (
    <main dir="rtl" className="mx-auto max-w-3xl p-5">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-green-700">كشف حساب {store.name}</h1>
          <p className="text-sm text-slate-500">
            نسبة العمولة الحالية: {st.rate}% على قيمة المنتجات (بدون التوصيل)
          </p>
        </div>
        <Link href="/dashboard" className="text-sm text-slate-500 underline">
          ← لوحة التحكم
        </Link>
      </div>

      {err && <p className="mb-4 rounded-xl bg-red-50 p-3 text-center text-sm text-red-600">{err}</p>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs text-slate-500">مبيعات مسلّمة</p>
          <p className="mt-1 text-lg font-black">{money(st.deliveredGoods)}</p>
          <p className="text-xs text-slate-400">{st.delivered.length} طلب</p>
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs text-slate-500">العمولة ({st.rate}%)</p>
          <p className="mt-1 text-lg font-black text-red-600">−{money(st.commissionTotal)}</p>
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs text-slate-500">صافي المستحق</p>
          <p className="mt-1 text-lg font-black text-green-700">{money(st.netTotal)}</p>
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs text-slate-500">المتبقي بعد التحويلات</p>
          <p className="mt-1 text-lg font-black">{money(remaining)}</p>
          <p className="text-xs text-slate-400">المحوّل: {money(paidOut)}</p>
        </div>
      </div>

      <h2 className="mb-3 mt-8 font-bold">الطلبات المسلّمة ({st.delivered.length})</h2>
      {st.delivered.length === 0 ? (
        <p className="rounded-2xl border bg-white p-6 text-center text-sm text-slate-500">
          لا توجد طلبات مسلّمة بعد — العمولة تُحسب على الطلبات المسلّمة فقط.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="p-3 text-right">التاريخ</th>
                <th className="p-3 text-right">الطلب</th>
                <th className="p-3 text-right">المنتجات</th>
                <th className="p-3 text-right">العمولة</th>
                <th className="p-3 text-right">الصافي</th>
              </tr>
            </thead>
            <tbody>
              {st.delivered.map((l) => (
                <tr key={l.order.id} className="border-t">
                  <td className="p-3 text-slate-500">{formatDate(l.order.created_at)}</td>
                  <td className="p-3">
                    {l.order.product_name} × {l.order.quantity}
                  </td>
                  <td className="p-3">{money(l.goods)}</td>
                  <td className="p-3 text-red-600">−{money(l.commission)}</td>
                  <td className="p-3 font-bold text-green-700">{money(l.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 rounded-2xl border bg-slate-50 p-4 text-sm text-slate-600">
        قيد التنفيذ: {st.inProgress.length} طلب بقيمة منتجات {money(inProgressGoods)} (لم تُحسب بعد)
        {st.cancelledCount > 0 ? ` • ملغاة: ${st.cancelledCount}` : ""}
      </div>

      <h2 className="mb-3 mt-8 font-bold">التحويلات المستلمة ({payouts.length})</h2>
      {payouts.length === 0 ? (
        <p className="rounded-2xl border bg-white p-6 text-center text-sm text-slate-500">
          لم تُسجَّل أي تحويلات بعد.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {payouts.map((p) => (
            <div key={p.id} className="flex items-center justify-between rounded-xl border bg-white p-3 text-sm">
              <div>
                <p className="font-bold">{money(Number(p.amount))}</p>
                {p.note && <p className="text-xs text-slate-500">{p.note}</p>}
              </div>
              <p className="text-slate-500">{formatDate(p.paid_at)}</p>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
