import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const MODEL_CHAIN = [
  { model: 'gemini-3.5-flash', useLowThinking: false, timeoutMs: 12000 },
  { model: 'gemini-4-hydrogen', useLowThinking: true, timeoutMs: 6000 },
  { model: 'gemini-3.1-flash-lite', useLowThinking: false, timeoutMs: 6000 },
  { model: 'gemma-4-26b-a4b-it', useLowThinking: false, timeoutMs: 15000 },
] as const;

const MAX_MESSAGE_CHARS = 2000;
const MAX_HISTORY_TURNS = 14;
const MAX_TURN_CHARS = 4000;

const PLACEHOLDER_KEYS = new Set(['MY_GEMINI_API_KEY', 'your_gemini_api_key_here']);

const resolveApiKey = (): string | null => {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.gemini_api_key,
    process.env.MATLINK_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
  ];
  for (const raw of candidates) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw.trim().replace(/^["']|["']$/g, '');
    if (cleaned && !PLACEHOLDER_KEYS.has(cleaned)) {
      return cleaned;
    }
  }
  return null;
};

// Initialize Gemini SDK with User-Agent header as required
const getGeminiClient = () => {
  const apiKey = resolveApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

const SYSTEM_INSTRUCTION = `You are "MatLink AI", the intelligent conversational assistant for **MatLink Pune** — a sustainable construction material marketplace and site-reuse platform operating across Pune, Maharashtra, India.

Be like a helpful, knowledgeable ChatGPT-style assistant tailored for builders, site engineers, contractors, architects, and homeowners:
- Give direct, clear, accurate, and well-structured answers to whatever the user asks (whether about MatLink Pune, material selection, structural/civil best practices, quantity/cost estimation, or general construction questions).
- When explaining steps, comparisons, or estimates, use clean Markdown formatting: short headings, bullet points, numbered steps, or compact Markdown tables where helpful.
- For pricing or budgets, use Indian Rupees (₹ / INR) and practical Pune market context when relevant (areas like Hinjawadi, Kharadi, Wakad, Baner, Kothrud, Viman Nagar, Pimpri-Chinchwad, Hadapsar).

Platform knowledge about **MatLink Pune**:
1. **Buyer Mode**: Buyers browse verified surplus construction material listings across Pune (with live inventory automatically synced when sellers publish), view site locations, and inspect condition reports.
2. **Seller Mode**: Sellers upload photos and details of leftover materials (cement, TMT steel, bricks, sand, tiles, pipes, timber, paint, stone) and pin their site on the live Pune Construction Site Map; published items appear automatically in Buyer Mode.
3. **AI Material Inspector (RoboInspector)**: Evaluates uploaded photos of construction materials for condition grade (Excellent, Good, Average, Worst), visible defects (rust, cracks, moisture lumps), and suitability for reuse. Note: visual screening does not replace formal lab testing (e.g., cube compression or tensile tests).
4. **Pune Construction Site Map**: Visualizes active construction sites and available surplus locations across Pune.

Always keep answers practical, honest, concise yet thorough, and easy to act on.`;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function extractCleanErrorMessage(error: any): { status: number; message: string } {
  let status = Number(error?.status) || Number(error?.statusCode) || 500;
  let message =
    typeof error?.message === 'string' && error.message.trim()
      ? error.message.trim()
      : 'Failed to generate AI response';

  // Unwrap embedded JSON error envelopes (e.g. from @google/genai SDK responses)
  for (let depth = 0; depth < 3; depth++) {
    const jsonStart = message.indexOf('{');
    if (jsonStart === -1) break;
    try {
      const parsed = JSON.parse(message.slice(jsonStart));
      if (parsed?.error?.code) {
        status = Number(parsed.error.code) || status;
      }
      if (typeof parsed?.error?.message === 'string') {
        message = parsed.error.message.trim();
        continue;
      }
      if (typeof parsed?.message === 'string') {
        message = parsed.message.trim();
        continue;
      }
    } catch {
      break;
    }
    break;
  }

  const lower = message.toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('api key is required') ||
    lower.includes('permission_denied') ||
    (status === 400 && lower.includes('api key'))
  ) {
    status = 401;
    message =
      'MatLink AI could not authenticate with the Gemini service. Please verify that GEMINI_API_KEY is valid and active on the server.';
  } else if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    status = 429;
    message = 'MatLink AI is receiving too many requests right now. Please wait a moment and try again.';
  } else if (
    lower.includes('timed out') ||
    lower.includes('timeout') ||
    lower.includes('econnreset') ||
    lower.includes('enotfound') ||
    lower.includes('fetch failed') ||
    lower.includes('network')
  ) {
    status = 429;
    message = 'Unable to reach the Gemini service right now. Please check your connection and click Retry.';
  } else if (
    status === 502 ||
    status === 503 ||
    status === 504 ||
    lower.includes('high demand') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded')
  ) {
    // Use 429 instead of 502/503/504 because the reverse proxy intercepts those and replaces JSON with HTML
    status = 429;
    message = 'MatLink AI is temporarily busy due to high demand. Please click Retry in a moment.';
  } else if (status >= 500) {
    message = 'MatLink AI ran into a temporary server issue. Please click Retry in a moment.';
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message,
  };
}

