import { supabase } from "./supabase";
import { planById, type PlanId } from "./plans";

export type Product = { id: number; name: string; price: number; img: string };
export type Store = {
  slug: string;
  name: string;
  owner: string;
  phone: string;
  wilaya: string;
  products: Product[];
  subscription_plan?: string | null;
  subscription_started_at?: string | null;
  subscription_expires_at?: string | null;
  verified_at?: string | null;
  verification_method?: string | null;
  review_status?: ReviewStatus | null;
  document_type?: DocumentType | null;
  document_url?: string | null;
  document_uploaded_at?: string | null;
  review_note?: string | null;
  reviewed_at?: string | null;
  commission_rate?: number | string | null;
};

const K = "nabta-stores";
const C = "nabta-current";

export function all(): Record<string, Store> {
  try {
    return JSON.parse(localStorage.getItem(K) || "{}");
  } catch {
    return {};
  }
}

export function save(s: Store) {
  try {
    const a = all();
    a[s.slug] = s;
    localStorage.setItem(K, JSON.stringify(a));
  } catch {}
}

export function get(slug: string): Store | null {
  return all()[slug] || null;
}

export function current(): string | null {
  try {
    return localStorage.getItem(C);
  } catch {
    return null;
  }
}

export function setCurrent(slug: string) {
  try {
    localStorage.setItem(C, slug);
  } catch {}
}

export function uniqueSlug(name: string): string {
  const base =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
      .replace(/^-+|-+$/g, "") || "store";
  const a = all();
  let s = base,
    i = 2;
  while (a[s]) s = base + "-" + i++;
  return s;
}

export function waNumber(p: string): string {
  const d = p.replace(/\D/g, "");
  return d.startsWith("0") ? "213" + d.slice(1) : d;
}

export type DbProduct = {
  id: string;
  name: string;
  price: number;
  image_url: string | null;
  images: string[];
  sizes: string[];
  colors: string[];
  store_slug: string;
  featured?: boolean | null;
  featured_until?: string | null;
  stock?: number | null;
  low_stock_threshold?: number | null;
};

export type FeaturedProduct = DbProduct & { store_name?: string };

export async function listProducts(slug: string): Promise<DbProduct[]> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("store_slug", slug)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function addProduct(
  slug: string,
  p: {
    name: string;
    price: number;
    images: string[];
    sizes: string[];
    colors: string[];
    stock?: number | null;
  }
) {
  const row: Record<string, unknown> = {
    name: p.name,
    price: p.price,
    images: p.images,
    image_url: p.images[0] ?? null,
    sizes: p.sizes,
    colors: p.colors,
    store_slug: slug,
  };
  if (p.stock !== undefined) row.stock = p.stock;
  const { error } = await supabase.from("products").insert(row);
  if (error) throw error;
}

export async function setProductStock(id: string, stock: number | null): Promise<void> {
  const { error } = await supabase.from("products").update({ stock }).eq("id", id);
  if (error) throw error;
}

export function isLowStock(p: {
  stock?: number | null;
  low_stock_threshold?: number | null;
}): boolean {
  if (p.stock === null || p.stock === undefined) return false;
  return p.stock <= (p.low_stock_threshold ?? 3);
}

export async function reserveStock(
  orderId: string,
  phone: string,
  productId: string
): Promise<{ ok?: boolean; stock?: number | null; error?: string }> {
  const { data, error } = await supabase.rpc("reserve_stock", {
    p_order_id: orderId,
    p_phone: phone,
    p_product_id: productId,
  });
  if (error) throw error;
  return (data ?? {}) as { ok?: boolean; stock?: number | null; error?: string };
}

export async function removeProduct(id: string) {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw error;
}

export async function fetchStore(slug: string): Promise<Store | null> {
  const { data, error } = await supabase
    .from("stores")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (error || !data) return null;
  return { ...(data as Omit<Store, "products">), products: [] } as Store;
}

export async function fetchMyStore(): Promise<Store | null> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return null;
  const { data, error } = await supabase
    .from("stores")
    .select("*")
    .eq("owner_id", u.user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) return null;
  return { ...(data as Omit<Store, "products">), products: [] } as Store;
}

export async function uploadImage(file: Blob): Promise<string> {
  const name = Date.now() + "-" + Math.random().toString(36).slice(2) + ".jpg";
  const { error } = await supabase.storage
    .from("product-images")
    .upload(name, file, { contentType: "image/jpeg" });
  if (error) throw error;
  return supabase.storage.from("product-images").getPublicUrl(name).data.publicUrl;
}
export async function createOrder(o: {
  productId: string;
  quantity: number;
  size: string | null;
  color: string | null;
  name: string;
  phone: string;
  wilaya: string;
  commune: string;
  deliveryType: "home" | "office";
}): Promise<string> {
  const { data, error } = await supabase.rpc("create_order", {
    p_product_id: o.productId,
    p_quantity: o.quantity,
    p_size: o.size,
    p_color: o.color,
    p_name: o.name,
    p_phone: o.phone,
    p_wilaya: o.wilaya,
    p_commune: o.commune,
    p_delivery_type: o.deliveryType,
  });
  if (error) throw error;
  return data as string;
}export type DbOrder = {
  id: string;
  store_slug: string;
  product_name: string;
  unit_price: number;
  quantity: number;
  size: string | null;
  color: string | null;
  customer_name: string;
  customer_phone: string;
  wilaya: string;
  commune: string | null;
  delivery_type: "home" | "office";
  delivery_price: number;
  total: number;
  status: string;
  created_at: string;
  delivery_company?: string | null;
  tracking_number?: string | null;
  delivery_status?: string | null;
  delivery_label_url?: string | null;
  shipped_at?: string | null;
};

