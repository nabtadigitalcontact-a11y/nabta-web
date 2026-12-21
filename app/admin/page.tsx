"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  DOCUMENT_LABELS,
  REVIEW_LABELS,
  addPayout,
  isAdmin,
  listStores,
  reviewStore,
  setCommissionRate,
  reviewStatusOf,
  type ReviewStatus,
  type StoreSummary,
} from "../lib/stores";
import { subscriptionStatus } from "../lib/plans";
import { commissionRateOf } from "../lib/statement";
import { supabase } from "../lib/supabase";

type AdminIssue = {
  id: string;
  order_id: string;
  store_slug: string;
  product_name: string | null;
  kind: string;
  reason: string;
  description: string | null;
  images: string[];
  status: string;
  resolution_note: string | null;
  created_at: string;
};

const ISSUE_LABEL: Record<string, string> = {
  open: "قيد المعالجة",
  approved: "تمت الموافقة",
  rejected: "مرفوض",
  resolved: "تمت التسوية",
};

const FILTERS: { id: "all" | ReviewStatus; label: string }[] = [
  { id: "pending", label: "قيد المراجعة" },
  { id: "approved", label: "معتمد" },
  { id: "rejected", label: "مرفوض" },
  { id: "suspended", label: "موقوف" },
  { id: "all", label: "الكل" },
];

