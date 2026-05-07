import 'dotenv/config';
import { callEmbedding, withRetry, embeddingBreaker } from './resilience.js';

// Retourne [{ text, source, score, chunkIndex }], filtré score >= 0.5
export async function retrieveContext(query, topK = 5) {

  if (!query.trim()) {return []};

  const data = await embeddingBreaker.call(() => withRetry(() => callEmbedding(query)));
  const queryVector = data.data[0].embedding;

  const pineconeResponse = await fetch(`${process.env.PINECONE_INDEX_HOST}/query`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Api-Key': process.env.PINECONE_API_KEY
      },
      body: JSON.stringify({ vector: queryVector, topK, includeMetadata: true })
  });
  
  const dataPinecone = await pineconeResponse.json();
  const matches = dataPinecone.matches;
  
  const results = matches.filter(match => match.score >= 0.5)
    .map(match => ({
      text: match.metadata.text,
      source: match.metadata.source,
      score: match.score,
      chunkIndex: match.metadata.chunkIndex
    }));

  return results;
}

