import 'dotenv/config';
import { ragQuery } from './rag-pipeline.js';
import { writeFileSync, mkdirSync } from 'fs';

const QUESTIONS = [
  "Comment définir un outil dans Pydantic AI ?",
  "Quelle est la différence entre Agent et RunContext ?",
  "Comment streamer une réponse avec Pydantic AI ?",
  "Comment gérer les erreurs dans un agent Pydantic AI ?",
  "Comment définir des dépendances dans un agent ?",
  "Comment fonctionne le système de retry dans Pydantic AI ?",
  "Comment tester un agent Pydantic AI ?",
  "Comment utiliser un modèle OpenAI avec Pydantic AI ?",
  "Comment structurer la sortie d'un agent avec un schéma Pydantic ?",
  "Quelle est la capitale du Pérou ?",
];

async function runEval() {
  const results = [];

  for (let i = 0; i < QUESTIONS.length; i++) {
    const question = QUESTIONS[i];
    console.log(`\n[${i + 1}/${QUESTIONS.length}] ${question}`);

    const { answer, chunks, metrics } = await ragQuery(question, { topK: 5, verbose: false })

    let sumTop3 = 0;
    let avgTop3 = 0;

    if (chunks.length>0){
      const chunksTop3 = chunks.slice(0,3);
      for (const chunk of chunksTop3){
        sumTop3 += chunk.score;
      }
      avgTop3 = sumTop3/chunksTop3.length;
    }

    results.push({
      question,
      topScore: metrics.topScore, 
      avgTop3, 
      promptTokens: metrics.promptTokens,
      completionTokens : metrics.completionTokens,
      costUSD: metrics.costUSD, 
      totalMs: metrics.generationMs+metrics.retrievalMs, 
      answer
    })
  }

  let avgPertinence = 0;
  let avgFidelite = 0;
  let sumTotalMs = 0;
  let totalCost = 0;
  let avgLatency = 0;

  if (results.length>0){
    for(const res of results){
      totalCost += res.costUSD;
      sumTotalMs += res.totalMs;
    }

    avgLatency = sumTotalMs/results.length;
  }

  let markdown = "| # | Question | Top-1 | Avg top-3 | Tokens (in/out) | Coût ($) | Pertinence (1-5) | Fidélité (1-5) | Notes |\n";
  markdown += "|---|---|---|---|---|---|---|---|---|\n";
  let i = 0;

  for(const res of results){
    i++;
    markdown += `|${i}|${res.question}|${res.topScore.toFixed(2)}|${res.avgTop3.toFixed(2)}|${res.promptTokens}/${res.completionTokens}|${res.costUSD.toFixed(4)}||||\n`;
  }

  markdown += `\n---\n`;
  markdown += `**Avg pertinence :** ${avgPertinence}  \n`;
  markdown += `**Avg fidélité :** ${avgFidelite}  \n`;
  markdown += `**Coût total :** ${totalCost.toFixed(4)}$  \n`;
  markdown += `**Latence moyenne :** ${avgLatency.toFixed(0)}ms  \n`;

  mkdirSync('./evals', { recursive: true });
  writeFileSync('./evals/eval-table.md', markdown);
  console.log('eval-table.md généré')
}

runEval().catch(console.error);
