require('dotenv').config();

module.exports = {
  telegram: {
    token: process.env.TELEGRAM_BOT_TOKEN,
    chatId: process.env.TELEGRAM_CHAT_ID,
    adminChatId: process.env.TELEGRAM_ADMIN_CHAT_ID
  },
  worker: {
    // Cloudflare Worker proxy URL (deploy first, then set this)
    // e.g. https://encuentrafix-api-proxy.your-subdomain.workers.dev
    proxyUrl: process.env.WORKER_PROXY_URL || '',
    enabled: !!process.env.WORKER_PROXY_URL
  },
  scrapers: {
    algora: {
      baseUrl: 'https://algora.io',
      bountiesUrl: 'https://algora.io/bounties',
      enabled: true
    },
    gitcoin: {
      baseUrl: 'https://gitcoin.co',
      bountiesUrl: 'https://gitcoin.co/explorer',
      enabled: true
    },
    bountiesNetwork: {
      baseUrl: 'https://bounties.network',
      bountiesUrl: 'https://bounties.network/bounties',
      enabled: true
    },
    github: {
      baseUrl: 'https://github.com',
      enabled: true
    }
  },
  polling: {
    intervalMinutes: 30,
    maxBountiesPerPlatform: 10
  },
  filters: {
    minReward: 20,
    maxReward: 500,
    languages: ['javascript', 'typescript', 'python', 'go', 'rust'],
    excludeKeywords: ['frontend', 'design', 'ui', 'ux', 'translation', 'documentation']
  }
};