export default function AdminPage() {
  const [state, setState] = useState<"loading" | "denied" | "login" | "ready">("loading");
  const [email, setEmail] = useState("");
  const [stores, setStores] = useState<StoreSummary[]>([]);
  const [filter, setFilter] = useState<"all" | ReviewStatus>("pending");
  const [q, setQ] = useState("");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [rates, setRates] = useState<Record<string, string>>({});
  const [payAmounts, setPayAmounts] = useState<Record<string, string>>({});
  const [payNotes, setPayNotes] = useState<Record<string, string>>({});
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [issues, setIssues] = useState<AdminIssue[]>([]);
  const [issueNotes, setIssueNotes] = useState<Record<string, string>>({});
  const [issueBusy, setIssueBusy] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");

  const load = async () => {
    try {
      const list = await listStores();
      setStores(list);
    } catch (e) {
      setErr("تعذّر تحميل المتاجر: " + ((e as { message?: string })?.message ?? ""));
    }
    try {
      const { data, error } = await supabase
        .from("order_issues")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) {
        const msg = error.message ?? "";
        if (!/does not exist|relation/i.test(msg)) setErr("تعذّر تحميل النزاعات: " + msg);
      } else {
        setIssues((data ?? []) as AdminIssue[]);
      }
    } catch {}
  };

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      const mail = data.user?.email ?? "";
      setEmail(mail);
      if (!mail) {
        setState("login");
        return;
      }
      const ok = await isAdmin();
      if (!ok) {
        setState("denied");
        return;
      }
      setState("ready");
      await load();
    })().catch(() => setState("denied"));
  }, []);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: stores.length, pending: 0, approved: 0, rejected: 0, suspended: 0 };
    for (const s of stores) c[reviewStatusOf(s)] += 1;
    return c;
  }, [stores]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return stores.filter((s) => {
      const status = reviewStatusOf(s);
      if (filter !== "all" && status !== filter) return false;
      if (!term) return true;
      return (
        s.name.toLowerCase().includes(term) ||
        (s.owner ?? "").toLowerCase().includes(term) ||
        (s.wilaya ?? "").toLowerCase().includes(term) ||
        s.slug.toLowerCase().includes(term)
      );
    });
  }, [stores, filter, q]);

  const act = async (slug: string, status: ReviewStatus) => {
    if (busy) return;
    setBusy(slug);
    setErr("");
    try {
      await reviewStore(slug, status, notes[slug] ?? "");
      await load();
    } catch (e) {
      const detail = (e as { message?: string })?.message ?? "";
      const missing = /does not exist|column|policy/i.test(detail);
      setErr(
        "تعذّر تحديث الحالة: " +
          detail +
          (missing ? " — شغّل ملف supabase/migrations/003_admin_review.sql على قاعدة البيانات أولاً." : "")
      );
    } finally {
      setBusy(null);
    }
  };

  const saveRate = async (slug: string) => {
    if (rowBusy) return;
    setRowBusy(slug);
    setErr("");
    try {
      const rate = parseFloat((rates[slug] ?? "").replace(",", "."));
      if (!Number.isFinite(rate)) throw new Error("أدخل نسبة صحيحة.");
      await setCommissionRate(slug, rate);
      await load();
      setRates((r) => ({ ...r, [slug]: "" }));
    } catch (e) {
      setErr("تعذّر حفظ نسبة العمولة: " + ((e as { message?: string })?.message ?? ""));
    } finally {
      setRowBusy(null);
    }
  };

  const recordPayout = async (slug: string) => {
    if (rowBusy) return;
    setRowBusy(slug);
    setErr("");
    try {
      const amount = parseFloat((payAmounts[slug] ?? "").replace(",", "."));
      await addPayout(slug, amount, payNotes[slug]);
      await load();
      setPayAmounts((a) => ({ ...a, [slug]: "" }));
      setPayNotes((n) => ({ ...n, [slug]: "" }));
    } catch (e) {
      const detail = (e as { message?: string })?.message ?? "";
      const missing = /does not exist|relation|policy/i.test(detail);
      setErr(
        "تعذّر تسجيل التحويل: " +
          detail +
          (missing ? " — شغّل ملف supabase/migrations/004_commissions.sql على قاعدة البيانات أولاً." : "")
      );
    } finally {
      setRowBusy(null);
    }
  };

  const resolveIssue = async (id: string, status: "approved" | "rejected" | "resolved") => {
    if (issueBusy) return;
    setIssueBusy(id);
    setErr("");
    try {
      const note = (issueNotes[id] ?? "").trim();
      const { error } = await supabase
        .from("order_issues")
        .update({
          status,
          resolution_note: note ? note : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (error) throw error;
      await load();
      setIssueNotes((n) => ({ ...n, [id]: "" }));
    } catch (e) {
      setErr("تعذّر تحديث حالة النزاع: " + ((e as { message?: string })?.message ?? ""));
    } finally {
      setIssueBusy(null);
    }
  };

  if (state === "loading") return null;

  if (state === "login") {
    return (
      <main dir="rtl" className="p-10 text-center">
        <p className="mb-4">سجّل الدخول بحساب الإدارة للمتابعة.</p>
        <Link href="/login" className="rounded-xl bg-green-700 px-6 py-3 text-white">
          تسجيل الدخول
        </Link>
      </main>
    );
  }

  if (state === "denied") {
    return (
      <main dir="rtl" className="mx-auto max-w-md p-10 text-center">
        <div className="rounded-3xl border bg-white p-8 shadow-sm">
          <p className="text-4xl">🔒</p>
          <h1 className="mt-3 text-xl font-black text-slate-800">ليس لديك صلاحية الإدارة</h1>
          <p className="mt-2 text-sm text-slate-600">
            بريدك الحالي: <span dir="ltr" className="font-bold">{email}</span>
          </p>
          <p className="mt-3 text-sm text-slate-600">
            لإضافته كمدير، شغّل في Supabase:
          </p>
          <pre dir="ltr" className="mt-2 overflow-x-auto rounded-xl bg-slate-900 p-3 text-xs text-left text-white">
{`insert into public.admins (email) values ('${email}') on conflict do nothing;`}
          </pre>
          <p className="mt-3 text-xs text-slate-400">
            (يتطلب تشغيل ملف supabase/migrations/003_admin_review.sql أولاً)
          </p>
        </div>
      </main>
    );
  }

  const badge = (status: ReviewStatus) =>
    status === "approved"
      ? "bg-green-100 text-green-800"
      : status === "pending"
      ? "bg-amber-100 text-amber-800"
      : "bg-red-100 text-red-700";

  return (
    <main dir="rtl" className="mx-auto max-w-4xl p-5">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="" className="h-9 w-9" />
          <h1 className="text-2xl font-black text-green-700">لوحة الإدارة</h1>
        </div>
        <Link href="/" className="text-sm text-slate-500 underline">
          الصفحة الرئيسية
        </Link>
      </div>

      {err && <p className="mb-4 rounded-xl bg-red-50 p-3 text-center text-sm text-red-600">{err}</p>}

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={
              "rounded-xl border px-4 py-2 text-sm font-bold " +
              (filter === f.id
                ? "border-green-700 bg-green-700 text-white"
                : "border-slate-300 bg-white text-slate-600")
            }
          >
            {f.label} ({counts[f.id] ?? 0})
          </button>
        ))}
      </div>

      <input
        className="mb-5 w-full rounded-xl border border-slate-300 bg-white p-3 text-right outline-none focus:border-green-600"
        placeholder="بحث: اسم المتجر، التاجر، الولاية..."
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      {filtered.length === 0 && (
        <p className="rounded-2xl border bg-white p-8 text-center text-slate-500">لا توجد متاجر هنا.</p>
      )}

      <div className="flex flex-col gap-4">
        {filtered.map((s) => {
          const status = reviewStatusOf(s);
          const sub = subscriptionStatus({
            subscription_plan: s.subscription_plan ?? null,
            subscription_expires_at: s.subscription_expires_at ?? null,
          });
          return (
            <div key={s.slug} className="rounded-2xl border bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black">{s.name}</h2>
                  <p className="text-sm text-slate-500">
                    /market/{s.slug} • {s.owner ?? "—"} • {s.phone ?? ""}
                    {s.wilaya ? ` • ${s.wilaya}` : ""}
                  </p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge(status)}`}>
                  {REVIEW_LABELS[status]}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                <span className="rounded-lg bg-slate-100 px-2 py-1">
                  الكود: {s.verified_at ? "مفعّل ✓" : s.verified_at === null ? "لم يُؤكَّد" : "—"}
                </span>
                <span className="rounded-lg bg-slate-100 px-2 py-1">
                  الاشتراك: {sub.active ? `نشط (${sub.plan?.name ?? ""})` : s.subscription_expires_at ? "منتهي" : "غير مشترك"}
                </span>
                <span className="rounded-lg bg-slate-100 px-2 py-1">
                  المنتجات: {s.product_count ?? 0}
                </span>
              </div>

              <div className="mt-3 text-sm">
                {s.document_url ? (
                  <a
                    href={s.document_url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-blue-600 underline"
                  >
                    عرض الوثيقة ({s.document_type ? DOCUMENT_LABELS[s.document_type] : "وثيقة"})
                  </a>
                ) : (
                  <span className="text-slate-400">لم تُرسل وثيقة التوثيق بعد.</span>
                )}
                {s.review_note && (
                  <p className="mt-1 text-slate-500">ملاحظة المراجعة: {s.review_note}</p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <input
                  className="flex-1 rounded-lg border border-slate-300 p-2 text-sm"
                  placeholder="ملاحظة (اختياري) عند الرفض أو الإيقاف"
                  value={notes[s.slug] ?? ""}
                  onChange={(e) => setNotes({ ...notes, [s.slug]: e.target.value })}
                />
                <button
                  onClick={() => act(s.slug, "approved")}
                  disabled={busy !== null || status === "approved"}
                  className="rounded-lg bg-green-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
                >
                  قبول
                </button>
                <button
                  onClick={() => act(s.slug, "rejected")}
                  disabled={busy !== null || status === "rejected"}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
                >
                  رفض
                </button>
                <button
                  onClick={() => act(s.slug, "suspended")}
                  disabled={busy !== null || status === "suspended"}
                  className="rounded-lg bg-slate-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
                >
                  إيقاف
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t pt-3 text-sm">
                <span className="text-slate-500">نسبة العمولة:</span>
                <input
                  inputMode="decimal"
                  className="w-20 rounded-lg border border-slate-300 p-2 text-center"
                  placeholder={String(commissionRateOf(s))}
                  value={rates[s.slug] ?? ""}
                  onChange={(e) => setRates({ ...rates, [s.slug]: e.target.value })}
                />
                <span className="text-slate-500">%</span>
                <button
                  onClick={() => saveRate(s.slug)}
                  disabled={rowBusy !== null}
                  className="rounded-lg bg-green-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
                >
                  حفظ النسبة (الحالية {commissionRateOf(s)}%)
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <input
                  inputMode="decimal"
                  className="w-32 rounded-lg border border-slate-300 p-2"
                  placeholder="مبلغ التحويل (دج)"
                  value={payAmounts[s.slug] ?? ""}
                  onChange={(e) => setPayAmounts({ ...payAmounts, [s.slug]: e.target.value })}
                />
                <input
                  className="flex-1 rounded-lg border border-slate-300 p-2"
                  placeholder="ملاحظة التحويل (اختياري)"
                  value={payNotes[s.slug] ?? ""}
                  onChange={(e) => setPayNotes({ ...payNotes, [s.slug]: e.target.value })}
                />
                <button
                  onClick={() => recordPayout(s.slug)}
                  disabled={rowBusy !== null}
                  className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
                >
                  تسجيل تحويل
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="mb-3 mt-10 text-xl font-black text-green-700">
        الإرجاع والنزاعات ({issues.length})
      </h2>
      {issues.length === 0 ? (
        <p className="rounded-2xl border bg-white p-6 text-center text-sm text-slate-500">
          لا توجد طلبات إرجاع أو نزاعات.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {issues.map((it) => (
            <div key={it.id} className="rounded-2xl border bg-white p-5 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-base font-black">
                    {it.kind === "return" ? "طلب إرجاع" : "نزاع"} — {it.product_name ?? ""}
                  </p>
                  <p className="text-slate-500">
                    متجر: {it.store_slug} • {new Date(it.created_at).toLocaleDateString("ar-DZ")}
                  </p>
                </div>
                <span
                  className={
                    "rounded-full px-3 py-1 text-xs font-bold " +
                    (it.status === "open"
                      ? "bg-amber-100 text-amber-800"
                      : it.status === "rejected"
                      ? "bg-red-100 text-red-700"
                      : "bg-green-100 text-green-800")
                  }
                >
                  {ISSUE_LABEL[it.status] ?? it.status}
                </span>
              </div>
              <p className="mt-2">
                <span className="font-bold">السبب:</span> {it.reason}
              </p>
              {it.description && <p className="mt-1 text-slate-600">{it.description}</p>}
              {it.images?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {it.images.map((u, i) => (
                    <a key={i} href={u} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={u} alt="" className="h-16 w-16 rounded-lg object-cover" />
                    </a>
                  ))}
                </div>
              )}
              {it.resolution_note && (
                <p className="mt-2 text-slate-500">ملاحظة سابقة: {it.resolution_note}</p>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <input
                  className="flex-1 rounded-lg border border-slate-300 p-2 text-sm"
                  placeholder="ملاحظة التسوية (اختياري)"
                  value={issueNotes[it.id] ?? ""}
                  onChange={(e) => setIssueNotes({ ...issueNotes, [it.id]: e.target.value })}
                />
                <button
                  onClick={() => resolveIssue(it.id, "approved")}
                  disabled={issueBusy !== null || it.status === "approved"}
                  className="rounded-lg bg-green-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
                >
                  قبول الإرجاع
                </button>
                <button
                  onClick={() => resolveIssue(it.id, "resolved")}
                  disabled={issueBusy !== null || it.status === "resolved"}
                  className="rounded-lg bg-slate-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
                >
                  تمت التسوية
                </button>
                <button
                  onClick={() => resolveIssue(it.id, "rejected")}
                  disabled={issueBusy !== null || it.status === "rejected"}
                  className="rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
                >
                  رفض
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
