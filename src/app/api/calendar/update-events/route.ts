import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { updateCalendarEvent, deleteCalendarEvent } from '@/lib/google-calendar/client';

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    let accessToken = cookieStore.get('google_calendar_token')?.value;
    
    if (!accessToken) {
      const authHeader = req.headers.get('Authorization') || '';
      if (authHeader.startsWith('Bearer ')) {
        accessToken = authHeader.substring(7);
      }
    }

    if (!accessToken) {
      return NextResponse.json({ error: 'Google Calendar API Access Token not found. Please log in again.' }, { status: 401 });
    }

    const { subtasks, timezone } = await req.json();

    if (!subtasks || !Array.isArray(subtasks)) {
      return NextResponse.json({ error: 'Subtasks must be a valid array' }, { status: 400 });
    }

    const updatedSubtasks = [];
    const errors = [];

    for (const task of subtasks) {
      if (!task.calendar_event_id) {
        // No calendar event to update/delete
        updatedSubtasks.push(task);
        continue;
      }

      try {
        if (task.action === 'drop') {
          // Delete event from calendar
          await deleteCalendarEvent(accessToken, task.calendar_event_id);
          // Remove calendar ref from task
          const cleanTask = { ...task };
          delete cleanTask.calendar_event_id;
          delete cleanTask.calendar_link;
          updatedSubtasks.push({
            ...cleanTask,
            action: 'drop',
          });
        } else {
          // Update event on calendar
          const eventResult = await updateCalendarEvent(accessToken, task.calendar_event_id, {
            title: task.title,
            description: `Deadline Guardian AI task.\nCategory: ${task.category}\nPriority: ${task.priority}\nEstimated effort: ${task.effort_hours} hours.\nAction Status: ${task.action.toUpperCase()}`,
            startDate: task.scheduled_date,
            effortHours: task.effort_hours,
            timezone: timezone || 'UTC',
          });

          updatedSubtasks.push({
            ...task,
            calendar_link: eventResult.htmlLink,
          });
        }
      } catch (err) {
        console.error(`Error updating calendar event for "${task.title}":`, err);
        const errMsg = err instanceof Error ? err.message : 'Unknown error';
        errors.push({ title: task.title, error: errMsg });
        updatedSubtasks.push(task);
      }
    }

    return NextResponse.json({
      success: true,
      subtasks: updatedSubtasks,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error('Calendar Update Route error:', error);
    const errMsg = error instanceof Error ? error.message : 'Failed to update Google Calendar events';
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}
