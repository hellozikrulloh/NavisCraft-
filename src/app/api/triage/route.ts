import { auth } from '@clerk/nextjs/server';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { generateObject } from 'ai';
import { z } from 'zod';

const google = createGoogleGenerativeAI({
  apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY || 'empty',
});

// Model fallback chain: if primary fails, try the next one
const MODEL_FALLBACKS: Record<string, string[]> = {
  'google': ['gemini-3.5-flash', 'gemini-3.1-pro-preview'],
  'google-pro': ['gemini-3.1-pro-preview', 'gemini-3.5-flash'],
};

// Clamp to the documented 0-20 range so a miscalibrated model response can't
// skew the total (schema types it as a number, not a bounded range).
function clampScore(value: number): number {
  return Math.min(20, Math.max(0, Math.round(value)));
}

// Priority tier from the total, per the TZ triage spec (max 100).
function priorityFor(total: number): 'P1' | 'P2' | 'reject' {
  if (total >= 70) return 'P1';
  if (total >= 50) return 'P2';
  return 'reject';
}

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return new Response(JSON.stringify({ error: "Please sign in to run a triage analysis." }), {
      status: 401,
      headers: { "Content-Type": "application/json" }
    });
  }

  try {
    const { prompt, model } = await req.json();

    // OpenAI is disabled — safety net
    if (model === 'openai') {
      return new Response(JSON.stringify({ error: "OpenAI model is currently unavailable." }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const fallbackChain = MODEL_FALLBACKS[model] || MODEL_FALLBACKS['google'];

    // Five ICP criteria, each 0-20 (max 100 total). Per the TZ triage spec.
    const triageSchema = z.object({
      fitToLane: z.number().describe('0-20. How well the required tech stack and industry match a specialist freelancer profile (e.g. Next.js, Flutter).'),
      scopeClarity: z.number().describe('0-20. How clearly the job defines the expected outcome, deliverables, and acceptance criteria.'),
      budgetTiming: z.number().describe('0-20. How realistic the proposed budget and timeline are relative to the work and a first milestone.'),
      trustSignals: z.number().describe('0-20. Client trust signals visible in the post: payment verified, hire history, reviews, communication tone, and adherence to platform rules.'),
      proofProximity: z.number().describe('0-20. How likely a freelancer would have a near-identical portfolio artifact or case study for this exact job.'),
    });

    const triagePrompt = `You are an Upwork job triage engine. Score the following job description for an ideal client profile (ICP) on five criteria, each from 0 to 20:
1. Fit to lane (0-20): tech stack and industry match for a specialist.
2. Scope clarity (0-20): clarity of expected outcome, deliverables, and acceptance criteria.
3. Budget & timing (0-20): realism of budget and timeline for a first milestone.
4. Trust signals (0-20): payment verified, hire history, reviews, communication tone, platform-rule adherence.
5. Proof proximity (0-20): likelihood of a near-identical portfolio artifact existing for this job.

Base every score only on what the job description actually states — do not assume missing information is favorable.

Job Description:
${prompt}`;

    // Try each model in the fallback chain
    let lastError: unknown = null;
    for (const modelId of fallbackChain) {
      try {
        const selectedLanguageModel = google(modelId);
        const { object } = await generateObject({
          model: selectedLanguageModel,
          schema: triageSchema,
          prompt: triagePrompt,
          maxRetries: 5,
        });

        // The total is computed here, not trusted from the model — the old
        // version summed whatever the model returned plus a fake +40 "base
        // score", which inflated every result.
        const fitToLane = clampScore(object.fitToLane);
        const scopeClarity = clampScore(object.scopeClarity);
        const budgetTiming = clampScore(object.budgetTiming);
        const trustSignals = clampScore(object.trustSignals);
        const proofProximity = clampScore(object.proofProximity);
        const totalScore = fitToLane + scopeClarity + budgetTiming + trustSignals + proofProximity;
        const priority = priorityFor(totalScore);

        return new Response(JSON.stringify({
          fitToLane, scopeClarity, budgetTiming, trustSignals, proofProximity, totalScore, priority,
        }), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        });
      } catch (err) {
        console.warn(`Triage: Model ${modelId} failed, trying next fallback...`, err);
        lastError = err;
      }
    }

    // All models in the chain failed
    throw lastError;
  } catch (error) {
    console.error("Triage API Error:", error);
    return new Response(JSON.stringify({ error: "Failed to generate triage. Please try again in a moment." }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
