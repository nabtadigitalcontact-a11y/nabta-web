import { supabase } from "./supabase";

export type Product = { id: number; name: string; price: number; img: string };
export type Store = {
  slug: string;
  name: string;
  owner: string;
  phone: string;
  wilaya: string;
  products: Product[];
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
  store_slug: string;
};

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
  p: { name: string; price: number; images: string[] }
) {
  const { error } = await supabase.from("products").insert({
    name: p.name,
    price: p.price,
    images: p.images,
    image_url: p.images[0] ?? null,
    store_slug: slug,
  });
  if (error) throw error;
}

export async function removeProduct(id: string) {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw error;
}

export async function fetchStore(slug: string): Promise<Store | null> {
  const { data, error } = await supabase
    .from("stores")
    .select("slug,name,owner,phone,wilaya")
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
    .select("slug,name,owner,phone,wilaya")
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