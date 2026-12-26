export type PlanId = "monthly" | "yearly";

export type Plan = {
  id: PlanId;
  name: string;
  price: number;
  period: string;
  days: number;
  badge?: string;
  features: string[];
};

export const PLANS: Record<PlanId, Plan> = {
  monthly: {
    id: "monthly",
    name: "الباقة الشهرية",
    price: 1500,
    period: "شهرياً",
    days: 30,
    features: [
      "متجر إلكتروني برابط خاص",
      "عدد غير محدود من المنتجات",
      "إدارة الطلبات والتوصيل",
      "دعم عبر WhatsApp",
    ],
  },
  yearly: {
    id: "yearly",
    name: "الباقة السنوية",
    price: 15000,
    period: "سنوياً",
    days: 365,
    badge: "شهران مجاناً",
    features: [
      "كل مزايا الباقة الشهرية",
      "توفير قيمته شهران",
      "أولوية في الدعم",
    ],
  },
};

export const TRIAL_PLAN: Plan = {
  id: "monthly",
  name: "التجربة المجانية",
  price: 0,
  period: "30 يوماً",
  days: 30,
  features: [],
};

export function planById(id: string | null | undefined): Plan | null {
  if (id === "trial") return TRIAL_PLAN;
  return id === "monthly" || id === "yearly" ? PLANS[id] : null;
}

export function isTrial(
  store: { subscription_plan?: string | null } | null
): boolean {
  return store?.subscription_plan === "trial";
}

export type SubscriptionStatus = {
  plan: Plan | null;
  active: boolean;
  startedAt: string | null;
  expiresAt: string | null;
  daysLeft: number;
};

export function subscriptionStatus(
  store: {
    subscription_plan?: string | null;
    subscription_started_at?: string | null;
    subscription_expires_at?: string | null;
  } | null
): SubscriptionStatus {
  const plan = planById(store?.subscription_plan);
  const startedAt = store?.subscription_started_at ?? null;
  const expiresAt = store?.subscription_expires_at ?? null;

  if (!expiresAt) {
    return { plan, active: false, startedAt, expiresAt: null, daysLeft: 0 };
  }

  const msLeft = new Date(expiresAt).getTime() - Date.now();
  return {
    plan,
    active: msLeft > 0 && Number.isFinite(msLeft),
    startedAt,
    expiresAt,
    daysLeft: Number.isFinite(msLeft) ? Math.max(0, Math.ceil(msLeft / 86400000)) : 0,
  };
}