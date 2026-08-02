const cron = require('node-cron');
const { BountyBot } = require('./telegram/bot');
const { BountyAggregator } = require('./scrapers/aggregator');
const config = require('./config');

class EncuentraFix {
  constructor() {
    this.bot = new BountyBot();
    this.aggregator = new BountyAggregator();
    this.setupPolling();
  }

  setupPolling() {
    const interval = config.polling.intervalMinutes;
    console.log(`⏱️ Iniciando escaneo cada ${interval} minutos...`);
    
    cron.schedule(`*/${interval} * * * *`, async () => {
      console.log(`🔍 [${new Date().toLocaleTimeString()}] Escaneando bounties...`);
      await this.scanAndNotify();
    });
    
    // Initial scan
    this.scanAndNotify();
  }

  async scanAndNotify() {
    try {
      const newBounties = await this.aggregator.fetchNew();
      
      if (newBounties.length > 0) {
        console.log(`🆕 ${newBounties.length} nuevas bounties encontradas`);
        await this.bot.notifyNewBounties(newBounties);
      } else {
        console.log('📭 Sin bounties nuevas');
      }
    } catch (error) {
      console.error('❌ Error en escaneo:', error.message);
    }
  }
}

console.log(`
╔══════════════════════════════════════╗
║     🤖 EncuentraFix v1.0.0         ║
║     Bounty Hunter Bot              ║
╚══════════════════════════════════════╝
`);

if (!config.telegram.token || !config.telegram.chatId) {
  console.error('❌ Configura TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID en .env');
  process.exit(1);
}

new EncuentraFix();

console.log('✅ Bot iniciado. Presiona Ctrl+C para salir.');