import ApiError from '../../utils/apiError.js';

export const SUPPORTED_LANGUAGES = Object.freeze({
  javascript: Object.freeze({ judge0Id: 63, name: 'JavaScript (Node.js)' }),
  python: Object.freeze({ judge0Id: 71, name: 'Python 3' }),
  java: Object.freeze({ judge0Id: 62, name: 'Java' }),
  cpp: Object.freeze({ judge0Id: 54, name: 'C++' }),
});

const CACHE_DURATION_MS = 5 * 60 * 1000;

export class LanguageService {
  constructor(provider, { cacheDurationMs = CACHE_DURATION_MS } = {}) {
    this.provider = provider;
    this.cacheDurationMs = cacheDurationMs;
    this.languagesCache = null;
    this.cacheExpiresAt = 0;
  }

  getLanguage(language) {
    const languageInfo = SUPPORTED_LANGUAGES[language];
    if (!languageInfo) {
      throw ApiError.badRequest('The selected programming language is not supported.', 'UNSUPPORTED_LANGUAGE');
    }
    return languageInfo;
  }

  async listAvailableLanguages() {
    if (this.languagesCache && Date.now() < this.cacheExpiresAt) return this.languagesCache;

    const providerLanguages = await this.provider.getLanguages();
    if (!Array.isArray(providerLanguages)) {
      throw new ApiError(502, 'Code execution provider returned an invalid language list.', 'INVALID_PROVIDER_RESPONSE');
    }

    if (providerLanguages.some((language) => !language || !Number.isInteger(language.id))) {
      throw new ApiError(502, 'Code execution provider returned an invalid language list.', 'INVALID_PROVIDER_RESPONSE');
    }

    const ids = new Set(providerLanguages.map(({ id }) => id));
    const languages = Object.entries(SUPPORTED_LANGUAGES)
      .filter(([, language]) => ids.has(language.judge0Id))
      .map(([id, language]) => ({ id, name: language.name }));

    this.languagesCache = languages;
    this.cacheExpiresAt = Date.now() + this.cacheDurationMs;
    return languages;
  }
}

export default LanguageService;
