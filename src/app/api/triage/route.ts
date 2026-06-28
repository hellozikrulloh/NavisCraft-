import { createOpenAI } from '@ai-sdk/openai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { generateObject } from 'ai';
import { z } from 'zod';

const openai = createOpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'empty',
});
const google = createGoogleGenerativeAI({
  apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY || 'empty',
});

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

    const { object } = await generateObject({
      model: selectedLanguageModel,
      schema: z.object({
        scopeAccuracy: z.number().describe('Score from 0 to 20 measuring how clear and complete the job requirements are.'),
        techStackMatch: z.number().describe('Score from 0 to 20 based on how standard the tech stack is.'),
        budgetTime: z.number().describe('Score from 0 to 20 evaluating the budget and timeline realism.'),
        totalScore: z.number().describe('Total sum of the three scores plus a base score of 40 (so max 100).')
      }),
      prompt: `Analyze the following Upwork job description and evaluate it on a 100-point scale for an ideal client profile (ICP).
Provide the scores for Scope Accuracy (0-20), Tech Stack Match (0-20), and Budget & Time (0-20). The total score is the sum + 40 base score.
Job Description:
${prompt}`
    });

    return new Response(JSON.stringify(object), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (error) {
    console.error("Triage API Error:", error);
    return new Response(JSON.stringify({ error: "Failed to generate triage" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
