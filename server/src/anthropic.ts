import Anthropic from '@anthropic-ai/sdk';

let _client: Anthropic | null = null;
function getClient(): Anthropic {
  if (_client) return _client;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      'ANTHROPIC_API_KEY is not set. Add it to .env at the repo root, then restart the server.'
    );
  }
  _client = new Anthropic({ apiKey });
  return _client;
}

function getModel(): string {
  return process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6';
}

export async function jsonCompletion<T = unknown>(
  system: string,
  user: string,
  maxTokens = 1500
): Promise<T> {
  const resp = await getClient().messages.create({
    model: getModel(),
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: user }],
  });
  const text = resp.content
    .map((b) => (b.type === 'text' ? b.text : ''))
    .join('')
    .replace(/```json|```/g, '')
    .trim();
  return JSON.parse(text) as T;
}

export async function textCompletion(
  system: string,
  user: string,
  maxTokens = 1000
): Promise<string> {
  const resp = await getClient().messages.create({
    model: getModel(),
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: user }],
  });
  return resp.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim();
}
