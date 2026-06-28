export interface CalendarEventInput {
  title: string;
  description: string;
  startDate: string; // YYYY-MM-DD
  effortHours?: number;
  timezone?: string;
}

/**
 * Creates a Google Calendar event for a given subtask
 */
export async function createCalendarEvent(
  accessToken: string,
  event: CalendarEventInput
) {
  // If we have effort hours, schedule a specific time block (e.g. starting at 9:00 AM)
  // Otherwise, create an all-day event
  let body: Record<string, unknown> = {};
  const tz = event.timezone || 'UTC';

  if (event.effortHours && event.effortHours > 0) {
    const startHour = 9; // Start at 9 AM
    const endHour = startHour + Math.ceil(event.effortHours);
    
    // Construct ISO string for start and end times
    const startDateTime = `${event.startDate}T09:00:00`;
    const endDateTime = `${event.startDate}T${String(endHour).padStart(2, '0')}:00:00`;

    body = {
      summary: event.title,
      description: event.description,
      start: {
        dateTime: startDateTime,
        timeZone: tz,
      },
      end: {
        dateTime: endDateTime,
        timeZone: tz,
      },
    };
  } else {
    // For all-day events, the end date must be exclusive (day after start date)
    const startDateObj = new Date(event.startDate);
    const endDateObj = new Date(startDateObj);
    endDateObj.setDate(startDateObj.getDate() + 1);
    const endDateStr = endDateObj.toISOString().split('T')[0];

    body = {
      summary: event.title,
      description: event.description,
      start: {
        date: event.startDate,
      },
      end: {
        date: endDateStr,
      },
    };
  }

  const response = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(`Google Calendar API Error: ${errorData.error?.message || response.statusText}`);
  }

  return response.json();
}

/**
 * Updates an existing Google Calendar event
 */
export async function updateCalendarEvent(
  accessToken: string,
  eventId: string,
  event: Partial<CalendarEventInput>
) {
  const fetchUrl = `https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`;

  // Get current event to modify
  const getResponse = await fetch(fetchUrl, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!getResponse.ok) {
    throw new Error(`Failed to retrieve calendar event to update: ${getResponse.statusText}`);
  }

  const currentEvent = await getResponse.json();

  // Patch properties
  if (event.title) currentEvent.summary = event.title;
  if (event.description) currentEvent.description = event.description;
  
  if (event.startDate) {
    if (currentEvent.start.date) {
      // All day event update
      currentEvent.start.date = event.startDate;
      const startDateObj = new Date(event.startDate);
      const endDateObj = new Date(startDateObj);
      endDateObj.setDate(startDateObj.getDate() + 1);
      currentEvent.end.date = endDateObj.toISOString().split('T')[0];
    } else if (currentEvent.start.dateTime) {
      // Date-time event update
      const tz = event.timezone || currentEvent.start.timeZone || 'UTC';
      const hours = event.effortHours || 2;
      currentEvent.start.dateTime = `${event.startDate}T09:00:00`;
      currentEvent.start.timeZone = tz;
      currentEvent.end.dateTime = `${event.startDate}T${String(9 + Math.ceil(hours)).padStart(2, '0')}:00:00`;
      currentEvent.end.timeZone = tz;
    }
  }

  const response = await fetch(fetchUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(currentEvent),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(`Google Calendar Update Error: ${errorData.error?.message || response.statusText}`);
  }

  return response.json();
}

/**
 * Deletes a Google Calendar event
 */
export async function deleteCalendarEvent(accessToken: string, eventId: string) {
  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok && response.status !== 404) {
    throw new Error(`Google Calendar Delete Error: ${response.statusText}`);
  }

  return true;
}
