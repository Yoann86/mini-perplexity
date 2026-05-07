import 'dotenv/config';

// Retourne [{ text, source, score, chunkIndex }], filtré score >= 0.5
export async function retrieveContext(query, topK = 5) {

  if (!query.trim()) {return []};

  const url = `https://api.mistral.ai/v1/embeddings`;
  const llmResponse = await fetch(url, {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.MISTRAL_API_KEY}`
    },
    body: JSON.stringify({
        model: "mistral-embed",
        input: query,
    })
  });
  const data = await llmResponse.json();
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

