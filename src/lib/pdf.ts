import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfExtractionResult {
  text: string;
  pageCount: number;
  hasTextLayer: boolean;
}

/**
 * Extracts text content from a PDF file locally in the browser using pdfjs-dist.
 * No external CDN or server required.
 */
export async function extractTextFromPdf(file: File | Blob): Promise<PdfExtractionResult> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;
  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const lines: string[] = [];
    let currentLine = '';
    let lastY: number | null = null;

    for (const item of textContent.items) {
      if (!('str' in item)) continue;
      const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
      if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = item.str;
      } else {
        currentLine += currentLine && item.str && !currentLine.endsWith(' ') ? ` ${item.str}` : item.str;
      }
      if (y !== null) lastY = y;
    }
    if (currentLine.trim()) lines.push(currentLine.trim());

    const joined = lines.join('\n').trim();
    if (joined) {
      pageTexts.push(`## Page ${pageNum}\n\n${joined}`);
    }
  }

  const text = pageTexts.join('\n\n').trim();
  return {
    text,
    pageCount,
    hasTextLayer: text.length >= 20,
  };
}
