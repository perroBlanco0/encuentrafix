const axios = require('axios');
const cheerio = require('cheerio');
const { URL } = require('url');
const config = require('../config');

class BaseScraper {
  constructor(platformConfig) {
    this.platform = platformConfig;
    this.client = axios.create({
      timeout: 30000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
  }

  async fetchWorker(endpoint, params = {}) {
    if (!config.worker.enabled || !config.worker.proxyUrl) {
      return null;
    }
    try {
      const url = new URL(`${config.worker.proxyUrl}${endpoint}`);
      Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
      const response = await this.client.get(url.toString());
      return response.data;
    } catch (e) {
      console.warn(`[Worker Proxy] ${endpoint} failed: ${e.message}`);
      return null;
    }
  }

  async fetch() {
    throw new Error('fetch() must be implemented by subclass');
  }

  parseReward(text) {
    if (!text) return 0;
    const match = text.match(/\$?(\d+(?:,\d{3})*(?:\.\d+)?)/);
    if (!match) return 0;
    return parseFloat(match[1].replace(/,/g, ''));
  }

  parseLanguage(text) {
    if (!text) return null;
    const langs = ['javascript', 'typescript', 'python', 'go', 'rust', 'java', 'c++', 'c#', 'php', 'ruby', 'swift', 'kotlin'];
    const lower = text.toLowerCase();
    for (const lang of langs) {
      if (lower.includes(lang)) return lang;
    }
    return null;
  }

  matchesFilters(bounty) {
    if (bounty.reward < config.filters.minReward || bounty.reward > config.filters.maxReward) {
      return false;
    }
    
    if (config.filters.languages.length > 0 && bounty.language) {
      if (!config.filters.languages.includes(bounty.language.toLowerCase())) {
        return false;
      }
    }
    
    const searchText = `${bounty.title} ${bounty.description}`.toLowerCase();
    for (const keyword of config.filters.excludeKeywords) {
      if (searchText.includes(keyword.toLowerCase())) {
        return false;
      }
    }
    
    return true;
  }

  normalizeBounty(raw) {
    return {
      id: `${this.platform.baseUrl}_${raw.id || raw.url}`,
      title: raw.title,
      reward: raw.reward,
      platform: this.platform.baseUrl,
      url: raw.url,
      language: raw.language,
      type: raw.type || 'Bug fix',
      description: raw.description || '',
      tags: raw.tags || [],
      createdAt: raw.createdAt || new Date().toISOString()
    };
  }
}

module.exports = { BaseScraper };