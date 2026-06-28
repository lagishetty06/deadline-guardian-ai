import { NextResponse } from 'next/server';
import { getGeminiModel } from '@/lib/gemini/client';

export async function POST(req: Request) {
  try {
    const { subtasks, risk_score, energy_preference } = await req.json();

    const tasks = subtasks || [];
    const risk = risk_score !== undefined ? risk_score : 50;
    const energy = energy_preference || 'medium';

    const model = getGeminiModel('gemini-2.5-flash', true);

    const systemPrompt = `You are an expert executive coach. Analyze today's tasks:
Tasks: ${JSON.stringify(tasks)}
Current overall deadline risk score: ${risk}%
User's energy level preference today: "${energy}" (high, medium, low)

Create a highly focused today's plan. Block out hourly slots starting from 9:00 AM. Adjust task scheduling based on energy preferences (e.g., tackle critical things first if energy is high; build momentum with small tasks if energy is low).
Return ONLY valid JSON:
{
  "coach_summary": "<one sentence advice for the day>",
  "time_blocks": [
    {
      "time": "<e.g. 09:00 AM - 10:30 AM>",
      "task_title": "<subtask title or 'Break' or 'Refuel'>",
      "focus_tip": "<short tip for this specific block>"
    }
  ],
  "mindset_quote": "<motivating quote>"
}`;

    const result = await model.generateContent(systemPrompt);
    const responseText = result.response.text();
    const coachPlan = JSON.parse(responseText);

    return NextResponse.json(coachPlan);
  } catch (error) {
    console.error('Coach Agent error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate daily coach plan';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
