import { NextResponse } from 'next/server';
import { getGeminiModel } from '@/lib/gemini/client';

export async function POST(req: Request) {
  try {
    const { title, category } = await req.json();

    if (!title) {
      return NextResponse.json({ error: 'Subtask title is required' }, { status: 400 });
    }

    const type = category || 'project';
    const model = getGeminiModel('gemini-2.5-flash', true);

    const systemPrompt = `You are a learning assistant. Generate structured educational resources for the subtask: "${title}", which belongs to a "${type}" goal.
Return ONLY valid JSON:
{
  "notes": "<comprehensive study notes / how-to-guide in markdown format, 3-4 paragraphs>",
  "key_concepts": [
    {
      "concept": "<concept name>",
      "definition": "<simple explanation>"
    }
  ],
  "quiz_questions": [
    {
      "question": "<multiple choice question>",
      "options": ["<option A>", "<option B>", "<option C>", "<option D>"],
      "correct_index": <0-3 integer>,
      "explanation": "<why this option is correct>"
    }
  ]
}`;

    const result = await model.generateContent(systemPrompt);
    const responseText = result.response.text();
    const learningResources = JSON.parse(responseText);

    return NextResponse.json(learningResources);
  } catch (error) {
    console.error('Learning Agent error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate learning resources';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
