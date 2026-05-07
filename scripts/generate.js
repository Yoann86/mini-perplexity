import 'dotenv/config';

// Retourne la réponse en texte (string)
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

  const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.MISTRAL_API_KEY}`
    },
    body: JSON.stringify({
      model: 'mistral-small-latest',
      temperature: 0.1,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: query }
      ]
    })
  });
  
  const data = await response.json();
  
  return {answer: data.choices[0].message.content, usage: data.usage};

}
