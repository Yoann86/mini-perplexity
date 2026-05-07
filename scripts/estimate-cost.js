const PROMPT_TEST_TOKEN = "Bonjour, je suis un étudiant en informatique et je veux apprendre à coder des applications avec des LLMs.";

const PROVIDER_COST = [
    {
        name: 'Mistral small',
        model: 'mistral-small-latest',
        pricePerMillionInput: 0.20,
        pricePerMillionOutput: 0.60,
    },
    {
        name: 'Groq Llama 3',
        model: 'llama3-8b-8192',
        pricePerMillionInput: 0.05,
        pricePerMillionOutput: 0.08,
    },
    {
        name: 'HG Llama 3',
        model: 'meta-llama/Meta-Llama-3-8B-Instruct',
        pricePerMillionInput: 0.05,
        pricePerMillionOutput: 0.08,
    },
]

function estimateTokens(text) {
    return text.length / 4;
}

function estimateCost(text, providerName) {
    const provider = PROVIDER_COST.find(p => p.name === providerName);
    if (!provider) return null;
        const tokens = estimateTokens(text);
        const cost = (tokens * provider.pricePerMillionInput / 1e6).toFixed(8);
        const cost1000 = (tokens * provider.pricePerMillionInput / 1e6 * 1000).toFixed(5);
    return { cost, cost1000 };
}

export function calculateCost(promptTokens, completionTokens, providerName = 'Mistral small') {
    const provider = PROVIDER_COST.find(provider => provider.name === providerName);
    if (!provider) throw new Error(`Provider inconnu : ${providerName}`);
    return (promptTokens * provider.pricePerMillionInput / 1e6) + (completionTokens * provider.pricePerMillionOutput / 1e6);
}
