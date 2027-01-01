import Anthropic from '../vendor/anthropic.js';

// The model function for doc-answers, using Claude with a fixed JSON reply format.
export function claudeModel(env) {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL || undefined, timeout: 20000, maxRetries: 1 });
  return async ({ system, messages, schema }) => {
    const res = await client.messages.create({
      model: env.RECEPTIONIST_MODEL || 'claude-haiku-5-5',
      max_tokens: 4000,
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages,
      output_config: { effort: env.RECEPTIONIST_EFFORT || 'medium', format: { type: 'json_schema', schema } },
    });
    console.log('receptionist usage', JSON.stringify({ model: res.model, stop: res.stop_reason, in: res.usage.input_tokens, cached: res.usage.cache_read_input_tokens, wrote: res.usage.cache_creation_input_tokens, out: res.usage.output_tokens }));
    if (res.stop_reason !== 'end_turn') return null;
    try {
      return JSON.parse(res.content.filter((b) => b.type === 'text').map((b) => b.text).join(''));
    } catch {
      return null;
    }
  };
}
