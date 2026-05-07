import 'dotenv/config';
import readline from 'readline';
import { ragQuery } from './scripts/rag-pipeline.js';
import chalk from 'chalk';
import ora from 'ora';

const QUESTION_EXEMPLE = 'Comment définir un outil dans Pydantic AI ?';

const readLine = readline.createInterface({ input: process.stdin, output: process.stdout });

//Handler pour quitter
process.on('SIGINT', () => { readLine.close(); process.exit(0); });

function ask(prompt) {
  return new Promise(resolve => readLine.question(prompt, resolve))
}

async function main() {
  console.log(chalk.bold.cyan('Mini-Perplexity') + chalk.gray(' — posez vos questions sur le corpus (Ctrl+C pour quitter)'));

  while (true) {
    const question = await ask(chalk.cyan('> '));

    if (question.trim() !== '') {
      const spinner = ora('Recherche en cours...').start();
      const { formattedAnswer, metrics } = await ragQuery(question);
      spinner.stop();
      const colored = formattedAnswer
        .replace('**Sources :**', chalk.bold.yellow('Sources :'))
        .replace(/> Note :.*/, m => chalk.yellow(m))
        .replace('---', chalk.gray('---'))
        .replace(/\*Réponse générée.*\*/, m => chalk.gray(m));
      console.log('\n' + colored);
      console.log(chalk.gray(`\nScore moyen : ${metrics.avgScore.toFixed(2)} | Coût : $${metrics.costUSD.toFixed(4)}`));
    }
  }
}

main().catch(console.error);
