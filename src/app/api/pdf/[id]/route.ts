import { NextRequest, NextResponse } from "next/server";
import { isValidForemOfferId } from "@/lib/forem";
import { checkRateLimit } from "@/lib/server/rateLimit";
import { logServerEvent } from "@/lib/server/observability";
import { captureServerException } from "@/lib/server/observability/sentry";

const MAX_PDF_BYTES = 10 * 1024 * 1024;

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const limit = await checkRateLimit({
            scope: "offer-pdf",
            limit: 30,
            windowMs: 60_000,
            identifier: request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
        });
        if (!limit.allowed) {
            return new NextResponse("Trop de requêtes.", { status: 429 });
        }

        const resolvedParams = await params;
        const id = resolvedParams.id;

        if (!id) {
            return new NextResponse("Missing job ID", { status: 400 });
        }

        if (!isValidForemOfferId(id)) {
            return new NextResponse("Invalid job ID", { status: 400 });
        }

        const candidateUrls = [
            `https://www.leforem.be/recherche-offres/api/Document/PDF/${id}`,
            `https://www.leforem.be/recherche-offres/api/offre-detail/${id}/pdf`,
        ];

        for (const foremApiUrl of candidateUrls) {
            const response = await fetch(foremApiUrl, {
                method: "GET",
                headers: {
                    Accept: "application/pdf,application/octet-stream,*/*",
                    "User-Agent":
                        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                    Referer: "https://www.leforem.be/recherche-offres/offres",
                },
                signal: AbortSignal.timeout(8000),
            });

            if (!response.ok) {
                continue;
            }

            const contentType = response.headers.get("content-type") || "";
            if (!contentType.toLowerCase().includes("pdf")) {
                continue;
            }

            const announced = Number(response.headers.get("content-length") ?? "0");
            if (Number.isFinite(announced) && announced > MAX_PDF_BYTES) {
                continue;
            }

            const arrayBuffer = await response.arrayBuffer();
            if (arrayBuffer.byteLength > MAX_PDF_BYTES) {
                continue;
            }

            return new NextResponse(arrayBuffer, {
                status: 200,
                headers: {
                    "Content-Type": "application/pdf",
                    "Content-Disposition": `inline; filename="Offre_Forem_${id}.pdf"`,
                    "Cache-Control": "public, max-age=3600",
                },
            });
        }

        return new NextResponse("PDF not found or unavailable on Forem servers", { status: 404 });

    } catch (error) {
        logServerEvent({
            category: "offers",
            action: "pdf_proxy_failed",
            level: "error",
            meta: { error: error instanceof Error ? error.message : "unknown" },
        });
        void captureServerException(error, {
            category: "offers",
            action: "pdf_proxy_failed",
            route: "/api/pdf/[id]",
        });
        return new NextResponse("Internal proxy server error", { status: 500 });
    }
}
