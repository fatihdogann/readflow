import { z } from "zod";
import { assertMutationAllowed } from "@/lib/api/local";
import { apiErrorResponse, readJsonBody } from "@/lib/api/http";
import { getDb } from "@/lib/db/connection";
import { setSummaryLanguage } from "@/lib/ai/summaryLanguage";
import { setAutoSummaryEnabled } from "@/lib/jobs/autoSummary";

export const dynamic = "force-dynamic";

const putSchema = z.object({ enabled: z.boolean().optional(), language: z.enum(["tr", "source"]).optional() });

export async function PUT(request: Request): Promise<Response> {
  try {
    await assertMutationAllowed(request);
    const body = putSchema.parse(await readJsonBody(request));
    const db = getDb();
    if (body.enabled !== undefined) setAutoSummaryEnabled(db, body.enabled);
    if (body.language) setSummaryLanguage(db, body.language);
    return Response.json(body);
  } catch (error) {
    return apiErrorResponse(error);
  }
}
