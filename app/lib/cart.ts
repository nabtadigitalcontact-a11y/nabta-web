export type CartItem = {
  key: string;
  productId: string;
  name: string;
  price: number;
  image: string | null;
  storeSlug: string;
  storeName: string;
  size: string | null;
  color: string | null;
  qty: number;
};

const CART_KEY = "semcha-cart";
export const CART_EVENT = "semcha-cart-changed";

export function getCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CART_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? (arr as CartItem[]) : [];
  } catch {
    return [];
  }
}

function write(items: CartItem[]) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event(CART_EVENT));
  } catch {}
}

export function addToCart(item: Omit<CartItem, "key">) {
  const key = `${item.storeSlug}:${item.productId}:${item.size ?? ""}:${item.color ?? ""}`;
  const items = getCart();
  const existing = items.find((x) => x.key === key);
  if (existing) {
    existing.qty = Math.min(20, existing.qty + Math.max(1, item.qty));
  } else {
    items.push({ ...item, key, qty: Math.min(20, Math.max(1, item.qty)) });
  }
  write(items);
}

export function setQty(key: string, qty: number) {
  const items = getCart();
  const it = items.find((x) => x.key === key);
  if (!it) return;
  it.qty = Math.min(20, Math.max(1, qty));
  write(items);
}

export function removeItem(key: string) {
  write(getCart().filter((x) => x.key !== key));
}

export function clearCart() {
  write([]);
}

export function cartCount(items?: CartItem[]): number {
  const list = items ?? getCart();
  return list.reduce((a, x) => a + (Number(x.qty) || 0), 0);
}

export function cartTotal(items?: CartItem[]): number {
  const list = items ?? getCart();
  return list.reduce((a, x) => a + (Number(x.price) || 0) * (Number(x.qty) || 0), 0);
}
