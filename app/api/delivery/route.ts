import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { WILAYAS } from "../../lib/algeria";
import { DELIVERY_PROVIDERS } from "../../lib/delivery-providers";


const FREESHIP = "https://freeship.dzbuild.com";

class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

type Body = {
  action?: string;
  orderId?: string;
  provider?: string;
  credentials?: Record<string, unknown>;
  fromWilaya?: number | string | null;
  wilayaCode?: number | string | null;
  communeName?: string;
  addressLine?: string;
  stopDeskId?: string;
};

type OrderRow = {
  id: string;
  store_slug: string;
  product_name: string;
  quantity: number;
  customer_name: string;
  customer_phone: string;
  wilaya: string;
  commune: string | null;
  delivery_type: string;
  total: number;
  status: string;
  delivery_company?: string | null;
  tracking_number?: string | null;
  delivery_status?: string | null;
};

type DeliveryCfg = {
  provider: string;
  credentials: Record<string, string> | null;
  from_wilaya: number | null;
  enabled: boolean;
};

function getEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new ApiError(500, "إعدادات Supabase غير مضبوطة على الخادم.");
  return { url, anon };
}

async function requireUser(req: Request) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) throw new ApiError(401, "يجب تسجيل الدخول.");
  const { url, anon } = getEnv();
  const sb = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) throw new ApiError(401, "جلسة الدخول غير صالحة.");
  return { sb, user: data.user };
}

let wilayaLookup: Promise<Map<number, { shipAs?: number }>> | null = null;

async function getWilayaMap(): Promise<Map<number, { shipAs?: number }>> {
  if (!wilayaLookup) {
    wilayaLookup = (async () => {
      const map = new Map<number, { shipAs?: number }>();
      try {
        const res = await fetch(`${FREESHIP}/v1/wilayas?all=1`);
        const arr = (await res.json()) as { code: number; shipAs?: number }[];
        for (const w of arr) map.set(Number(w.code), { shipAs: w.shipAs });
      } catch {}
      return map;
    })();
  }
  return wilayaLookup;
}

async function courierWilayaCode(code: number): Promise<number> {
  const map = await getWilayaMap();
  return map.get(code)?.shipAs ?? code;
}

function cleanCredentials(provider: string, raw: unknown): Record<string, string> {
  const info = DELIVERY_PROVIDERS.find((p) => p.key === provider);
  if (!info) throw new ApiError(400, "شركة توصيل غير معروفة.");
  if (!info.integrated) throw new ApiError(400, "اختر شركة توصيل مدعومة.");
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const f of info.fields) {
    const v = src[f.key];
    if (typeof v === "string" && v.trim()) out[f.key] = v.trim();
  }
  for (const f of info.fields) {
    if (!out[f.key]) throw new ApiError(400, `أدخل ${f.label}.`);
  }
  return out;
}

async function freePost(path: string, body: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${FREESHIP}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(502, "تعذّر الوصول إلى خدمة التوصيل، تحقّق من الاتصال.");
  }
  const json = (await res.json().catch(() => null)) as
    | { error?: { code?: string; message?: string; fields?: Record<string, string> } }
    | null;
  if (!res.ok) {
    const err = json?.error;
    const code = err?.code ?? "";
    const msg = err?.message ?? "";
    if (code === "COURIER_ERROR" || code === "HTTP_ERROR")
      throw new ApiError(422, "رفضت شركة التوصيل الطلب: " + (msg || "سبب غير معروف"));
    if (code === "CONFIGURATION_ERROR")
      throw new ApiError(422, "بيانات اعتماد شركة التوصيل غير صحيحة أو ناقصة.");
    if (code === "NOT_SUPPORTED") throw new ApiError(422, "شركة التوصيل لا تدعم هذه العملية.");
    if (code === "invalid_phone") throw new ApiError(422, "رقم هاتف الزبون غير صالح لشركة التوصيل.");
    if (res.status === 429) throw new ApiError(429, "خدمة التوصيل مشغولة، أعد المحاولة بعد قليل.");
    if (code === "VALIDATION_ERROR") {
      const fields = err?.fields ? Object.values(err.fields).slice(0, 2).join(" — ") : "";
      throw new ApiError(422, "بيانات الطرد غير مكتملة" + (fields ? ": " + fields : "."));
    }
    throw new ApiError(502, "خطأ من خدمة التوصيل" + (msg ? ": " + msg : "."));
  }
  return json;
}

