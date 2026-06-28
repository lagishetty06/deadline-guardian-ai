import { NextResponse } from 'next/server';
import { getGeminiModel } from '@/lib/gemini/client';

export async function POST(req: Request) {
  try {
    const { completed_tasks, planned_tasks, hours_spent } = await req.json();

    const completed = completed_tasks || [];
    const planned = planned_tasks || [];
    const hours = hours_spent !== undefined ? hours_spent : 0;

    const model = getGeminiModel('gemini-2.5-flash', true);

    const systemPrompt = `You are a productivity reflection analyst. Analyze today's performance:
Completed tasks: ${JSON.stringify(completed)}
Planned tasks: ${JSON.stringify(planned)}
Actual hours spent: ${hours}

Calculate a productivity score (0-100), identify pattern insights, and suggest how tomorrow's plan should be adjusted.
Return ONLY valid JSON:
{
  "productivity_score": <0-100 integer>,
  "insights": [
    "<pattern insight 1>",
    "<pattern insight 2>"
  ],
  "tomorrow_adjustments": "<specific actionable advice for tomorrow>",
  "evening_summary": "<reflective summary, encouraging and analytical>"
}`;

    const result = await model.generateContent(systemPrompt);
    const responseText = result.response.text();
    const reflectionData = JSON.parse(responseText);

    return NextResponse.json(reflectionData);
  } catch (error) {
    console.error('Reflection Agent error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate reflection';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
