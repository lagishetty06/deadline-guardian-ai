import { NextResponse } from 'next/server';
import { getGeminiModel } from '@/lib/gemini/client';
import { differenceInDays } from 'date-fns';

export async function POST(req: Request) {
  try {
    const { title, due_date, completed_tasks, remaining_tasks, hours_per_day } = await req.json();

    if (!title || !due_date) {
      return NextResponse.json({ error: 'Title and due date are required' }, { status: 400 });
    }

    const daysLeft = Math.max(1, differenceInDays(new Date(due_date), new Date()));
    const hours = hours_per_day || 6;

    const model = getGeminiModel('gemini-2.5-flash', true);

    const systemPrompt = `The user is critically behind on "${title}" due in ${daysLeft} days.
Completed: ${JSON.stringify(completed_tasks)}
Remaining: ${JSON.stringify(remaining_tasks)}  
Hours/day available: ${hours}
Build a recovery plan. Be ruthless — drop or defer low-priority tasks.
Return ONLY valid JSON:
{
  "recovery_plan": [
    {
      "subtask": "<title>",
      "new_date": "<YYYY-MM-DD>",
      "effort_hours": <float>,
      "action": "keep" | "defer" | "drop",
      "reason": "<why this action was taken>"
    }
  ],
  "dropped_tasks": ["<title1>", "<title2>"],
  "success_probability": <0-100>,
  "key_message": "<one motivating but honest sentence>"
}`;

    const result = await model.generateContent(systemPrompt);
    const responseText = result.response.text();
    const recoveryPlan = JSON.parse(responseText);

    return NextResponse.json(recoveryPlan);
  } catch (error) {
    console.error('Recovery Agent error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate recovery plan';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
