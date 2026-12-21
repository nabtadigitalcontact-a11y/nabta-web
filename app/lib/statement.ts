import type { DbOrder } from "./stores";

export const DEFAULT_COMMISSION_RATE = 10;

export type StatementLine = {
  order: DbOrder;
  goods: number;
  commission: number;
  net: number;
};

export type Statement = {
  rate: number;
  delivered: StatementLine[];
  inProgress: DbOrder[];
  cancelledCount: number;
  deliveredGoods: number;
  commissionTotal: number;
  netTotal: number;
};

export function commissionRateOf(
  store: { commission_rate?: number | string | null } | null
): number {
  const raw = store?.commission_rate;
  const n = typeof raw === "string" ? parseFloat(raw) : raw;
  return typeof n === "number" && Number.isFinite(n) ? n : DEFAULT_COMMISSION_RATE;
}

function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

export function orderGoods(o: DbOrder): number {
  return Math.max(0, round2((o.total ?? 0) - (o.delivery_price ?? 0)));
}

export function buildStatement(orders: DbOrder[], rate: number): Statement {
  const delivered: StatementLine[] = [];
  const inProgress: DbOrder[] = [];
  let cancelledCount = 0;
  let deliveredGoods = 0;
  let commissionTotal = 0;
  let netTotal = 0;

  for (const o of orders) {
    if (o.status === "delivered") {
      const goods = orderGoods(o);
      const commission = round2((goods * rate) / 100);
      const net = round2(goods - commission);
      delivered.push({ order: o, goods, commission, net });
      deliveredGoods += goods;
      commissionTotal += commission;
      netTotal += net;
    } else if (o.status === "cancelled") {
      cancelledCount += 1;
    } else {
      inProgress.push(o);
    }
  }

  return {
    rate,
    delivered,
    inProgress,
    cancelledCount,
    deliveredGoods: round2(deliveredGoods),
    commissionTotal: round2(commissionTotal),
    netTotal: round2(netTotal),
  };
}
