const { TelegramScraperSource } = require('./TelegramScraperSource');
const { PublicBreachSource } = require('./PublicBreachSource');

/**
 * Returns an array containing active, genuine OSINT source adapters.
 * @param {Object} [options] - Optional runtime overrides
 * @returns {import('./BreachSource').BreachSource[]}
 */
function getEnabledSources(options = {}) {
  if (options.exclusiveTelegram || options.onlyTelegram) {
    return [new TelegramScraperSource(options.pythonServiceUrl)];
  }
  return [
    new TelegramScraperSource(options.pythonServiceUrl),
    new PublicBreachSource()
  ];
}

module.exports = {
  getEnabledSources,
  TelegramScraperSource,
  PublicBreachSource
};
