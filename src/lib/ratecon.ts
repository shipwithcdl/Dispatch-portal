import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

// Reads a broker rate confirmation (PDF) or BOL and returns the load details.
// Uses ANTHROPIC_API_KEY from the environment.

export const RateConSchema = z.object({
  documentType: z.enum(["rate_confirmation", "bol", "other"]).describe("rate_confirmation = broker load confirmation with a rate; bol = bill of lading / proof of delivery"),
  broker: z.string().nullable().describe("Broker or customer company name"),
  loadNumber: z.string().nullable().describe("Broker's main load / confirmation / reference number"),
  poNumber: z.string().nullable(),
  proNumber: z.string().nullable(),
  orderNumber: z.string().nullable(),
  pickupDate: z.string().nullable().describe("First pickup date, YYYY-MM-DD"),
  pickupCity: z.string().nullable(),
  pickupState: z.string().nullable().describe("2-letter state code"),
  dropDate: z.string().nullable().describe("Last delivery date, YYYY-MM-DD"),
  dropCity: z.string().nullable(),
  dropState: z.string().nullable().describe("2-letter state code"),
  totalRate: z.number().nullable().describe("Total carrier pay in US dollars, including line haul and fuel"),
  driverName: z.string().nullable().describe("Driver name if shown"),
  truckNumber: z.string().nullable(),
});
export type RateCon = z.infer<typeof RateConSchema>;

let client: Anthropic | undefined;

export async function readRateCon(pdf: Uint8Array, hint: string): Promise<RateCon | null> {
  client ??= new Anthropic();
  const response = await client.beta.messages.parse({
    model: "claude-opus-5-5",
    max_tokens: 4000,
    output_config: { effort: "low", format: betaZodOutputFormat(RateConSchema) },
    // if the main model declines, the API retries on a fallback model in the same call
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: "You read trucking paperwork for a small carrier. Extract exactly what the document says; use null for anything not shown. Do not guess numbers.",
    messages: [{
      role: "user",
      content: [
        { type: "document", source: { type: "base64", media_type: "application/pdf", data: Buffer.from(pdf).toString("base64") } },
        { type: "text", text: `Extract the load details from this document. Email context: ${hint}` },
      ],
    }],
  });
  if (response.stop_reason === "refusal") return null;
  return response.parsed_output ?? null;
}
