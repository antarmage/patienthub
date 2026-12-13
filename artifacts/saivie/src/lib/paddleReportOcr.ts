import { readPdfPage, type ReportPage } from "./paddlePdfText";

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_PAGES = 10;
const MAX_PIXELS = 20_000_000;

let modelPromise: Promise<typeof import("@paddlejs-models/ocr")> | undefined;

async function loadModel() {
  if (!modelPromise) {
    modelPromise = (async () => {
      if (!("Module" in globalThis)) Object.defineProperty(globalThis, "Module", { value: {}, writable: true, configurable: true });
      const ocr = await import("@paddlejs-models/ocr");
      const base = `${window.location.origin}${import.meta.env.BASE_URL}paddle-ocr`;
      await ocr.init(`${base}/det/model.json`, `${base}/rec/model.json`);
      return ocr;
    })().catch((error: unknown) => {
      modelPromise = undefined;
      throw error;
    });
  }
  return modelPromise;
}

async function readImage(blob: Blob, ocr: Awaited<ReturnType<typeof loadModel>>): Promise<string> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > MAX_PIXELS) {
      throw new Error("Report image exceeds the 20 megapixel limit.");
    }
    return (await ocr.recognize(image)).text.join("\n");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function readPaddleReport(blob: Blob): Promise<ReportPage[]> {
  if (!blob.size || blob.size > MAX_BYTES) throw new Error("Reports must be 10 MB or less.");
  if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(blob.type)) {
    throw new Error("Unsupported report format. Use a PDF, JPEG, PNG or WebP.");
  }
  if (blob.type !== "application/pdf") return [{ nativeText: "", ocrText: await readImage(blob, await loadModel()) }];

  const pdfjs = await import("pdfjs-dist");
  const imageOperators = new Set([
    pdfjs.OPS.paintImageMaskXObject,
    pdfjs.OPS.paintImageMaskXObjectGroup,
    pdfjs.OPS.paintImageXObject,
    pdfjs.OPS.paintInlineImageXObject,
    pdfjs.OPS.paintInlineImageXObjectGroup,
    pdfjs.OPS.paintImageXObjectRepeat,
    pdfjs.OPS.paintImageMaskXObjectRepeat,
    pdfjs.OPS.paintSolidColorImageMask,
  ]);
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: await blob.arrayBuffer(), isEvalSupported: false });
  try {
    const pdf = await task.promise;
    if (pdf.numPages < 1 || pdf.numPages > MAX_PAGES) throw new Error("Reports must have between 1 and 10 pages.");
    const pages: ReportPage[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      try {
        pages.push(await readPdfPage(page, imageOperators, async () => {
          const base = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({ scale: Math.min(2, 2000 / Math.max(base.width, base.height)) });
          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          try {
            const context = canvas.getContext("2d");
            if (!context) throw new Error("Could not render the report page.");
            await page.render({ canvasContext: context, viewport }).promise;
            const image = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Could not render the report page.")), "image/png"));
            return await readImage(image, await loadModel());
          } finally {
            canvas.width = 0;
            canvas.height = 0;
          }
        }));
      } finally {
        page.cleanup();
      }
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
