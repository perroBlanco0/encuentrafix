const { BaseScraper } = require('./base');
const config = require('../config');

class GitHubBountyScraper extends BaseScraper {
  constructor() {
    super({ baseUrl: 'https://api.github.com' });
    this.apiUrl = 'https://api.github.com/search/issues';
  }

  async fetch() {
    if (!this.platform.enabled) return [];
    
    // Try worker proxy first
    const queries = [
      'bounty $ state:open type:issue',
      'reward $ state:open type:issue',
      '"paid issue" state:open type:issue',
      'bounty language:javascript state:open type:issue',
      'bounty language:typescript state:open type:issue',
      'bounty language:python state:open type:issue',
      'bounty language:go state:open type:issue',
      'bounty language:rust state:open type:issue'
    ];

    const allBounties = [];
    
    for (const q of queries) {
      try {
        // Try worker proxy
        const workerData = await this.fetchWorker('/github', { q, per_page: 30 });
        let items = workerData?.items || [];
        
        // Fallback to direct API
        if (!items.length) {
          const response = await this.client.get(this.apiUrl, {
            params: { q, sort: 'created', order: 'desc', per_page: 20 },
            timeout: 15000
          });
          items = response.data.items || [];
        }
        
        for (const item of items) {
          const bounty = this.parseGitHubIssue(item);
          if (bounty && this.matchesFilters(bounty)) {
            allBounties.push(bounty);
          }
        }
      } catch (e) {
        console.warn(`[GitHub Search] Query failed: ${q} - ${e.message}`);
      }
    }

    // Deduplicate by URL
    const unique = new Map();
    for (const b of allBounties) {
      if (!unique.has(b.url)) unique.set(b.url, b);
    }

    const result = Array.from(unique.values())
      .sort((a, b) => b.reward - a.reward)
      .slice(0, config.polling.maxBountiesPerPlatform);

    console.log(`[GitHub Search] Found ${result.length} matching bounties`);
    return result;
  }

  parseGitHubIssue(item) {
    const reward = this.extractReward(item.title + ' ' + (item.body || ''));
    if (reward < config.filters.minReward) return null;

    const language = this.parseLanguage(item.title + ' ' + (item.body || '') + ' ' + (item.repository?.language || ''));
    
    return this.normalizeBounty({
      id: `github_${item.id}`,
      title: item.title,
      reward,
      url: item.html_url,
      language,
      description: (item.body || '').substring(0, 500),
      tags: item.labels?.map(l => l.name) || [],
      type: 'Bug fix',
      createdAt: item.created_at
    });
  }

  extractReward(text) {
    if (!text) return 0;
    const patterns = [
      /\$(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)\b/,
      /\b(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)\s*(?:USD|dollars?)\b/i,
      /reward[:\s]*\$?(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/i,
      /bounty[:\s]*\$?(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/i,
      /\$(\d+)(?:k|K)\b/i,
    ];
    
    let maxReward = 0;
    for (const pattern of patterns) {
      const matches = text.matchAll(pattern);
      for (const match of matches) {
        let val = parseFloat(match[1].replace(/,/g, ''));
        if (match[0].toLowerCase().includes('k')) val *= 1000;
        maxReward = Math.max(maxReward, val);
      }
    }
    return maxReward;
  }
}

module.exports = { GitHubBountyScraper };