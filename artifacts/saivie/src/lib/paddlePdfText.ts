type PdfTextItem = { str: string; hasEOL: boolean } | { type: string };
type PdfPage = {
  getTextContent(): Promise<{ items: PdfTextItem[] }>;
  getOperatorList(): Promise<{ fnArray: number[] }>;
};

export type ReportPage = { nativeText: string; ocrText: string | null };

export async function readPdfPage(
  page: PdfPage,
  imageOperators: ReadonlySet<number>,
  readOcr: () => Promise<string>,
): Promise<ReportPage> {
  const content = await page.getTextContent();
  const nativeText = content.items
    .map((item) => "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "")
    .join("")
    .trim();
  const operators = await page.getOperatorList();
  const hasImages = operators.fnArray.some((operator) => imageOperators.has(operator));
  const ocrText = !nativeText || hasImages ? await readOcr() : null;
  return { nativeText, ocrText };
}
