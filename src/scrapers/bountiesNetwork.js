const { BaseScraper } = require('./base');
const config = require('../config');

class BountiesNetworkScraper extends BaseScraper {
  constructor() {
    super(config.scrapers.bountiesNetwork);
    this.apiUrls = [
      'https://api.bounties.network/bounty/',
      'https://rinkeby.api.bounties.network/bounty/'
    ];
  }

  async fetch() {
    if (!this.platform.enabled) return [];
    
    // Try worker proxy first
    const workerData = await this.fetchWorker('/bounties-network');
    if (workerData) {
      const bounties = this.parseResponse(workerData);
      console.log(`[BountiesNetwork Worker] → ${bounties.length} matching bounties`);
      return bounties.slice(0, config.polling.maxBountiesPerPlatform);
    }
    
    // Fallback to direct API
    for (const apiUrl of this.apiUrls) {
      try {
        const response = await this.client.get(apiUrl, {
          params: { 'bountyStage__in': 1, ordering: '-bounty_created', limit: 50 },
          timeout: 15000
        });
        
        const bounties = this.parseResponse(response.data);
        console.log(`[BountiesNetwork Direct] ${apiUrl} → ${bounties.length} matching bounties`);
        return bounties.slice(0, config.polling.maxBountiesPerPlatform);
      } catch (error) {
        console.warn(`[BountiesNetwork Direct] ${apiUrl} failed: ${error.message}`);
      }
    }
    
    console.error('[BountiesNetwork] All endpoints failed');
    return [];
  }

  parseResponse(data) {
    const bounties = [];
    for (const item of data.results || []) {
      const fulfillmentAmount = parseFloat(item.fulfillmentAmount || 0) / 1e18;
      const ethPriceUsd = item.current_market_token_data?.price_usd || 2000;
      const reward = Math.round(fulfillmentAmount * ethPriceUsd * 100) / 100;

      const title = item.title || `Bounty #${item.bounty_id}`;
      const url = `https://bounties.network/bounty/${item.bounty_id}`;
      const description = item.description || '';
      const language = this.parseLanguage(`${title} ${description} ${item.categories?.map(c => c.name).join(' ') || ''}`);
      
      const bounty = this.normalizeBounty({
        id: `bountiesnetwork_${item.bounty_id}`,
        title,
        reward,
        url,
        language,
        description: description.substring(0, 500),
        tags: item.categories?.map(c => c.name) || [],
        createdAt: item.bounty_created
      });

      if (this.matchesFilters(bounty)) {
        bounties.push(bounty);
      }
    }
    return bounties;
  }
}

module.exports = { BountiesNetworkScraper };