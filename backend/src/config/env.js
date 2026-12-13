import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

function resolveSecret(envKey) {
  const value = process.env[envKey]?.trim();
  if (value && value.length >= 16) return value;
  if (isProduction) {
    console.warn(
      `[Vantage CRM] ${envKey} is not configured; using ephemeral in-memory signing key. Set ${envKey} in Secrets for persistent sessions.`
    );
  }
  // Ephemeral cryptographically random per-process key — never hardcoded in source
  return crypto.randomBytes(32).toString('hex');
}

const rawOrigins = [
  ...(process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:5173')
    .split(',')
    .map((o) => o.trim()),
  process.env.APP_URL ? process.env.APP_URL.trim().replace(/\/$/, '') : '',
].filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  port: Number(process.env.PORT) || 5000,
  explicitMongodbUri: process.env.MONGODB_URI?.trim() || '',
  mongodbUri: process.env.MONGODB_URI?.trim() || 'mongodb://127.0.0.1:27017/vantage_crm',
  jwtAccessSecret: resolveSecret('JWT_ACCESS_SECRET', 'vantage-dev-access'),
  jwtRefreshSecret: resolveSecret('JWT_REFRESH_SECRET', 'vantage-dev-refresh'),
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '30m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  refreshCookieMaxAgeMs: 7 * 24 * 60 * 60 * 1000,
  corsOrigins: Array.from(new Set(rawOrigins)),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX) || 300,
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX) || 40,
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'Vantage CRM <no-reply@vantagecrm.io>',
  },
  maxUploadBytes: (Number(process.env.MAX_UPLOAD_MB) || 5) * 1024 * 1024,
  ai: {
    enabled: process.env.AI_ENABLED !== 'false',
    provider: (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase(),
    model: (process.env.AI_MODEL || 'gemini-4-hydrogen').trim(),
    openaiModel: (process.env.AI_OPENAI_MODEL || 'gpt-4o-mini').trim(),
    embeddingModel: (process.env.AI_EMBEDDING_MODEL || 'gemini-embedding-2').trim(),
    openaiEmbeddingModel: (process.env.AI_OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small').trim(),
    geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
    openaiApiKey: process.env.OPENAI_API_KEY?.trim() || '',
    maxContextTokens: Number(process.env.AI_MAX_CONTEXT_TOKENS) || 8000,
    maxOutputTokens: Number(process.env.AI_MAX_OUTPUT_TOKENS) || 1400,
    requestTimeoutMs: Number(process.env.AI_REQUEST_TIMEOUT) || 30000,
    vectorProvider: (process.env.VECTOR_PROVIDER || 'mongodb').trim().toLowerCase(),
    vectorIndexName: (process.env.VECTOR_INDEX_NAME || 'ai_knowledge_vector_index').trim(),
    maxResults: Number(process.env.AI_MAX_RESULTS) || 12,
    maxHistoryMessages: Number(process.env.AI_MAX_HISTORY_MESSAGES) || 10,
    rateLimitWindowMs: Number(process.env.AI_RATE_LIMIT_WINDOW) || 15 * 60 * 1000,
    rateLimitMaxRequests: Number(process.env.AI_RATE_LIMIT_MAX_REQUESTS) || 60,
  },
};

