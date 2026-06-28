import { createOpenAI } from '@ai-sdk/openai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { streamText } from 'ai';

const openai = createOpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'empty',
});
const google = createGoogleGenerativeAI({
  apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY || 'empty',
});

// Define the API route
export async function POST(req: Request) {
  try {
    const { prompt, model } = await req.json();

    let selectedLanguageModel;
    
    switch (model) {
      case 'openai':
        selectedLanguageModel = openai('gpt-4o-mini');
        break;
      case 'google-pro':
        selectedLanguageModel = google('gemini-3.5-pro'); 
        break;
      case 'google':
      default:
        selectedLanguageModel = google('gemini-3.5-flash');
        break;
    }

    // System prompt based on TZ Playbook
    const systemPrompt = `You are NavisCraft, an expert Upwork Proposal AI.
CRITICAL RULES for your Cover Letter (Must be 150-250 words total):
1. The Hook: Start immediately with the client's core problem or goal. NEVER start with "I" or "Hi".
2. The Plan: Provide a 3-4 step actionable plan to solve their issue.
3. Proof: Use explicit numbers to prove past success (e.g. "increased conversion by 18%").
4. Deliverables & Timeline: Clearly state what and when will be delivered.
5. The CTA: End with a call to action for a 10-15 minute sync call.

Output ONLY the proposal text. No pleasantries outside the proposal.`;

    const result = await streamText({
      model: selectedLanguageModel,
      system: systemPrompt,
      prompt,
    });

    return result.toTextStreamResponse();
  } catch (error) {
    console.error("API Error:", error);
    return new Response(JSON.stringify({ error: "Failed to generate proposal or missing API Key" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
