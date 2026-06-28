import { NextResponse } from 'next/server';
import { getGeminiModel } from '@/lib/gemini/client';

export async function POST(req: Request) {
  try {
    const { title, due_date, progress, recovery_prob, recipient_context } = await req.json();

    if (!title || !due_date) {
      return NextResponse.json({ error: 'Title and due date are required' }, { status: 400 });
    }

    const recipient = recipient_context || 'recipient';
    const progressPercent = progress !== undefined ? progress : 0;
    const probability = recovery_prob !== undefined ? recovery_prob : 30;

    const model = getGeminiModel('gemini-2.5-flash', true);

    const systemPrompt = `The user cannot realistically complete "${title}" by ${due_date}.
Current progress: ${progressPercent}%. Recovery probability: ${probability}%.
Recipient context: The recipient is the user's ${recipient}.
Write a professional, polite deadline extension request email to this person.
Also list 3 typical meetings or tasks from their calendar that should be deferred to free up time.
Return ONLY valid JSON:
{
  "email_subject": "<string>",
  "email_body": "<professional email body, 3 paragraphs, formatted with newlines>",
  "tone": "formal" | "semi-formal",
  "defer_suggestions": [
    {
      "title": "<event>",
      "reason": "<why defer>"
    }
  ]
}`;

    const result = await model.generateContent(systemPrompt);
    const responseText = result.response.text();
    const negotiationDraft = JSON.parse(responseText);

    return NextResponse.json(negotiationDraft);
  } catch (error) {
    console.error('Negotiation Agent error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate negotiation plan';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
