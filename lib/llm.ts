import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { SignalSchema, type Signal } from "./schema";

export type Provider = "anthropic" | "gemini";
export const provider = (): Provider => (process.env.LLM_PROVIDER === "gemini" ? "gemini" : "anthropic");

export const modelName = () =>
  provider() === "gemini"
    ? (process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite")
    : (process.env.ANTHROPIC_MODEL ?? "claude-opus-5-5");

let claude: Anthropic | undefined;
let gemini: GoogleGenAI | undefined;

/** Devuelve la señal parseada, o null si el modelo rechazó/no produjo JSON válido. */
export async function generateSignal(system: string, user: string): Promise<Signal | null> {
  return provider() === "gemini" ? viaGemini(system, user) : viaClaude(system, user);
}

async function viaClaude(system: string, user: string): Promise<Signal | null> {
  const res = await (claude ??= new Anthropic()).messages.parse({
    model: modelName(),
    max_tokens: 2000,
    // Latencia: esfuerzo bajo; el patrón es mecánico (reglas explícitas + indicadores).
    output_config: { effort: "low", format: zodOutputFormat(SignalSchema) },
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: user }],
  });
  return res.stop_reason === "refusal" ? null : res.parsed_output;
}

async function viaGemini(system: string, user: string): Promise<Signal | null> {
  // Lee GEMINI_API_KEY (o GOOGLE_API_KEY) del entorno.
  const res = await (gemini ??= new GoogleGenAI({})).models.generateContent({
    model: modelName(),
    contents: user,
    config: {
      systemInstruction: system,
      responseMimeType: "application/json",
      responseJsonSchema: z.toJSONSchema(SignalSchema),
      maxOutputTokens: 2000,
    },
  });
  if (!res.text) return null;
  const parsed = SignalSchema.safeParse(JSON.parse(res.text));
  return parsed.success ? parsed.data : null;
}
