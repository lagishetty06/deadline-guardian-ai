import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createCalendarEvent } from '@/lib/google-calendar/client';

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    let accessToken = cookieStore.get('google_calendar_token')?.value;
    
    // Fallback to Auth header
    if (!accessToken) {
      const authHeader = req.headers.get('Authorization') || '';
      if (authHeader.startsWith('Bearer ')) {
        accessToken = authHeader.substring(7);
      }
    }

    if (!accessToken) {
      return NextResponse.json({ error: 'Google Calendar API Access Token not found. Please log in again with Google.' }, { status: 401 });
    }

    const { subtasks, timezone } = await req.json();

    if (!subtasks || !Array.isArray(subtasks)) {
      return NextResponse.json({ error: 'Subtasks must be a valid array' }, { status: 400 });
    }

    const updatedSubtasks = [];
    const errors = [];

    for (const task of subtasks) {
      if (task.calendar_event_id) {
        // Event already exists, skip or keep as is
        updatedSubtasks.push(task);
        continue;
      }

      try {
        const eventResult = await createCalendarEvent(accessToken, {
          title: task.title,
          description: `Deadline Guardian AI task.\nCategory: ${task.category}\nPriority: ${task.priority}\nEstimated effort: ${task.effort_hours} hours.`,
          startDate: task.scheduled_date,
          effortHours: task.effort_hours,
          timezone: timezone || 'UTC',
        });

        updatedSubtasks.push({
          ...task,
          calendar_event_id: eventResult.id,
          calendar_link: eventResult.htmlLink,
        });
      } catch (err) {
        console.error(`Error creating calendar event for task "${task.title}":`, err);
        const errMsg = err instanceof Error ? err.message : 'Unknown error';
        errors.push({ title: task.title, error: errMsg });
        // Still push original task in case of error
        updatedSubtasks.push(task);
      }
    }

    return NextResponse.json({
      success: true,
      subtasks: updatedSubtasks,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error('Calendar Create Route error:', error);
    const errMsg = error instanceof Error ? error.message : 'Failed to sync with Google Calendar';
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}
