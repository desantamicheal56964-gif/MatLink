const PLACEHOLDER_KEYS = new Set(['MY_GEMINI_API_KEY', 'your_gemini_api_key_here']);

function isAiConfigured(): boolean {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.gemini_api_key,
    process.env.MATLINK_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
  ];
  return candidates.some((raw) => {
    if (typeof raw !== 'string') return false;
    const cleaned = raw.trim().replace(/^["']|["']$/g, '');
    return Boolean(cleaned && !PLACEHOLDER_KEYS.has(cleaned));
  });
}

export default function handler(_req: any, res: any) {
  return res.status(200).json({
    status: 'ok',
    service: 'matlink-pune-api',
    aiConfigured: isAiConfigured(),
  });
}