async function loadOrderAndSettings(sb: SupabaseClient, orderId: string) {
  if (!orderId) throw new ApiError(400, "رقم الطلب مفقود.");
  const { data: order, error } = await sb
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw new ApiError(500, "تعذّر قراءة الطلب.");
  if (!order) throw new ApiError(404, "الطلب غير موجود أو لا تملك صلاحيته.");
  const o = order as OrderRow;
  const { data: cfgRow, error: cfgErr } = await sb
    .from("store_delivery")
    .select("*")
    .eq("store_slug", o.store_slug)
    .maybeSingle();
  if (cfgErr) throw new ApiError(500, "تعذّر قراءة إعدادات التوصيل.");
  const cfg = (cfgRow as DeliveryCfg | null) ?? null;
  if (!cfg) throw new ApiError(400, "اربط شركة التوصيل من إعدادات المتجر أولاً.");
  const info = DELIVERY_PROVIDERS.find((p) => p.key === cfg.provider);
  if (!info || !info.integrated)
    throw new ApiError(400, "شركة التوصيل المضبوطة لا تدعم إنشاء الطرود.");
  return { o, cfg, info };
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as Body;
    const action = body.action;

    if (action === "communes") {
      const code = Number(body.wilayaCode);
      if (!Number.isInteger(code) || code < 1 || code > 69)
        throw new ApiError(400, "ولاية غير صحيحة.");
      const res = await fetch(`${FREESHIP}/v1/communes?wilaya=${code}`);
      const arr = await res.json().catch(() => []);
      if (!res.ok) throw new ApiError(502, "تعذّر جلب قائمة البلديات من خدمة التوصيل.");
      return NextResponse.json({ data: arr });
    }

    const { sb, user } = await requireUser(req);

    if (action === "test") {
      const provider = String(body.provider ?? "");
      const info = DELIVERY_PROVIDERS.find((p) => p.key === provider);
      if (!info || !info.integrated) throw new ApiError(400, "اختر شركة توصيل مدعومة.");
      const creds = cleanCredentials(provider, body.credentials);
      let origin = Number(body.fromWilaya) || 16;
      if (!Number.isInteger(origin) || origin < 1 || origin > 69) origin = 16;
      origin = await courierWilayaCode(origin);
      const payload: Record<string, unknown> = {
        courier: provider,
        credentials: creds,
        query: { fromWilaya: origin, toWilaya: origin, deliveryType: "home" },
      };
      if (provider === "yalidine") payload.options = { fromWilaya: origin };
      const rate = await freePost("/v1/rates", payload);
      return NextResponse.json({ data: { ok: true, provider, user: user.email ?? "", rate } });
    }

    if (action === "create") {
      const { o, cfg, info } = await loadOrderAndSettings(sb, String(body.orderId ?? ""));
      const creds = cleanCredentials(cfg.provider, cfg.credentials);
      if (o.tracking_number)
        throw new ApiError(409, `لهذا الطلب طرد مسجّل مسبقًا (${o.tracking_number}).`);

      const w = WILAYAS.find((x) => x.name === o.wilaya);
      const ourCode = w ? parseInt(w.code, 10) : NaN;
      if (!Number.isFinite(ourCode)) throw new ApiError(400, "ولاية الطلب غير معروفة.");
      const wilayaCode = await courierWilayaCode(ourCode);

      if (info.needsOriginWilaya && !cfg.from_wilaya)
        throw new ApiError(400, "اختر ولاية انطلاق الطرود في إعدادات التوصيل.");

      const deliveryType = o.delivery_type === "office" ? "stopdesk" : "home";
      const communeName = String(body.communeName ?? o.commune ?? "").trim();
      if (!communeName) throw new ApiError(400, "اختر بلدية التوصيل.");
      let addressLine = "";
      if (deliveryType === "home") {
        addressLine = String(body.addressLine ?? "").trim();
        if (addressLine.length < 3)
          throw new ApiError(400, "أدخل عنوان التوصيل (الحي، الشارع، رقم المنزل).");
      }
      const stopDeskId = String(body.stopDeskId ?? "").trim();
      if (deliveryType === "stopdesk" && !stopDeskId)
        throw new ApiError(400, "اختر مركز الاستلام (المكتب).");

      const fromWilaya = cfg.from_wilaya ? await courierWilayaCode(cfg.from_wilaya) : null;
      const payload: Record<string, unknown> = {
        courier: cfg.provider,
        credentials: creds,
        ...(cfg.provider === "yalidine" ? { options: { fromWilaya: fromWilaya ?? 16 } } : {}),
        order: {
          reference: o.id,
          recipient: {
            fullName: String(o.customer_name || "").trim().slice(0, 120),
            phone: String(o.customer_phone || "").trim(),
            wilayaCode,
            communeName,
            ...(deliveryType === "home" ? { addressLine } : {}),
          },
          deliveryType,
          ...(deliveryType === "stopdesk" ? { stopDeskId } : {}),
          productList: `${o.product_name} × ${o.quantity}`.slice(0, 500),
          codAmount: Math.max(0, Math.round(Number(o.total) || 0)),
          freeShipping: true,
        },
      };

      const result = (await freePost("/v1/orders", payload)) as {
        trackingNumber?: string;
        status?: string;
        labelUrl?: string;
      };
      if (!result?.trackingNumber)
        throw new ApiError(502, "لم تُرجع شركة التوصيل رقم التتبع.");

      const patch: Record<string, unknown> = {
        delivery_company: cfg.provider,
        tracking_number: result.trackingNumber,
        delivery_status: result.status ?? "created",
        delivery_label_url: result.labelUrl ?? null,
        shipped_at: new Date().toISOString(),
      };
      if (o.status === "new" || o.status === "confirmed") patch.status = "shipped";

      const { data: updated, error: upErr } = await sb
        .from("orders")
        .update(patch)
        .eq("id", o.id)
        .select("*")
        .maybeSingle();
      if (upErr)
        throw new ApiError(
          500,
          `أُنشئ الطرد (${result.trackingNumber}) لكن تعذّر حفظ رقم التتبع: ${upErr.message}`
        );
      return NextResponse.json({
        data: { order: updated, labelUrl: result.labelUrl ?? null },
      });
    }

    if (action === "track") {
      const { o, cfg } = await loadOrderAndSettings(sb, String(body.orderId ?? ""));
      if (!o.tracking_number) throw new ApiError(400, "لا يوجد رقم تتبع لهذا الطلب.");
      const creds = cleanCredentials(cfg.provider, cfg.credentials);
      const r = (await freePost("/v1/track", {
        courier: cfg.provider,
        credentials: creds,
        trackingNumber: o.tracking_number,
      })) as { status?: string; events?: unknown[] };
      const st = r.status ?? "unknown";
      const patch: Record<string, unknown> = { delivery_status: st };
      if (st === "delivered" && o.status !== "delivered") patch.status = "delivered";
      const { data: updated, error: upErr } = await sb
        .from("orders")
        .update(patch)
        .eq("id", o.id)
        .select("*")
        .maybeSingle();
      if (upErr) throw new ApiError(500, "تعذّر حفظ حالة التوصيل.");
      return NextResponse.json({
        data: { status: st, events: r.events ?? [], order: updated },
      });
    }

    if (action === "desks") {
      const { o, cfg, info } = await loadOrderAndSettings(sb, String(body.orderId ?? ""));
      const creds = cleanCredentials(cfg.provider, cfg.credentials);
      const w = WILAYAS.find((x) => x.name === o.wilaya);
      const ourCode = w ? parseInt(w.code, 10) : NaN;
      if (!Number.isFinite(ourCode)) throw new ApiError(400, "ولاية الطلب غير معروفة.");
      const wilayaCode = await courierWilayaCode(ourCode);
      const payload: Record<string, unknown> = {
        courier: cfg.provider,
        credentials: creds,
        wilayaCode,
      };
      if (cfg.provider === "yalidine" && cfg.from_wilaya) {
        payload.options = { fromWilaya: await courierWilayaCode(cfg.from_wilaya) };
      }
      void info;
      const desks = await freePost("/v1/desks", payload);
      return NextResponse.json({ data: desks });
    }

    throw new ApiError(400, "إجراء غير معروف.");
  } catch (e) {
    if (e instanceof ApiError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ error: "حدث خطأ غير متوقع." }, { status: 500 });
  }
}
