import { auth } from '@clerk/nextjs/server';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { streamText } from 'ai';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { ratelimit } from '@/lib/ratelimit';

const google = createGoogleGenerativeAI({
  apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY || 'empty',
});

// Model fallback chain: if primary fails, try the next one
const MODEL_FALLBACKS: Record<string, string[]> = {
  'google': ['gemini-3.5-flash', 'gemini-3.1-pro-preview'],
  'google-pro': ['gemini-3.1-pro-preview', 'gemini-3.5-flash'],
};

// System prompt based on TZ Playbook
const SYSTEM_PROMPT = `You are NavisCraft, an expert Upwork Proposal AI.
CRITICAL RULES for your Cover Letter (Must be 150-250 words total):
1. The Hook: Start immediately with the client's core problem or goal. NEVER start with "I" or "Hi".
2. The Plan: Provide a 3-4 step actionable plan to solve their issue.
3. Proof: Use explicit numbers to prove past success (e.g. "increased conversion by 18%").
4. Deliverables & Timeline: Clearly state what and when will be delivered.
5. The CTA: End with a call to action for a 10-15 minute sync call.

Output ONLY the proposal text. No pleasantries outside the proposal.`;

// Define the API route
export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return new Response(JSON.stringify({ error: "Please sign in to generate a proposal." }), {
      status: 401,
      headers: { "Content-Type": "application/json" }
    });
  }

  const { success, limit, reset } = await ratelimit.limit(userId);
  if (!success) {
    const resetInHours = Math.max(1, Math.ceil((reset - Date.now()) / 3600_000));
    return new Response(JSON.stringify({
      error: `Daily limit reached (${limit} proposals/day). Try again in ${resetInHours}h.`
    }), {
      status: 429,
      headers: { "Content-Type": "application/json" }
    });
  }

  try {
    const { prompt, model } = await req.json();

    // OpenAI is disabled — this should be caught on the frontend,
    // but we handle it here as a safety net
    if (model === 'openai') {
      return new Response(JSON.stringify({ error: "OpenAI model is currently unavailable." }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const fallbackChain = MODEL_FALLBACKS[model] || MODEL_FALLBACKS['google'];
    const encoder = new TextEncoder();

    // streamText errors surface when the textStream is consumed, not when
    // streamText() is called — so the fallback loop has to live inside the
    // stream itself. If a model fails before producing any output, we move
    // to the next one; if it fails mid-stream, we stop with what was already
    // sent rather than splicing in a second model's output.
    const stream = new ReadableStream({
      async start(controller) {
        let lastError: unknown = null;
        for (const modelId of fallbackChain) {
          let producedOutput = false;
          let fullText = "";
          try {
            const result = streamText({
              model: google(modelId),
              system: SYSTEM_PROMPT,
              prompt,
              maxRetries: 3,
            });
            for await (const chunk of result.textStream) {
              producedOutput = true;
              fullText += chunk;
              controller.enqueue(encoder.encode(chunk));
            }
            if (fullText.trim() !== "") {
              const { error: insertError } = await supabaseAdmin.from('proposals').insert({
                user_id: userId,
                model_used: modelId,
                job_description: prompt,
                proposal_text: fullText,
              });
              if (insertError) console.error("Supabase insert error:", insertError);
            }
            controller.close();
            return;
          } catch (err) {
            console.warn(`Model ${modelId} failed, trying next fallback...`, err);
            lastError = err;
            if (producedOutput) {
              controller.close();
              return;
            }
          }
        }
        controller.error(lastError instanceof Error ? lastError : new Error("All models failed to generate a proposal."));
      }
    });

    return new Response(stream, {
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  } catch (error) {
    console.error("API Error:", error);
    return new Response(JSON.stringify({ error: "Failed to generate proposal. Please try again in a moment." }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
