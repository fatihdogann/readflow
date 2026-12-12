import { z } from "zod";
import { assertMutationAllowed } from "@/lib/api/local";
import { apiErrorResponse, readJsonBody } from "@/lib/api/http";
import { getDb } from "@/lib/db/connection";
import { setAutoSummaryEnabled } from "@/lib/jobs/autoSummary";

export const dynamic = "force-dynamic";

const putSchema = z.object({ enabled: z.boolean() });

export async function PUT(request: Request): Promise<Response> {
  try {
    await assertMutationAllowed(request);
    const { enabled } = putSchema.parse(await readJsonBody(request));
    setAutoSummaryEnabled(getDb(), enabled);
    return Response.json({ enabled });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