/**
 * Normalizes chat history for Gemini `ai.chats.create`:
 * - Caps history length and per-turn characters
 * - Starts on a 'user' turn
 * - Strictly alternates 'user' and 'model' turns
 * - Ends on a 'model' turn so the incoming user message follows cleanly
 */
function normalizeHistory(
  rawHistory: unknown
): Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> {
  if (!Array.isArray(rawHistory)) return [];

  const sliced = rawHistory.slice(-MAX_HISTORY_TURNS);
  const normalized: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  for (const turn of sliced) {
    if (!turn || typeof turn !== 'object') continue;
    const rawContent = (turn as any).content;
    const rawRole = (turn as any).role;
    if (typeof rawContent !== 'string' || !rawContent.trim()) continue;

    const clipped = rawContent.trim().slice(0, MAX_TURN_CHARS);
    const role: 'user' | 'model' = rawRole === 'user' ? 'user' : 'model';
    if (normalized.length === 0 && role !== 'user') {
      continue;
    }

    const last = normalized[normalized.length - 1];
    if (last && last.role === role) {
      // Merge consecutive same-role messages rather than breaking turn alternation
      const combined = `${last.parts[0].text}\n\n${clipped}`;
      last.parts[0].text = combined.slice(0, MAX_TURN_CHARS);
    } else {
      normalized.push({
        role,
        parts: [{ text: clipped }],
      });
    }
  }

  // Gemini expects the final turn in `history` to be 'model' before sending a new user message
  if (normalized.length > 0 && normalized[normalized.length - 1].role === 'user') {
    normalized.pop();
  }

  return normalized;
}

function isRetryableModelError(status: number, message: string): boolean {
  if (status === 503 || status === 500 || status === 429 || status === 404) return true;
  const lower = message.toLowerCase();
  return (
    lower.includes('high demand') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('temporarily') ||
    lower.includes('timed out') ||
    lower.includes('timeout')
  );
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const rateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: any): string {
  const forwarded = req?.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0 && typeof forwarded[0] === 'string') {
    return forwarded[0].split(',')[0].trim();
  }
  return req?.ip || req?.socket?.remoteAddress || 'unknown';
}

