import { NextResponse } from 'next/server';
import { getGeminiModel } from '@/lib/gemini/client';
import { differenceInDays, addDays, format } from 'date-fns';

interface RawSubtask {
  title: string;
  effort_hours: number;
  priority: 'critical' | 'high' | 'medium' | 'low';
  category: 'learning' | 'building' | 'review' | 'admin';
  can_parallelize: boolean;
}

interface WeightedSubtask extends RawSubtask {
  eisenhower_quadrant: 1 | 2 | 3 | 4;
  score: number;
}

export async function POST(req: Request) {
  try {
    const { title, due_date, hours_per_day } = await req.json();

    if (!title || !due_date) {
      return NextResponse.json({ error: 'Title and due date are required' }, { status: 400 });
    }

    const daysLeft = Math.max(1, differenceInDays(new Date(due_date), new Date()));
    const hours = hours_per_day || 6;

    const model = getGeminiModel('gemini-2.5-flash', true);

    const systemPrompt = `You are an expert project planner. Break the goal "${title}" due in ${daysLeft} days into specific, actionable subtasks. For each subtask return:
- title (string, max 60 chars)
- effort_hours (realistic float)
- priority: "critical" | "high" | "medium" | "low"
- category: "learning" | "building" | "review" | "admin"
- can_parallelize (boolean)
Respond ONLY with a valid JSON array. No explanation. No markdown.`;

    const result = await model.generateContent(systemPrompt);
    const responseText = result.response.text();
    let subtasks = JSON.parse(responseText);

    // Apply Priority Agent logic to order subtasks and assign schedule days
    // Urgency = 1 / effort_hours (higher effort is prioritized if critical)
    // Priority weight: critical = 4, high = 3, medium = 2, low = 1
    const priorityWeights: Record<string, number> = {
      critical: 4,
      high: 3,
      medium: 2,
      low: 1,
    };

    // Score subtasks: weight * 10 - effort_hours
    // Critical/High priority subtasks with lower effort first (Eisenhower principle)
    subtasks = subtasks.map((task: RawSubtask) => {
      const weight = priorityWeights[task.priority] || 2;
      // Assign an Eisenhower quadrant:
      // Critical/High + learning/building = Q1 (Urgent & Important)
      // Critical/High + admin/review = Q2 (Important but less urgent)
      // Medium/Low + learning/building = Q3 (Urgent but less important)
      // Medium/Low + admin/review = Q4 (Not urgent & Not important)
      let quadrant: 1 | 2 | 3 | 4 = 2;
      if (['critical', 'high'].includes(task.priority)) {
        quadrant = ['learning', 'building'].includes(task.category) ? 1 : 2;
      } else {
        quadrant = ['learning', 'building'].includes(task.category) ? 3 : 4;
      }

      return {
        ...task,
        eisenhower_quadrant: quadrant,
        score: weight * 10 - task.effort_hours,
      };
    });

    // Sort by Eisenhower Quadrant first, then by score descending
    subtasks.sort((a: WeightedSubtask, b: WeightedSubtask) => {
      if (a.eisenhower_quadrant !== b.eisenhower_quadrant) {
        return a.eisenhower_quadrant - b.eisenhower_quadrant;
      }
      return b.score - a.score;
    });

    // Schedule subtasks over the days left based on hours_per_day
    let currentDayOffset = 0;
    let accumulatedHoursForDay = 0;

    const scheduledSubtasks = subtasks.map((task: WeightedSubtask) => {
      // If adding this task exceeds daily limit and we still have days left, roll over to next day
      if (accumulatedHoursForDay + task.effort_hours > hours && currentDayOffset < daysLeft - 1) {
        currentDayOffset += 1;
        accumulatedHoursForDay = 0;
      }

      const scheduledDate = format(addDays(new Date(), currentDayOffset), 'yyyy-MM-dd');
      accumulatedHoursForDay += task.effort_hours;

      // Clean up internal score fields
      const cleanTask = { ...task };
      delete (cleanTask as Partial<WeightedSubtask>).score;

      return {
        ...cleanTask,
        scheduled_date: scheduledDate,
        completed: false,
        action: 'keep',
      };
    });

    return NextResponse.json({ subtasks: scheduledSubtasks });
  } catch (error) {
    console.error('Planner Agent error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate plan';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
