// POST { question, history: [{ role, content }] } -> { reply, pages, show }
import Anthropic from '../../../lib/vendor/anthropic.js';
import { reply } from '../../../lib/receptionist/chat.js';
import { claudeModel } from '../../../lib/receptionist/claude.js';
import { json, readPost, useOne, LIMITS } from '../../../lib/receptionist/http.js';

const OFF = 'The AI receptionist is taking a break. You can still pick a time for a call or leave a message below.';

export async function onRequestPost({ request, env }) {
  const { body, error } = await readPost(request);
  if (error) return error;
  const question = typeof body.question === 'string' ? body.question.trim() : '';
  if (!question) return json({ error: 'question' }, 400);
  if (question.length > LIMITS.questionChars) return json({ reply: `Please keep a question under ${LIMITS.questionChars} characters. For anything longer, leave a message below.`, pages: [], show: 'message' });
  // The browser keeps the conversation and sends it back. Take only plain text, and start with the visitor.
  const history = (Array.isArray(body.history) ? body.history : [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-LIMITS.history)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 1000) }));
  while (history.length && history[0].role !== 'user') history.shift();

  if (!env.ANTHROPIC_API_KEY || !env.FORMS) return json({ reply: OFF, pages: [], show: 'message', off: true });
  const over = await useOne(env.FORMS, request, env, 'chat', LIMITS.messagesPerDay, LIMITS.messagesPerVisitor);
  if (over) {
    return json({ reply: over === 'visitor' ? "You've reached today's message limit for this demo. Pick a time for a call, or leave a message below." : 'The AI receptionist has reached its limit for today. You can still pick a time for a call or leave a message below.', pages: [], show: 'message', off: true });
  }
  try {
    const r = await reply({ question, history, model: claudeModel(env) });
    if (r.problems.length) console.warn('receptionist answer rejected', r.problems.join('; '));
    return json({ reply: r.reply, pages: r.pages, show: r.show });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) console.error('receptionist: Claude rate limit');
    else if (e instanceof Anthropic.APIError) console.error('receptionist: Claude API error', e.status, e.message);
    else console.error('receptionist failed', e);
    return json({ reply: OFF, pages: [], show: 'message' });
  }
}
