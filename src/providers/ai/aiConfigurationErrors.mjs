// Setup problems shown to the user. The keys live under settings.aiProviders,
// and `text` is a provider's own lookup: (key, fallback) => string.
const FALLBACKS = {
    apiKeyRequired: 'API key is required. Please configure your API key in settings.',
    modelRequired: 'Model is not selected. Please select a model in settings.',
    accountRequired: 'Connect your Pollinations account in settings first.',
    endpointRequired: 'No endpoint has this capability enabled. Enable it for at least one endpoint in settings.',
};

export const getAiConfigurationMessage = (key, text) => text?.(key, FALLBACKS[key]) || FALLBACKS[key];

export const createAiConfigurationError = (provider, key, text) =>
    new Error(`[${provider}] ${getAiConfigurationMessage(key, text)}`);
