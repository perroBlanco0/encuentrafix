const axios = require('axios');
const config = require('./src/config');

async function test() {
  const queries = [
    'bounty $ state:open type:issue',
    'reward $ state:open type:issue'
  ];

  for (const q of queries) {
    try {
      const r = await axios.get('https://api.github.com/search/issues', { 
        params: { q, sort: 'created', order: 'desc', per_page: 10 },
        timeout: 15000
      });
      
      console.log('Query:', q, '- Total:', r.data.total_count);
      
      for (const item of r.data.items) {
        const text = item.title + ' ' + (item.body || '');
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
        
        if (maxReward >= config.filters.minReward) {
          console.log('  $' + maxReward, '-', item.title.substring(0,60), item.html_url);
        }
      }
    } catch (e) {
      console.log('Query failed:', q, e.message);
    }
  }
}
test();