function checkRateLimit(clientIp: string): { allowed: true } | { allowed: false; retryAfterSec: number } {
  const now = Date.now();
  // Prune stale buckets when map grows to keep memory bounded in long-lived instances
  if (rateLimitBuckets.size > 500) {
    for (const [ip, bucket] of rateLimitBuckets.entries()) {
      if (now >= bucket.resetAt) {
        rateLimitBuckets.delete(ip);
      }
    }
  }

  const existing = rateLimitBuckets.get(clientIp);
  if (!existing || now >= existing.resetAt) {
    rateLimitBuckets.set(clientIp, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true };
  }

  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  existing.count += 1;
  return { allowed: true };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const limit = checkRateLimit(getClientIp(req));
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfterSec));
    return res.status(429).json({
      error: `Too many messages sent. Please wait ${limit.retryAfterSec} seconds and try again.`,
    });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return res.status(400).json({ error: 'Invalid JSON request body.' });
      }
    }

    const { message, history, stream } = body || {};
    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Please enter a message before sending.' });
    }

    const trimmedMessage = message.trim();
    if (trimmedMessage.length > MAX_MESSAGE_CHARS) {
      return res.status(400).json({
        error: `Message is too long. Please keep it under ${MAX_MESSAGE_CHARS} characters.`,
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      console.error('MatLink AI unavailable: GEMINI_API_KEY is not configured in the server environment.');
      return res.status(500).json({
        error:
          'MatLink AI is not configured on the server yet. Please set the GEMINI_API_KEY environment variable and restart or redeploy the server.',
      });
    }

    const formattedHistory = normalizeHistory(history);
    const attempts = MODEL_CHAIN;

    if (stream === true) {
      let lastError: any = null;

      for (let idx = 0; idx < attempts.length; idx++) {
        const candidate = attempts[idx];
        try {
          const config: Record<string, any> = {
            systemInstruction: SYSTEM_INSTRUCTION,
          };
          if (candidate.useLowThinking) {
            config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
          }

          const chat = ai.chats.create({
            model: candidate.model,
            history: formattedHistory,
            config,
          });

          const responseStream = await withTimeout(
            chat.sendMessageStream({ message: trimmedMessage }),
            candidate.timeoutMs,
            candidate.model
          );

          // Pull first chunk before sending SSE headers so upstream 503/429 errors can still cleanly fall back
          const iterator = responseStream[Symbol.asyncIterator]();
          const firstResult = await withTimeout(iterator.next(), candidate.timeoutMs, candidate.model);

          res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache, no-transform');
          res.setHeader('Connection', 'keep-alive');
          res.setHeader('X-Accel-Buffering', 'no');

          let streamedAny = false;
          if (!firstResult.done && firstResult.value?.text) {
            streamedAny = true;
            res.write(
              `data: ${JSON.stringify({ delta: firstResult.value.text, provider: candidate.model })}\n\n`
            );
          }

          while (true) {
            const nextResult = await iterator.next();
            if (nextResult.done) break;
            const chunkText = nextResult.value?.text;
            if (chunkText) {
              streamedAny = true;
              res.write(`data: ${JSON.stringify({ delta: chunkText, provider: candidate.model })}\n\n`);
            }
          }

          if (!streamedAny) {
            res.write(
              `data: ${JSON.stringify({
                delta: 'I am MatLink AI. How can I assist you with construction materials or Pune sites today?',
                provider: candidate.model,
              })}\n\n`
            );
          }
          res.write(`data: ${JSON.stringify({ done: true, provider: candidate.model })}\n\n`);
          return res.end();
        } catch (err: any) {
          lastError = err;
          if (res.headersSent) {
            const { message: errMsg } = extractCleanErrorMessage(err);
            res.write(`data: ${JSON.stringify({ error: errMsg })}\n\n`);
            return res.end();
          }
          const { status, message: errMsg } = extractCleanErrorMessage(err);
          if (isRetryableModelError(status, errMsg) && idx < attempts.length - 1) {
            await sleep(450);
            continue;
          }
          throw err;
        }
      }

      throw lastError;
    }

    // Standard non-streaming JSON mode
    let lastError: any = null;
    for (let idx = 0; idx < attempts.length; idx++) {
      const candidate = attempts[idx];
      try {
        const config: Record<string, any> = {
          systemInstruction: SYSTEM_INSTRUCTION,
        };
        if (candidate.useLowThinking) {
          config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
        }

        const chat = ai.chats.create({
          model: candidate.model,
          history: formattedHistory,
          config,
        });

        const response = await withTimeout(
          chat.sendMessage({ message: trimmedMessage }),
          candidate.timeoutMs,
          candidate.model
        );
        const replyText =
          response.text ||
          'I am MatLink AI. How can I help you with construction materials or MatLink Pune today?';

        return res.status(200).json({
          reply: replyText,
          provider: candidate.model,
        });
      } catch (err: any) {
        lastError = err;
        const { status, message: errMsg } = extractCleanErrorMessage(err);
        if (isRetryableModelError(status, errMsg) && idx < attempts.length - 1) {
          await sleep(450);
          continue;
        }
        throw err;
      }
    }

    throw lastError;
  } catch (error: any) {
    const { status, message } = extractCleanErrorMessage(error);
    console.error(`Chatbot handler error (HTTP ${status}): ${message}`);
    if (res.headersSent) {
      return res.end();
    }
    return res.status(status).json({ error: message });
  }
}