export async function listOrders(slug: string): Promise<DbOrder[]> {
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .eq("store_slug", slug)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function setOrderStatus(id: string, status: string) {
  const { error } = await supabase.from("orders").update({ status }).eq("id", id);
  if (error) throw error;
}
export async function activateSubscription(
  slug: string,
  planId: PlanId
): Promise<Store> {
  const plan = planById(planId);
  if (!plan) throw new Error("باقة غير معروفة");

  const { data: row, error: readError } = await supabase
    .from("stores")
    .select("subscription_expires_at")
    .eq("slug", slug)
    .maybeSingle();
  if (readError) throw readError;

  const now = new Date();
  const existing = (row as { subscription_expires_at?: string | null } | null)
    ?.subscription_expires_at;
  const base =
    existing && new Date(existing).getTime() > now.getTime()
      ? new Date(existing)
      : now;
  const expires = new Date(base.getTime() + plan.days * 86400000);

  const { data, error } = await supabase
    .from("stores")
    .update({
      subscription_plan: plan.id,
      subscription_started_at: now.toISOString(),
      subscription_expires_at: expires.toISOString(),
    })
    .eq("slug", slug)
    .select("*")
    .single();
  if (error) throw error;

  return { ...(data as Omit<Store, "products">), products: [] } as Store;
}

export type StoreSummary = {
  slug: string;
  name: string;
  owner?: string | null;
  phone?: string | null;
  wilaya?: string | null;
  subscription_plan?: string | null;
  subscription_expires_at?: string | null;
  verified_at?: string | null;
  review_status?: ReviewStatus | null;
  document_type?: DocumentType | null;
  document_url?: string | null;
  document_uploaded_at?: string | null;
  review_note?: string | null;
  reviewed_at?: string | null;
  commission_rate?: number | string | null;
  product_count?: number;
};

export async function listStores(): Promise<StoreSummary[]> {
  const [storesRes, productsRes] = await Promise.all([
    supabase
      .from("stores")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase.from("products").select("store_slug"),
  ]);

  if (storesRes.error) throw storesRes.error;

  const counts = new Map<string, number>();
  for (const row of (productsRes.data ?? []) as { store_slug: string }[]) {
    counts.set(row.store_slug, (counts.get(row.store_slug) ?? 0) + 1);
  }

  return ((storesRes.data ?? []) as StoreSummary[]).map((s) => ({
    ...s,
    product_count: counts.get(s.slug) ?? 0,
  }));
}

export type VerificationMethod = "email" | "phone";

export type ReviewStatus = "pending" | "approved" | "rejected" | "suspended";
export type DocumentType = "commercial_register" | "artisan_card" | "auto_entrepreneur";

export const DOCUMENT_LABELS: Record<DocumentType, string> = {
  commercial_register: "السجل التجاري",
  artisan_card: "بطاقة الحرفي",
  auto_entrepreneur: "بطاقة المقاول الذاتي",
};

export const REVIEW_LABELS: Record<ReviewStatus, string> = {
  pending: "قيد المراجعة",
  approved: "معتمد",
  rejected: "مرفوض",
  suspended: "موقوف",
};

export function toE164(phone: string): string {
  const raw = phone.trim();
  const digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+")) return "+" + digits;
  if (digits.startsWith("0")) return "+213" + digits.slice(1);
  return "+213" + digits;
}

export function isUnverified(store: { verified_at?: string | null } | null): boolean {
  // undefined = column not migrated yet -> treat legacy stores as verified
  return store?.verified_at === null;
}

export async function sendStoreVerificationCode(
  method: VerificationMethod,
  target: string
): Promise<void> {
  if (method === "email") {
    const { error } = await supabase.auth.signInWithOtp({
      email: target,
      options: { shouldCreateUser: true },
    });
    if (error) throw error;
  } else {
    const { error } = await supabase.auth.updateUser({ phone: toE164(target) });
    if (error) throw error;
  }
}

export async function verifyStoreCode(
  slug: string,
  method: VerificationMethod,
  target: string,
  token: string
): Promise<Store> {
  if (method === "email") {
    const { error } = await supabase.auth.verifyOtp({
      email: target,
      token,
      type: "email",
    });
    if (error) throw error;
  } else {
    const { error } = await supabase.auth.verifyOtp({
      phone: toE164(target),
      token,
      type: "phone_change",
    });
    if (error) throw error;
  }

  const { data, error } = await supabase
    .from("stores")
    .update({
      verified_at: new Date().toISOString(),
      verification_method: method,
    })
    .eq("slug", slug)
    .select("*")
    .single();
  if (error) throw error;

  return { ...(data as Omit<Store, "products">), products: [] } as Store;
}

export function reviewStatusOf(store: { review_status?: string | null } | null): ReviewStatus {
  const v = store?.review_status;
  if (v === "pending" || v === "approved" || v === "rejected" || v === "suspended") return v;
  // undefined/null = before the review migration -> legacy stores stay open
  return "approved";
}

export async function uploadStoreDocument(file: Blob): Promise<string> {
  const ext = file.type === "application/pdf" ? "pdf" : "jpg";
  const name =
    Date.now() + "-" + Math.random().toString(36).slice(2) + "." + ext;
  const { error } = await supabase.storage
    .from("store-documents")
    .upload(name, file, { contentType: file.type || "application/octet-stream" });
  if (error) throw error;
  return supabase.storage.from("store-documents").getPublicUrl(name).data.publicUrl;
}

export async function submitStoreDocument(
  slug: string,
  type: DocumentType,
  url: string
): Promise<Store> {
  const { data, error } = await supabase
    .from("stores")
    .update({
      document_type: type,
      document_url: url,
      document_uploaded_at: new Date().toISOString(),
      review_status: "pending",
      review_note: null,
      reviewed_at: null,
    })
    .eq("slug", slug)
    .select("*")
    .single();
  if (error) throw error;
  return { ...(data as Omit<Store, "products">), products: [] } as Store;
}

export async function isAdmin(): Promise<boolean> {
  const { data: u } = await supabase.auth.getUser();
  const email = u.user?.email;
  if (!email) return false;
  const { data, error } = await supabase
    .from("admins")
    .select("email")
    .eq("email", email)
    .maybeSingle();
  if (error) return false;
  return Boolean(data);
}

export async function reviewStore(
  slug: string,
  status: ReviewStatus,
  note?: string
): Promise<Store> {
  const { data, error } = await supabase
    .from("stores")
    .update({
      review_status: status,
      review_note: note?.trim() ? note.trim() : null,
      reviewed_at: new Date().toISOString(),
    })
    .eq("slug", slug)
    .select("*")
    .single();
  if (error) throw error;
  return { ...(data as Omit<Store, "products">), products: [] } as Store;
}

export type Payout = {
  id: string;
  store_slug: string;
  amount: number;
  note: string | null;
  paid_at: string;
};

export async function setCommissionRate(slug: string, rate: number): Promise<Store> {
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
    throw new Error("نسبة العمولة يجب أن تكون بين 0 و100.");
  }
  const { data, error } = await supabase
    .from("stores")
    .update({ commission_rate: rate })
    .eq("slug", slug)
    .select("*")
    .single();
  if (error) throw error;
  return { ...(data as Omit<Store, "products">), products: [] } as Store;
}

