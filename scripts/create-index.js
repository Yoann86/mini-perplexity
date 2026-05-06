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
const EMBED_CONCURRENCY = 5; // appels d'embedding en parallèle max

// --- Fonctions utilitaires ---

function chunkWithOverlap(text, size, overlap) {
  const words = text.split(' ');
  const chunks = [];
  let i = 0;
  while (i < words.length) {
    chunks.push(words.slice(i, i + size).join(' '));
    i += size - overlap;
  }
  return chunks.filter(c => c.trim().length > 0);
}

async function embedText(text) {
  // TODO : appeler l'API d'embedding Mistral
  // Endpoint : https://api.mistral.ai/v1/embeddings
  // Modèle : "mistral-embed"
  // Retourner le vecteur (tableau de nombres)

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
  // TODO : appeler l'API d'embedding avec plusieurs textes à la fois
  // L'API Mistral accepte un tableau dans "input"
  // Retourner un tableau de vecteurs dans le même ordre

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
  return data.data.map(d => d.embedding);
}

// --- Traitement d'un fichier ---

async function processFile(filePath, indexName) {
  const index = pinecone.index(indexName);
  const filename = filePath.split(/[/\\]/).pop();
  const buffer = readFileSync(filePath);
  const text = filename.endsWith('.pdf')
    ? (await pdfParse(buffer)).text
    : buffer.toString('utf-8');

  console.log(`\n→ Traitement de ${filename}...`);

  // Découpage
  const rawChunks = chunkWithOverlap(text, CHUNK_SIZE, OVERLAP);
  console.log(`  ${rawChunks.length} chunks créés`);

  // Embedding par lots concurrents
  const vectors = [];
  for (let i = 0; i < rawChunks.length; i += EMBED_CONCURRENCY) {
    const batch = rawChunks.slice(i, i + EMBED_CONCURRENCY);

    // TODO : embedder chaque chunk du batch en parallèle avec Promise.all
    // Construire un tableau de vecteurs Pinecone :
    // { id: `${filename}-chunk-${index}`, values: vecteur, metadata: { text, source, chunkIndex } }
    
    const embeddings = await Promise.all(batch.map(text => embedText(text)));
    const batchVectors = batch.map((text,j) => ({
      id: `${filename}-chunk-${i + j}`,
      values: embeddings[j],
      metadata: { text, source: filename, chunkIndex: i+j }
    }));
    vectors.push(...batchVectors);
  }

  // Upsert dans Pinecone par lots
  for (let i = 0; i < vectors.length; i += BATCH_SIZE) {
    const batch = vectors.slice(i, i + BATCH_SIZE);
    // TODO : insérer le batch dans l'index Pinecone
    // Afficher la progression : "  Upsert 50/247 vecteurs..."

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

  console.log(`  ✓ ${vectors.length} vecteurs indexés`);
  return vectors.length;
}

// --- Point d'entrée ---

async function main() {
  const INDEX_NAME = process.env.PINECONE_INDEX_NAME;
  const CORPUS_DIR = './corpus';

  const files = readdirSync(CORPUS_DIR)
    .filter(f => f.endsWith('.txt') || f.endsWith('.md') || f.endsWith('.pdf'))
    .map(f => join(CORPUS_DIR, f));

  console.log(`Indexation de ${files.length} fichiers dans l'index "${INDEX_NAME}"`);

  let total = 0;
  for (const file of files) {
    // TODO : appeler processFile et accumuler le total
    // Gérer l'erreur si un fichier plante (continuer les autres)

    try {
      const count = await processFile(file,INDEX_NAME);
      total += count;
    } catch(err){
      console.error(`  X Erreur sur ${file} :`, err.message);
    }
    
  }

  console.log(`\nIndexation terminée. ${total} vecteurs au total.`);
}

main().catch(console.error);