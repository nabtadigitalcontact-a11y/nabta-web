"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  fetchMyStore,
  listOrders,
  type DbOrder,
  type Store,
} from "../lib/stores";
import { supabase } from "../lib/supabase";

type IssueLite = { id: string; order_id: string; status: string };

const MONTHS_AR = [
  "جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان",
  "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

function money(n: number): string {
  return n.toLocaleString("ar-DZ", { maximumFractionDigits: 0 }) + " دج";
}

export default function StatsPage() {
  const [store, setStore] = useState<Store | null>(null);
  const [orders, setOrders] = useState<DbOrder[]>([]);
  const [issues, setIssues] = useState<IssueLite[]>([]);
  const [ready, setReady] = useState(false);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      const s = await fetchMyStore();
      setNowMs(Date.now());
      setStore(s);
      if (!s) return;
      try {
        const o = await listOrders(s.slug);
        setOrders(o);
      } catch (e) {
        setErr("تعذّر تحميل الطلبات: " + ((e as { message?: string })?.message ?? ""));
      }
      try {
        const { data, error } = await supabase
          .from("order_issues")
          .select("id,order_id,status")
          .eq("store_slug", s.slug);
        if (error) {
          if (!/does not exist|relation/i.test(error.message ?? "")) {
            setErr("تعذّر تحميل النزاعات: " + error.message);
          }
        } else {
          setIssues((data ?? []) as IssueLite[]);
        }
      } catch {}
    })()
      .catch(() => {})
      .finally(() => {
        setNowMs(Date.now());
        setReady(true);
      });
  }, []);

  const stats = useMemo(() => {
    const delivered = orders.filter((o) => o.status === "delivered");
    const cancelled = orders.filter((o) => o.status === "cancelled");
    const inProgress = orders.filter(
      (o) => o.status !== "delivered" && o.status !== "cancelled"
    );

    const goods = (o: DbOrder) => Math.max(0, (o.total ?? 0) - (o.delivery_price ?? 0));

    const sales = delivered.reduce((a, o) => a + goods(o), 0);

    // Top products (delivered)
    const byProduct = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const o of delivered) {
      const cur = byProduct.get(o.product_name) ?? { name: o.product_name, qty: 0, revenue: 0 };
      cur.qty += o.quantity;
      cur.revenue += goods(o);
      byProduct.set(o.product_name, cur);
    }
    const topProducts = Array.from(byProduct.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    // Per wilaya
    const byWilaya = new Map<
      string,
      { wilaya: string; orders: number; delivered: number; sales: number; issues: number }
    >();
    for (const o of orders) {
      const w = (o.wilaya || "غير محدد").trim();
      const cur =
        byWilaya.get(w) ?? { wilaya: w, orders: 0, delivered: 0, sales: 0, issues: 0 };
      cur.orders += 1;
      if (o.status === "delivered") {
        cur.delivered += 1;
        cur.sales += goods(o);
      }
      byWilaya.set(w, cur);
    }
    const orderWilaya = new Map(orders.map((o) => [o.id, (o.wilaya || "غير محدد").trim()]));
    for (const it of issues) {
      const w = orderWilaya.get(it.order_id);
      if (!w) continue;
      const cur = byWilaya.get(w);
      if (cur) cur.issues += 1;
    }
    const wilayaRows = Array.from(byWilaya.values()).sort((a, b) => b.orders - a.orders);

    // Last 6 months (delivered sales)
    const now = new Date(nowMs ?? 0);
    const months: { key: string; label: string; total: number }[] = [];
    if (nowMs !== null) {
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.push({
          key: `${d.getFullYear()}-${d.getMonth()}`,
          label: `${MONTHS_AR[d.getMonth()]} ${d.getFullYear()}`,
          total: 0,
        });
      }
    }
    const monthIndex = new Map(months.map((m, i) => [m.key, i]));
    for (const o of delivered) {
      const d = new Date(o.created_at);
      const idx = monthIndex.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (idx !== undefined) months[idx].total += goods(o);
    }
    const maxMonth = Math.max(1, ...months.map((m) => m.total));

    // Order status distribution
    const statusCounts: Record<string, number> = {
      new: 0, confirmed: 0, shipped: 0, delivered: 0, cancelled: 0,
    };
    for (const o of orders) statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1;

    const deliveredCount = delivered.length;
    const issuesCount = issues.length;
    const issueRate = deliveredCount > 0 ? (issuesCount / deliveredCount) * 100 : 0;

    return {
      deliveredCount,
      cancelledCount: cancelled.length,
      inProgressCount: inProgress.length,
      sales,
      topProducts,
      wilayaRows,
      months,
      maxMonth,
      statusCounts,
      issuesCount,
      issueRate,
    };
  }, [orders, issues, nowMs]);

  if (!ready || nowMs === null) return null;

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

  const STATUS_LABEL: Record<string, string> = {
    new: "جديد",
    confirmed: "مؤكد",
    shipped: "تم الشحن",
    delivered: "تم التسليم",
    cancelled: "ملغى",
  };

  return (
    <main dir="rtl" className="mx-auto max-w-4xl p-5">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-green-700">إحصائيات {store.name}</h1>
          <p className="text-sm text-slate-500">نظرة سريعة على أداء متجرك</p>
        </div>
        <Link href="/dashboard" className="text-sm text-slate-500 underline">
          ← لوحة التحكم
        </Link>
      </div>

      {err && <p className="mb-4 rounded-xl bg-red-50 p-3 text-center text-sm text-red-600">{err}</p>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs text-slate-500">إجمالي الطلبات</p>
          <p className="mt-1 text-2xl font-black">{orders.length}</p>
          <p className="text-xs text-slate-400">
            {stats.deliveredCount} مسلّم • {stats.inProgressCount} قيد التنفيذ
          </p>
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs text-slate-500">المبيعات المسلّمة</p>
          <p className="mt-1 text-2xl font-black text-green-700">{money(stats.sales)}</p>
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs text-slate-500">الطلبات الملغاة</p>
          <p className="mt-1 text-2xl font-black text-red-600">{stats.cancelledCount}</p>
        </div>
        <div className="rounded-2xl border bg-white p-4">
          <p className="text-xs text-slate-500">الإرجاع والنزاعات</p>
          <p className="mt-1 text-2xl font-black text-amber-700">{stats.issuesCount}</p>
          <p className="text-xs text-slate-400">
            {stats.deliveredCount > 0 ? `${stats.issueRate.toFixed(1)}% من الطلبات المسلّمة` : "—"}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border bg-white p-5">
          <h2 className="mb-3 font-black">الأكثر مبيعاً</h2>
          {stats.topProducts.length === 0 ? (
            <p className="text-sm text-slate-500">لا توجد مبيعات مسلّمة بعد.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {stats.topProducts.map((p, i) => (
                <div key={p.name} className="flex items-center justify-between gap-2 text-sm">
                  <span>
                    <span className="ml-1 font-black text-slate-400">{i + 1}.</span>{" "}
                    {p.name}
                  </span>
                  <span className="text-slate-500">
                    {p.qty} قطعة • {money(p.revenue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border bg-white p-5">
          <h2 className="mb-3 font-black">الطلبات حسب الحالة</h2>
          <div className="flex flex-col gap-2">
            {Object.entries(stats.statusCounts).map(([k, v]) => (
              <div key={k} className="flex items-center gap-3 text-sm">
                <span className="w-20 text-slate-600">{STATUS_LABEL[k] ?? k}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-green-600"
                    style={{
                      width: `${orders.length > 0 ? Math.round((v / orders.length) * 100) : 0}%`,
                    }}
                  />
                </div>
                <span className="w-8 text-left font-bold">{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 rounded-2xl border bg-white p-5">
        <h2 className="mb-4 font-black">المبيعات آخر 6 أشهر</h2>
        <div className="flex h-40 items-end gap-3">
          {stats.months.map((m) => (
            <div key={m.key} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-[10px] text-slate-500">
                {m.total > 0 ? Math.round(m.total).toLocaleString("ar-DZ") : ""}
              </span>
              <div
                className="w-full rounded-t-lg bg-green-600"
                style={{ height: `${Math.max(2, Math.round((m.total / stats.maxMonth) * 100))}%` }}
                title={money(m.total)}
              />
              <span className="text-[10px] text-slate-500">{m.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 overflow-x-auto rounded-2xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="p-3 text-right">الولاية</th>
              <th className="p-3 text-right">الطلبات</th>
              <th className="p-3 text-right">المسلّمة</th>
              <th className="p-3 text-right">المبيعات</th>
              <th className="p-3 text-right">نسبة الإرجاع/النزاع</th>
            </tr>
          </thead>
          <tbody>
            {stats.wilayaRows.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-slate-500">
                  لا توجد طلبات بعد.
                </td>
              </tr>
            )}
            {stats.wilayaRows.map((w) => (
              <tr key={w.wilaya} className="border-t">
                <td className="p-3 font-bold">{w.wilaya}</td>
                <td className="p-3">{w.orders}</td>
                <td className="p-3">{w.delivered}</td>
                <td className="p-3">{money(w.sales)}</td>
                <td className="p-3">
                  {w.delivered > 0 ? `${((w.issues / w.delivered) * 100).toFixed(1)}%` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
