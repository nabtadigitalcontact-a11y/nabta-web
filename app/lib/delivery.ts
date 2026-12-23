import { supabase } from "./supabase";

export * from "./delivery-providers";

export type StoreDelivery = {
  store_slug: string;
  provider: string;
  credentials: Record<string, string>;
  from_wilaya: number | null;
  enabled: boolean;
  updated_at?: string;
};

export async function getStoreDelivery(slug: string): Promise<StoreDelivery | null> {
  const { data, error } = await supabase
    .from("store_delivery")
    .select("*")
    .eq("store_slug", slug)
    .maybeSingle();
  if (error) throw error;
  return (data as StoreDelivery | null) ?? null;
}

export async function saveStoreDelivery(input: {
  store_slug: string;
  provider: string;
  credentials: Record<string, string>;
  from_wilaya: number | null;
  enabled: boolean;
}): Promise<StoreDelivery> {
  const { data, error } = await supabase
    .from("store_delivery")
    .upsert(
      {
        store_slug: input.store_slug,
        provider: input.provider,
        credentials: input.credentials,
        from_wilaya: input.from_wilaya,
        enabled: input.enabled,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "store_slug" }
    )
    .select("*")
    .single();
  if (error) throw error;
  return data as StoreDelivery;
}

export type DeliveryCommune = { nameFr: string; nameAr: string; wilayaCode: number };

export type DeliveryDesk = {
  id: string;
  name: string;
  wilayaCode: number;
  communeName?: string;
  address?: string;
};

export type DeliveryApiResult<T = unknown> = {
  ok: boolean;
  status?: number;
  error?: string;
  data?: T;
};

export async function callDelivery<T = unknown>(
  payload: Record<string, unknown>
): Promise<DeliveryApiResult<T>> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token ?? "";
  try {
    const res = await fetch("/api/delivery", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    const json = (await res.json().catch(() => ({}))) as {
      error?: string;
      data?: T;
    } & T;
    if (!res.ok) {
      return { ok: false, status: res.status, error: json.error ?? "تعذّر تنفيذ الطلب." };
    }
    return { ok: true, data: (json.data ?? json) as T };
  } catch {
    return { ok: false, error: "تعذّر الاتصال بالخادم." };
  }
}
