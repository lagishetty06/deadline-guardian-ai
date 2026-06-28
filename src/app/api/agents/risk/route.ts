import { NextResponse } from 'next/server';
import { getGeminiModel } from '@/lib/gemini/client';
import { differenceInDays } from 'date-fns';

export async function POST(req: Request) {
  try {
    const { title, due_date, progress, completed_count, total_count, hours_per_day, missed_count } = await req.json();

    if (!title || !due_date) {
      return NextResponse.json({ error: 'Title and due date are required' }, { status: 400 });
    }

    const daysLeft = differenceInDays(new Date(due_date), new Date());
    const hours = hours_per_day || 6;
    const progressPercent = progress !== undefined ? progress : 0;
    const completed = completed_count !== undefined ? completed_count : 0;
    const total = total_count !== undefined ? total_count : 0;
    const missed = missed_count !== undefined ? missed_count : 0;

    const model = getGeminiModel('gemini-2.5-flash', true);

    const systemPrompt = `You are a deadline risk analyst. Analyze:
- Task: "${title}", due ${daysLeft} days from now
- Progress: ${progressPercent}% complete
- Completed: ${completed}/${total} subtasks
- Available hours/day: ${hours}
- Missed tasks (overdue): ${missed}
Calculate and return ONLY valid JSON:
{
  "risk_score": <0-100 integer>,
  "risk_level": "safe" | "caution" | "danger" | "critical",
  "predicted_completion_date": "<ISO date>",
  "top_risk_factor": "<one sentence>",
  "recommended_action": "<one actionable sentence>"
}`;

    const result = await model.generateContent(systemPrompt);
    const responseText = result.response.text();
    const riskAnalysis = JSON.parse(responseText);

    return NextResponse.json(riskAnalysis);
  } catch (error) {
    console.error('Risk Agent error:', error);
    const message = error instanceof Error ? error.message : 'Failed to analyze risk';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
