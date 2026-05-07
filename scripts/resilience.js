import 'dotenv/config';

export async function callLLM(endpoint, body, options = {}) {
  const { timeout = 30000, baseUrl = 'https://api.mistral.ai' } = options;
  const url = `${baseUrl}${endpoint}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const start = Date.now();
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.MISTRAL_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`API error ${response.status}: ${error}`);
    }

    const data = await response.json();
    console.log(`[Mistral] ${endpoint} répondu en ${Date.now() - start}ms`);
    return data;

  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') throw new Error(`Timeout Mistral après ${timeout}ms`);
    throw err;
  }
}

export function callChat(messages, options = {}) {
  const { model = 'mistral-small-latest', timeout, baseUrl, ...bodyExtra } = options;
  return callLLM('/v1/chat/completions', { model, messages, ...bodyExtra }, { timeout, baseUrl });
}

export function callEmbedding(input, options = {}) {
  return callLLM('/v1/embeddings', { model: 'mistral-embed', input }, options);
}

export async function withRetry(fn, maxRetries = 3, baseDelay = 1000) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const isRetryable = error.message.includes('429') || error.message.includes('503');
      const isLastAttempt = attempt === maxRetries;

      if (!isRetryable || isLastAttempt) throw error;
        const delay = Math.pow(2, attempt) * baseDelay + Math.random() * 500;
        console.log(`[Retry] Tentative ${attempt + 1}/${maxRetries} dans ${Math.round(delay)}ms`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
}

export class CircuitBreaker {
  constructor(options = {}) {
    this.threshold = options.threshold || 5;  // pannes consécutives avant ouverture
    this.timeout = options.timeout || 30000;   // durée de l'état "ouvert" en ms
    this.failures = 0;
    this.state = 'CLOSED'; // CLOSED, OPEN, HALF_OPEN
    this.nextAttempt = Date.now();
  }

  async call(fn) {
    if (this.state === 'OPEN') {
      if (Date.now() < this.nextAttempt) {
        throw new Error('Circuit ouvert - service indisponible, réessayez plus tard');
      }
        this.state = 'HALF_OPEN';
    }
    try {
      const result = await fn();
        this.onSuccess();
        return result;
      } catch (error) {
        this.onFailure();
        throw error;
      }
    }

  onSuccess() {
    this.failures = 0;
    this.state = 'CLOSED';
  }

  onFailure() {
    this.failures++;
    if (this.failures >= this.threshold) {
      this.state = 'OPEN';
      this.nextAttempt = Date.now() + this.timeout;
      console.error(`[CircuitBreaker] Circuit ouvert - ${this.failures} pannes consécutives`);
    }
  }
}

export const llmBreaker = new CircuitBreaker({ threshold: 5, timeout: 30000 });
export const embeddingBreaker = new CircuitBreaker({ threshold: 5, timeout: 30000 });

// Utilisation combinée (exemple) :
// const data = await llmBreaker.call(() => withRetry(() => callLLM(prompt)));
