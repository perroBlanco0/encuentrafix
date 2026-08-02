const { BaseScraper } = require('./base');
const config = require('../config');

class GitcoinScraper extends BaseScraper {
  constructor() {
    super(config.scrapers.gitcoin);
    this.restUrls = [
      'https://gitcoin.co/api/v0.1/bounties/',
      'https://api.gitcoin.co/v0.1/bounties/'
    ];
    this.graphqlUrl = 'https://grants-stack-indexer-v2.gitcoin.co/graphql';
  }

  async fetch() {
    if (!this.platform.enabled) return [];
    
    // Try worker proxy first (REST)
    const workerData = await this.fetchWorker('/gitcoin');
    if (workerData) {
      const bounties = this.parseRestResponse(workerData);
      console.log(`[Gitcoin Worker REST] → ${bounties.length} matching bounties`);
      return bounties.slice(0, config.polling.maxBountiesPerPlatform);
    }
    
    // Try worker proxy GraphQL
    const workerGQL = await this.fetchWorker('/gitcoin', { graphql: 'true' });
    if (workerGQL) {
      const bounties = this.parseGraphQLResponse(workerGQL);
      console.log(`[Gitcoin Worker GraphQL] → ${bounties.length} matching bounties`);
      return bounties.slice(0, config.polling.maxBountiesPerPlatform);
    }
    
    // Fallback to direct REST API
    for (const apiUrl of this.restUrls) {
      try {
        const response = await this.client.get(apiUrl, {
          params: { is_open: true, order_by: '-web3_created', limit: 50 },
          timeout: 15000
        });
        return this.parseRestResponse(response.data);
      } catch (error) {
        console.warn(`[Gitcoin Direct REST] ${apiUrl} failed: ${error.message}`);
      }
    }

    // Fallback to direct GraphQL
    try {
      return await this.fetchGraphQL();
    } catch (error) {
      console.error('[Gitcoin Direct GraphQL] failed:', error.message);
    }

    return [];
  }

  parseRestResponse(data) {
    const bounties = [];
    for (const item of data) {
      if (!item.current_bounty || !item.is_open) continue;

      const title = item.title || `Bounty #${item.pk}`;
      const reward = item.value_in_usdt_now || item.value_in_usdt || 0;
      const url = item.url || `https://gitcoin.co/bounty/${item.pk}`;
      const description = item.keywords || '';
      const language = this.parseLanguage(`${title} ${description} ${item.github_org_name || ''} ${item.github_repo_name || ''}`);
      
      const bounty = this.normalizeBounty({
        id: `gitcoin_${item.pk}`,
        title,
        reward,
        url,
        language,
        description,
        tags: item.keywords?.split(',').map(k => k.trim()) || [],
        type: item.bounty_type,
        createdAt: item.web3_created
      });

      if (this.matchesFilters(bounty)) {
        bounties.push(bounty);
      }
    }
    console.log(`[Gitcoin Direct REST] Found ${bounties.length} matching bounties`);
    return bounties.slice(0, config.polling.maxBountiesPerPlatform);
  }

  parseGraphQLResponse(data) {
    const nodes = data?.bounties?.nodes || [];
    const bounties = [];

    for (const item of nodes) {
      if (!item.currentBounty || !item.isOpen) continue;

      const title = item.title || `Bounty #${item.pk}`;
      const reward = item.valueInUsdtNow || item.valueInUsdt || 0;
      const url = item.url || `https://gitcoin.co/bounty/${item.pk}`;
      const description = item.keywords || '';
      const language = this.parseLanguage(`${title} ${description} ${item.githubOrgName || ''} ${item.githubRepoName || ''}`);
      
      const bounty = this.normalizeBounty({
        id: `gitcoin_${item.pk}`,
        title,
        reward,
        url,
        language,
        description,
        tags: item.keywords?.split(',').map(k => k.trim()) || [],
        type: item.bountyType,
        createdAt: item.web3Created
      });

      if (this.matchesFilters(bounty)) {
        bounties.push(bounty);
      }
    }
    console.log(`[Gitcoin Direct GraphQL] Found ${bounties.length} matching bounties`);
    return bounties.slice(0, config.polling.maxBountiesPerPlatform);
  }

  async fetchGraphQL() {
    const query = `
      query {
        bounties(first: 50, filter: {isOpen: true}) {
          nodes {
            pk
            title
            valueInUsdtNow
            valueInUsdt
            url
            keywords
            bountyType
            githubOrgName
            githubRepoName
            isOpen
            currentBounty
            web3Created
          }
        }
      }
    `;

    const response = await this.client.post(this.graphqlUrl, { query }, { timeout: 20000 });
    return this.parseGraphQLResponse(response.data);
  }
}

module.exports = { GitcoinScraper };