export async function listPayouts(slug: string): Promise<Payout[]> {
  const { data, error } = await supabase
    .from("payouts")
    .select("*")
    .eq("store_slug", slug)
    .order("paid_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Payout[];
}

export async function addPayout(slug: string, amount: number, note?: string): Promise<void> {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("أدخل مبلغ تحويل صحيحاً.");
  }
  const { error } = await supabase.from("payouts").insert({
    store_slug: slug,
    amount,
    note: note?.trim() ? note.trim() : null,
  });
  if (error) throw error;
}

export function isFeatured(p: { featured?: boolean | null; featured_until?: string | null }): boolean {
  if (!p.featured) return false;
  if (p.featured_until && new Date(p.featured_until).getTime() <= Date.now()) return false;
  return true;
}

export async function setProductFeatured(
  id: string,
  featured: boolean,
  until?: string | null
): Promise<void> {
  const { error } = await supabase
    .from("products")
    .update({ featured, featured_until: featured ? until ?? null : null })
    .eq("id", id);
  if (error) throw error;
}

export async function listFeaturedProducts(): Promise<FeaturedProduct[]> {
  const { data, error } = await supabase
    .from("products")
    .select("*")
    .eq("featured", true)
    .order("created_at", { ascending: false })
    .limit(12);
  if (error) throw error;
  const rows = ((data ?? []) as DbProduct[]).filter(isFeatured);
  if (rows.length === 0) return [];
  let names = new Map<string, string>();
  try {
    const stores = await listStores();
    names = new Map(stores.map((s) => [s.slug, s.name]));
  } catch {}
  return rows.map((p) => ({ ...p, store_name: names.get(p.store_slug) ?? p.store_slug }));
}
export async function startTrial(slug: string): Promise<void> {
  const { error } = await supabase.rpc("start_trial", { p_slug: slug });
  if (error) {
    if (/trial_already_used/.test(error.message)) {
      throw new Error("تم استخدام التجربة المجانية لهذا الرقم من قبل. اختر باقة للمتابعة.");
    }
    throw error;
  }
}