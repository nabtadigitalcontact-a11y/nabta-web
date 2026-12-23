export type DeliveryCredentialField = {
  key: string;
  label: string;
  placeholder?: string;
  secret?: boolean;
};

export type DeliveryProviderInfo = {
  key: string;
  name: string;
  integrated: boolean;
  needsOriginWilaya?: boolean;
  fields: DeliveryCredentialField[];
};

export const DELIVERY_PROVIDERS: DeliveryProviderInfo[] = [
  {
    key: "yalidine",
    name: "Yalidine",
    integrated: true,
    needsOriginWilaya: true,
    fields: [
      { key: "apiId", label: "API ID", placeholder: "من لوحة Yalidine" },
      { key: "apiToken", label: "API Token", secret: true },
    ],
  },
  {
    key: "zrexpress",
    name: "ZR Express",
    integrated: true,
    fields: [
      { key: "token", label: "Token", secret: true },
      { key: "key", label: "Key", secret: true },
    ],
  },
  {
    key: "zrexpressnew",
    name: "ZR Express (المنصة الجديدة)",
    integrated: true,
    fields: [
      { key: "apiKey", label: "API Key", secret: true },
      { key: "tenantId", label: "Tenant ID" },
    ],
  },
  {
    key: "maystro",
    name: "Maystro Delivery",
    integrated: true,
    fields: [{ key: "apiKey", label: "API Key", secret: true }],
  },
  {
    key: "noest",
    name: "Noest Express",
    integrated: true,
    fields: [
      { key: "apiToken", label: "API Token", secret: true },
      { key: "guid", label: "User GUID" },
    ],
  },
  {
    key: "manual",
    name: "شركة أخرى (تتبع يدوي)",
    integrated: false,
    fields: [],
  },
];

export function providerInfo(key: string): DeliveryProviderInfo | null {
  return DELIVERY_PROVIDERS.find((p) => p.key === key) ?? null;
}

export function providerLabel(key: string | null | undefined): string {
  if (!key) return "";
  return providerInfo(key)?.name ?? key;
}

export const DELIVERY_STATUS_LABEL: Record<string, string> = {
  created: "تم التسجيل",
  pending_pickup: "في انتظار الاستلام",
  picked_up: "تم الاستلام من المتجر",
  in_transit: "قيد النقل",
  at_hub: "في مركز الفرز",
  out_for_delivery: "خرج للتوصيل",
  delivery_attempted: "محاولة تسليم",
  delivered: "تم التسليم",
  on_hold: "معلّق",
  return_in_transit: "الإرجاع قيد النقل",
  returned: "تم الإرجاع",
  cancelled: "ملغى",
  lost: "مفقود",
  unknown: "حالة غير معروفة",
};

export function deliveryStatusLabel(status: string | null | undefined): string {
  if (!status) return "";
  return DELIVERY_STATUS_LABEL[status] ?? status;
}
