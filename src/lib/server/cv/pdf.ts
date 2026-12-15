import "server-only";
import { extractText, getDocumentProxy } from "unpdf";
import { cvAiConfig } from "./config";

export class CvValidationError extends Error {
  constructor(
    message: string,
    readonly code: "invalid_type" | "too_large" | "too_many_pages" | "no_text" | "unreadable",
  ) {
    super(message);
    this.name = "CvValidationError";
  }
}

export interface ExtractedCv {
  text: string;
  pages: number;
}

function normalizeText(value: string): string {
  return value
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/**
 * Extracts selectable text from a PDF.
 *
 * The original PDF is never written to disk. Scanned/image-only PDFs are
 * rejected explicitly instead of sending an empty document to the model.
 */
export async function extractCvFromPdf(buffer: Uint8Array): Promise<ExtractedCv> {
  if (buffer.byteLength > cvAiConfig.maxPdfBytes) {
    throw new CvValidationError("Le PDF dépasse 10 Mo.", "too_large");
  }

  const signature = new TextDecoder("latin1").decode(buffer.slice(0, 5));
  if (signature !== "%PDF-") {
    throw new CvValidationError("Le fichier n'est pas un PDF valide.", "invalid_type");
  }

  let pdf;
  try {
    pdf = await getDocumentProxy(buffer);
  } catch {
    throw new CvValidationError("Le PDF est illisible ou protégé.", "unreadable");
  }

  try {
    if (pdf.numPages > cvAiConfig.maxPdfPages) {
      throw new CvValidationError(
        `Le CV dépasse ${cvAiConfig.maxPdfPages} pages.`,
        "too_many_pages",
      );
    }

    const { text, totalPages } = await extractText(pdf, { mergePages: true });
    const normalized = normalizeText(text);

    if (normalized.length < 80) {
      throw new CvValidationError(
        "Aucun texte exploitable. Les PDF scannés (image) ne sont pas pris en charge.",
        "no_text",
      );
    }

    return {
      text: normalized.slice(0, cvAiConfig.maxCvChars),
      pages: totalPages,
    };
  } finally {
    await pdf.cleanup().catch(() => undefined);
  }
}
