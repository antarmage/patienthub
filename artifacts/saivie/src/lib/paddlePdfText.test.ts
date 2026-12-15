import assert from "node:assert/strict";
import test from "node:test";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { readPdfPage } from "./paddlePdfText";

const imageOperators = new Set([OPS.paintImageXObject]);

function samplePdf(withImage = false): Uint8Array {
  const content = `BT /F1 12 Tf 40 700 Td (Haemoglobin 11.7 g/dL) Tj ET${withImage ? "\nq 20 0 0 20 40 600 cm /Im0 Do Q" : ""}`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >>${withImage ? " /XObject << /Im0 6 0 R >>" : ""} >> /Contents 5 0 R >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  if (withImage) objects.push("<< /Type /XObject /Subtype /Image /Width 1 /Height 1 /ColorSpace /DeviceGray /BitsPerComponent 8 /Length 1 >>\nstream\nx\nendstream");
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(pdf));
}

test("extracts native PDF text including decimals without loading OCR", async () => {
  const task = getDocument({ data: samplePdf(), isEvalSupported: false });
  try {
    const pdf = await task.promise;
    const page = await pdf.getPage(1);
    const result = await readPdfPage(page, imageOperators, async () => {
      throw new Error("OCR should not run");
    });
    assert.match(result.nativeText, /Haemoglobin 11\.7 g\/dL/);
    assert.equal(result.ocrText, null);
  } finally {
    await task.destroy();
  }
});

test("detects an image on a PDF page with native text", async () => {
  const task = getDocument({ data: samplePdf(true), isEvalSupported: false });
  try {
    const pdf = await task.promise;
    const result = await readPdfPage(await pdf.getPage(1), imageOperators, async () => "image OCR");
    assert.match(result.nativeText, /11\.7/);
    assert.equal(result.ocrText, "image OCR");
  } finally {
    await task.destroy();
  }
});

test("uses OCR for scans and preserves both outputs for mixed pages", async () => {
  const page = (text: string, operators: number[]) => ({
    getTextContent: async () => ({ items: [{ str: text, hasEOL: true }] }),
    getOperatorList: async () => ({ fnArray: operators }),
  });

  assert.deepEqual(await readPdfPage(page("", []), imageOperators, async () => "11.7"), {
    nativeText: "", ocrText: "11.7",
  });
  assert.deepEqual(await readPdfPage(page("Header", [OPS.paintImageXObject]), imageOperators, async () => "11.7"), {
    nativeText: "Header", ocrText: "11.7",
  });
  await assert.rejects(readPdfPage(page("", []), imageOperators, async () => {
    throw new Error("OCR unavailable");
  }), /OCR unavailable/);
});

test("reconstructs PDF rows from positioned columns without joining adjacent tests or dropping decimals", async () => {
  const item = (str: string, x: number, y: number) => ({ str, hasEOL: false, transform: [12, 0, 0, 12, x, y] });
  const result = await readPdfPage({
    getTextContent: async () => ({ items: [
      item("Haemoglobin", 40, 700), item("Glucose", 40, 680),
      item("11.7", 250, 700), item("92", 250, 680),
      item("g/dL", 320, 700), item("mg/dL", 320, 680),
      item("12 - 15", 400, 700), item("70 - 100", 400, 680),
    ] }),
    getOperatorList: async () => ({ fnArray: [] }),
  }, imageOperators, async () => { throw new Error("OCR should not run"); });
  assert.equal(result.nativeText, "Haemoglobin 11.7 g/dL 12 - 15\nGlucose 92 mg/dL 70 - 100");
});
