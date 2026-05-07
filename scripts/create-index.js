// create-index.js
import { Pinecone } from '@pinecone-database/pinecone';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');
import 'dotenv/config';

const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });

// Paramètres du chunking - ajustables
const CHUNK_SIZE = 400;   // tokens approximatifs
const OVERLAP = 50;
const BATCH_SIZE = 50;    // vecteurs par upsert Pinecone
const EMBED_CONCURRENCY = 2; // appels d'embedding en parallèle max

// --- Fonctions utilitaires ---

function chunkWithOverlap(text, size, overlap) {
  if (!text || text.trim().length === 0) return [];
  if (overlap >= size) throw new Error('overlap doit être inférieur à chunkSize');

  const words = text.split(' ');
  const chunks = [];
  let i = 0;
  while (i < words.length) {
    chunks.push(words.slice(i, i + size).join(' '));
    i += size - overlap;
  }
  return chunks.filter(c => c.trim().length > 0);
}

// Lit tous les .txt/.md/.pdf de dir, retourne [{ filename, text }]
async function loadCorpus(dir) {
  // TODO : lire les fichiers du dossier avec readdirSync
  // TODO : filtrer .txt, .md, .pdf
  // TODO : pour chaque fichier, extraire le texte :
  //        - .pdf → pdfParse(readFileSync(path)).text
  //        - autres → readFileSync(path, 'utf-8')
  // TODO : retourner [{ filename, text }]

  const files = readdirSync(dir)
    .filter( file => file.endsWith('.txt') || file.endsWith('.pdf') || file.endsWith('.md'))
    .map(async file => {
      const buffer = readFileSync(join(dir, file));
      const text = file.endsWith('.pdf') ? (await pdfParse(buffer)).text  : buffer.toString('utf-8');
      return { filename: file, text };
    })
  
  return await Promise.all(files);
}

async function embedText(text) {
  const url = `https://api.mistral.ai/v1/embeddings`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.MISTRAL_API_KEY}`
    },
    body: JSON.stringify({
        model: "mistral-embed",
        input: text,
    })
  });
  const data = await response.json();
  return data.data[0].embedding;
}


async function embedBatch(texts) {
  const url = `https://api.mistral.ai/v1/embeddings`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.MISTRAL_API_KEY}`
    },
    body: JSON.stringify({
        model: "mistral-embed",
        input: texts,
    })
  });
  const data = await response.json();
  if (!data.data) {
    if (data.raw_status_code === 429) {
      await new Promise(r => setTimeout(r, 2000));
      return embedBatch(texts);
    }
    throw new Error(`Erreur API Mistral: ${data.message}`);
  }
  return data.data.map(d => d.embedding);
}


async function embedAndIndex(chunks) {
  // TODO : boucle par groupes de EMBED_CONCURRENCY
  // TODO : Promise.all(group.map(c => embedText(c.text)))
  // TODO : construire vecteurs { id: `${filename}-chunk-${chunkIndex}`, values, metadata: { text, source, chunkIndex } }
  // TODO : upsert par lots de BATCH_SIZE → POST PINECONE_INDEX_HOST/vectors/upsert
  // TODO : afficher progression "  Upsert X/Y..."

  const vectors = [];
  console.log("Indexation en cours...")

  for (let i = 0; i < chunks.length; i += EMBED_CONCURRENCY) {
    const group = chunks.slice(i, i + EMBED_CONCURRENCY);
    const texts = group.map(c => c.text);
    const embeddings = await embedBatch(texts); // retourne [vecteur1, vecteur2, ...]
    console.log(`  Embed ${Math.min(i + EMBED_CONCURRENCY, chunks.length)}/${chunks.length} chunks...`);

    const batchVectors = group.map((chunk,j) => ({
      id: `${chunk.filename}-chunk-${i + j}`,
      values: embeddings[j],
      metadata: { text: chunk.text, source: chunk.filename, chunkIndex: i + j }
    }));
      vectors.push(...batchVectors);
      await new Promise(r => setTimeout(r, 1000));
    }

  for (let i = 0; i < vectors.length; i += BATCH_SIZE) {
    const batch = vectors.slice(i, i + BATCH_SIZE);
    await fetch(`${process.env.PINECONE_INDEX_HOST}/vectors/upsert`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Api-Key': process.env.PINECONE_API_KEY
      },
      body: JSON.stringify({ vectors: batch })
    });
    console.log(`  Upsert ${Math.min(i + BATCH_SIZE, vectors.length)}/${vectors.length} vecteurs...`);
  }

  console.log(`Indexation terminée : ${vectors.length} vecteurs indexés`);
  return vectors.length;
}

// --- Point d'entrée ---

async function main() {
  const INDEX_NAME = process.env.PINECONE_INDEX_NAME;
  const CORPUS_DIR = './corpus';

  const corpus = process.env.TEST_FILE
    ? [{ filename: 'test.txt', text: Array(500).fill('Le RAG est une technique qui combine recherche vectorielle et génération de texte par un LLM pour produire des réponses précises basées sur des documents.').join(' ') }]
    : await loadCorpus(CORPUS_DIR)

  const chunks = corpus
    .flatMap( file => {
      let chunks = [];
      const rawChunks = chunkWithOverlap(file.text,CHUNK_SIZE,OVERLAP);
      for(let i=0;i<rawChunks.length;i++){
        chunks.push({
          filename: file.filename,
          text: rawChunks[i],
          chunkIndex: i
        })
      }
      return chunks;
    })
  
  console.log(`Chargements du corpus ... \n${corpus.length} fichiers trouvés, ${chunks.length} chunks créés`);
  await embedAndIndex(chunks);

}

main().catch(console.error);

export const CONFIG = { chunkSize: CHUNK_SIZE, overlap: OVERLAP, batchSize: BATCH_SIZE, embedConcurrency: EMBED_CONCURRENCY };
