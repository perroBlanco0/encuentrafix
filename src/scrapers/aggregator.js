const { AlgoraScraper } = require('./algora');
const { GitcoinScraper } = require('./gitcoin');
const { BountiesNetworkScraper } = require('./bountiesNetwork');
const { GitHubBountyScraper } = require('./github');
const config = require('../config');

class BountyAggregator {
  constructor() {
    this.scrapers = [
      new AlgoraScraper(),
      new GitcoinScraper(),
      new BountiesNetworkScraper(),
      new GitHubBountyScraper()
    ];
    this.seenBounties = new Set();
    this.loadSeenBounties();
  }

  loadSeenBounties() {
    const fs = require('fs');
    const path = require('path');
    const dataFile = path.join(__dirname, '../../data/seen-bounties.json');
    
    try {
      if (fs.existsSync(dataFile)) {
        const data = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
        this.seenBounties = new Set(data);
      }
    } catch (e) {
      console.error('Error loading seen bounties:', e.message);
    }
  }

  saveSeenBounties() {
    const fs = require('fs');
    const path = require('path');
    const dataFile = path.join(__dirname, '../../data/seen-bounties.json');
    
    try {
      fs.writeFileSync(dataFile, JSON.stringify([...this.seenBounties], null, 2));
    } catch (e) {
      console.error('Error saving seen bounties:', e.message);
    }
  }

  async fetchAll() {
    const allBounties = [];
    
    for (const scraper of this.scrapers) {
      try {
        const bounties = await scraper.fetch();
        allBounties.push(...bounties);
      } catch (error) {
        console.error(`Error in ${scraper.platform.baseUrl}:`, error.message);
      }
    }

    // Deduplicate by URL
    const unique = new Map();
    for (const bounty of allBounties) {
      if (!unique.has(bounty.url)) {
        unique.set(bounty.url, bounty);
      }
    }

    const result = Array.from(unique.values());
    
    // Sort by reward descending
    result.sort((a, b) => b.reward - a.reward);
    
    return result;
  }

  async fetchNew() {
    const all = await this.fetchAll();
    const newBounties = [];
    
    for (const bounty of all) {
      if (!this.seenBounties.has(bounty.id)) {
        this.seenBounties.add(bounty.id);
        newBounties.push(bounty);
      }
    }
    
    if (newBounties.length > 0) {
      this.saveSeenBounties();
    }
    
    return newBounties;
  }
}

module.exports = { BountyAggregator };