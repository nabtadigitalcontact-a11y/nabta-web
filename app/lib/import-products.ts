export type ImportRow = {
  name: string;
  price: number;
  sizes: string[];
  colors: string[];
  images: string[];
  stock?: number;
};

export type ImportResult = {
  ok: ImportRow[];
  errors: { row: number; message: string }[];
};

function pick(row: Record<string, unknown>, keys: string[]): unknown {
  for (const k of Object.keys(row)) {
    const norm = k.trim().toLowerCase();
    if (keys.includes(norm)) return row[k];
  }
  return undefined;
}

export function parseList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  return Array.from(
    new Set(
      String(v ?? "")
        .split(/[,،;؛\n]/)
        .map((x) => x.trim())
        .filter(Boolean)
    )
  );
}

export async function parseProductsFile(file: File): Promise<ImportResult> {
  const XLSX = await import("xlsx");
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return { ok: [], errors: [{ row: 0, message: "الملف لا يحتوي أي ورقة." }] };
  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" });

  const ok: ImportRow[] = [];
  const errors: { row: number; message: string }[] = [];

  rows.forEach((row, i) => {
    const rowNum = i + 2;
    const nameRaw = pick(row, ["name", "nom", "الاسم", "اسم المنتج", "اسم", "product"]);
    const priceRaw = pick(row, ["price", "prix", "السعر", "سعر"]);

    const name = String(nameRaw ?? "").trim();
    const priceNum =
      typeof priceRaw === "number"
        ? priceRaw
        : parseFloat(String(priceRaw ?? "").replace(",", ".").replace(/[^\d.]/g, ""));

    if (name.length < 2) {
      errors.push({ row: rowNum, message: "اسم المنتج فارغ أو قصير" });
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      errors.push({ row: rowNum, message: "السعر غير صحيح" });
      return;
    }

    const stockRaw = pick(row, ["stock", "quantite", "quantité", "المخزون", "الكمية", "كمية"]);
    let stock: number | undefined;
    if (String(stockRaw ?? "").trim() !== "") {
      const n = parseInt(String(stockRaw).replace(/[^\d-]/g, ""), 10);
      if (!Number.isFinite(n) || n < 0) {
        errors.push({ row: rowNum, message: "المخزون غير صحيح" });
        return;
      }
      stock = n;
    }

    ok.push({
      name,
      price: priceNum,
      sizes: parseList(pick(row, ["sizes", "tailles", "المقاسات", "مقاسات"])),
      colors: parseList(pick(row, ["colors", "couleurs", "الألوان", "الالوان", "ألوان"])),
      images: parseList(pick(row, ["images", "image", "الصور", "صور", "صورة"])).filter((u) =>
        /^https?:\/\//i.test(u)
      ),
      stock,
    });
  });

  return { ok, errors };
}
