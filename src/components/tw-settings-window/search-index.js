import generatedIndex from './generated-search-index.js';

const cache = new Map();

/**
 * Build (and cache per locale) the searchable text for every settings category.
 * @param {object} intl react-intl instance of the settings window
 * @returns {object} category id -> lowercased searchable text
 */
const getSearchIndex = intl => {
    const locale = intl.locale;
    if (cache.has(locale)) {
        return cache.get(locale);
    }
    const index = {};
    for (const category of Object.keys(generatedIndex)) {
        const texts = [];
        for (const message of generatedIndex[category]) {
            // English source text, available in every locale.
            texts.push(message.defaultMessage);
            // Translation for the language currently in use.
            try {
                texts.push(intl.formatMessage(message));
            } catch (e) {
                // A message with missing values is still searchable in English.
            }
        }
        index[category] = texts.join(' ').toLowerCase();
    }
    cache.set(locale, index);
    return index;
};

export default getSearchIndex;
