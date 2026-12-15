type PdfTextItem = { str: string; hasEOL: boolean; transform?: number[] } | { type: string };
type PdfPage = {
  getTextContent(): Promise<{ items: PdfTextItem[] }>;
  getOperatorList(): Promise<{ fnArray: number[] }>;
};

export type ReportPage = { nativeText: string; ocrText: string | null };

function nativePageText(items: PdfTextItem[]): string {
  const textItems = items.filter((item): item is Extract<PdfTextItem, { str: string }> => "str" in item && !!item.str.trim());
  if (!textItems.length) return "";
  const positioned: { str: string; x: number; y: number }[] = [];
  for (const item of textItems) {
    const transform = item.transform;
    if (!transform || transform.length !== 6 || !transform.every(Number.isFinite)
        || transform[0] <= 0 || Math.abs(transform[1]) >= 0.01 || Math.abs(transform[2]) >= 0.01) {
      return items.map((item) => "str" in item ? `${item.str}${item.hasEOL ? "\n" : " "}` : "").join("").trim();
    }
    positioned.push({ str: item.str, x: transform[4], y: transform[5] });
  }
  // PDF streams can list whole columns before the next column; group by baseline before parsing rows.
  const lines: { y: number; items: typeof positioned }[] = [];
  for (const item of positioned.sort((a, b) => b.y - a.y || a.x - b.x)) {
    const y = item.y;
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - y) <= 2) last.items.push(item);
    else lines.push({ y, items: [item] });
  }
  return lines.map((line) => line.items.sort((a, b) => a.x - b.x)
    .map((item) => item.str.trim()).join(" ")).join("\n");
}

export async function readPdfPage(
  page: PdfPage,
  imageOperators: ReadonlySet<number>,
  readOcr: () => Promise<string>,
): Promise<ReportPage> {
  const content = await page.getTextContent();
  const nativeText = nativePageText(content.items);
  const operators = await page.getOperatorList();
  const hasImages = operators.fnArray.some((operator) => imageOperators.has(operator));
  const ocrText = !nativeText || hasImages ? await readOcr() : null;
  return { nativeText, ocrText };
}
