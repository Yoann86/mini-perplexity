
// search-agent.js
import 'dotenv/config';

const searchTool = {
  type: 'function',
  function: {
    name: 'web_search',
    description: 'Recherche des informations récentes sur le web. Utiliser pour des faits actuels, des événements récents, des prix, des données en temps réel, ou quand on n\'est pas certain d\'une information.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'La requête de recherche, en anglais pour de meilleurs résultats'
        }
      },
      required: ['query']
    }
  }
};

// async function web_search({ query }) {
//   const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
//   const response = await fetch(url, {
//     headers: { 'User-Agent': 'Mozilla/5.0 (educational project)' }
//   });
//   const data = await response.json();
//   const results = (data.RelatedTopics || [])
//     .filter(t => t.Text)
//     .slice(0, 5)
//     .map(t => ({ text: t.Text, url: t.FirstURL }));
//   if (results.length > 0) return results;
//   if (data.AbstractText) return [{ text: data.AbstractText, url: data.AbstractURL }];
//   return { message: 'Aucun résultat trouvé.' };
// }

async function web_search({ query }) {
  // MOCK — à remplacer par une vraie API (Tavily, Brave...)
  console.log(`[web_search] query: ${query}`);
  return [
    { text: `Résultat 1 pour "${query}" — information fictive A`, url: 'https://example.com/1' },
    { text: `Résultat 2 pour "${query}" — information fictive B`, url: 'https://example.com/2' },
    { text: `Résultat 3 pour "${query}" — information fictive C`, url: 'https://example.com/3' },
  ];
}

export { searchTool, web_search };