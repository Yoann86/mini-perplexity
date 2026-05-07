import 'dotenv/config';
import { callChat, withRetry, llmBreaker } from './resilience.js';

// Retourne { answer, usage }
export async function generateCompletion(query, context) {

  const contextString = context
    .map((chunk, i) => `[Source ${i + 1} - ${chunk.source}]\n${chunk.text}`)
    .join('\n\n---\n\n');

  const systemPrompt = `Tu es un assistant qui répond uniquement en te basant sur le contexte fourni.
  N'utilise pas tes connaissances générales.
  Cite toujours la source entre crochets [Source N].
  Si la réponse n'est pas dans le contexte, dis exactement : "Je ne trouve pas cette information dans les documents fournis".

  Contexte :
  ${contextString}`;

  const messages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: query }
  ];

  const data = await llmBreaker.call(() => withRetry(() => callChat(messages, { temperature: 0.1,max_tokens: 5000 })));

  return { answer: data.choices[0].message.content, usage: data.usage };

}
