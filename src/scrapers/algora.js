const { BaseScraper } = require('./base');
const config = require('../config');

class AlgoraScraper extends BaseScraper {
  constructor() {
    super(config.scrapers.algora);
    this.apiUrls = [
      'https://algora.io/api/bounties',
      'https://api.algora.io/bounties'
    ];
  }

  async fetch() {
    if (!this.platform.enabled) return [];
    
    // Try worker proxy first
    const workerData = await this.fetchWorker('/algora');
    if (workerData) {
      const bounties = this.parseAlgoraResponse(workerData);
      console.log(`[Algora Worker] → ${bounties.length} matching bounties`);
      return bounties.slice(0, config.polling.maxBountiesPerPlatform);
    }
    
    // Fallback to direct API
    for (const apiUrl of this.apiUrls) {
      try {
        const response = await this.client.get(apiUrl, { timeout: 15000 });
        const bounties = this.parseAlgoraResponse(response.data);
        console.log(`[Algora Direct] ${apiUrl} → ${bounties.length} matching bounties`);
        return bounties.slice(0, config.polling.maxBountiesPerPlatform);
      } catch (error) {
        console.warn(`[Algora Direct] ${apiUrl} failed: ${error.message}`);
      }
    }
    
    console.error('[Algora] All endpoints failed');
    return [];
  }

  parseAlgoraResponse(data) {
    const bounties = [];
    for (const item of data) {
      const title = item.title || `Bounty #${item.id}`;
      const reward = item.amount ? item.amount / 100 : 0;
      const url = `https://algora.io/bounty/${item.id}`;
      const description = item.description || '';
      const language = this.parseLanguage(`${title} ${description} ${item.repository?.language || ''}`);
      
      const bounty = this.normalizeBounty({
        id: `algora_${item.id}`,
        title,
        reward,
        url,
        language,
        description,
        tags: item.labels?.map(l => l.name) || [],
        createdAt: item.created_at
      });

      if (this.matchesFilters(bounty)) {
        bounties.push(bounty);
      }
    }
    return bounties;
  }
}

module.exports = { AlgoraScraper };