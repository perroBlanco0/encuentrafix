const TelegramBot = require('node-telegram-bot-api');
const config = require('../config');

class BountyBot {
  constructor() {
    this.bot = new TelegramBot(config.telegram.token, { polling: true });
    this.setupCommands();
    this.setupCallbacks();
  }

  setupCommands() {
    this.bot.onText(/\/start/, (msg) => this.handleStart(msg));
    this.bot.onText(/\/help/, (msg) => this.handleHelp(msg));
    this.bot.onText(/\/bounties/, (msg) => this.handleBounties(msg));
    this.bot.onText(/\/config/, (msg) => this.handleConfig(msg));
    this.bot.onText(/\/status/, (msg) => this.handleStatus(msg));
  }

  setupCallbacks() {
    this.bot.on('callback_query', (query) => this.handleCallback(query));
  }

  async handleStart(msg) {
    const chatId = msg.chat.id;
    const welcome = `
🤖 <b>EncuentraFix - Bounty Hunter Bot</b>

Te ayudo a encontrar bounties de desarrollo en:
• Algora.io
• Gitcoin
• Bounties Network

<b>Comandos:</b>
/bounties - Ver bounties disponibles
/config - Configurar filtros
/status - Estado del bot
/help - Ayuda

<i>El bot escanea cada ${config.polling.intervalMinutes} min y te notifica nuevas oportunidades.</i>
    `.trim();
    
    await this.bot.sendMessage(chatId, welcome, { parse_mode: 'HTML' });
  }

  async handleHelp(msg) {
    const chatId = msg.chat.id;
    const help = `
<b>Comandos disponibles:</b>

/start - Iniciar bot
/bounties - Listar bounties actuales
/config - Ajustar filtros (lenguaje, recompensa, etc.)
/status - Ver estado de scrapers
/help - Esta ayuda

<b>Filtros actuales:</b>
• Recompensa: $${config.filters.minReward} - $${config.filters.maxReward}
• Lenguajes: ${config.filters.languages.join(', ')}
• Excluye: ${config.filters.excludeKeywords.join(', ')}
    `.trim();
    
    await this.bot.sendMessage(chatId, help, { parse_mode: 'HTML' });
  }

  async handleBounties(msg) {
    const chatId = msg.chat.id;
    await this.bot.sendMessage(chatId, '🔍 Buscando bounties...', { parse_mode: 'HTML' });
    
    const { BountyAggregator } = require('../scrapers/aggregator');
    const aggregator = new BountyAggregator();
    const bounties = await aggregator.fetchAll();
    
    if (bounties.length === 0) {
      await this.bot.sendMessage(chatId, '📭 No hay bounties que coincidan con tus filtros.');
      return;
    }

    for (const bounty of bounties.slice(0, 10)) {
      await this.sendBountyCard(chatId, bounty);
    }
  }

  async sendBountyCard(chatId, bounty) {
    const text = `
💰 <b>${bounty.title}</b>
💵 <b>Recompensa:</b> $${bounty.reward}
🏷️ <b>Plataforma:</b> ${bounty.platform}
💻 <b>Lenguaje:</b> ${bounty.language || 'N/A'}
📝 <b>Tipo:</b> ${bounty.type || 'Bug fix'}

${bounty.description.substring(0, 200)}...

<a href="${bounty.url}">Ver bounty →</a>
    `.trim();

    const keyboard = {
      inline_keyboard: [
        [{ text: '🔗 Abrir', url: bounty.url }],
        [{ text: '⭐ Guardar', callback_data: `save_${bounty.id}` }],
        [{ text: '❌ Ignorar', callback_data: `ignore_${bounty.id}` }]
      ]
    };

    await this.bot.sendMessage(chatId, text, { 
      parse_mode: 'HTML', 
      reply_markup: keyboard,
      disable_web_page_preview: true
    });
  }

  async handleConfig(msg) {
    const chatId = msg.chat.id;
    const keyboard = {
      inline_keyboard: [
        [{ text: '💰 Rango recompensa', callback_data: 'config_reward' }],
        [{ text: '💻 Lenguajes', callback_data: 'config_lang' }],
        [{ text: '🚫 Palabras excluidas', callback_data: 'config_exclude' }],
        [{ text: '⏱️ Frecuencia escaneo', callback_data: 'config_interval' }],
        [{ text: '✅ Guardar', callback_data: 'config_save' }]
      ]
    };
    
    await this.bot.sendMessage(chatId, '⚙️ Configuración de filtros:', { 
      parse_mode: 'HTML', 
      reply_markup: keyboard 
    });
  }

  async handleStatus(msg) {
    const chatId = msg.chat.id;
    const status = `
<b>Estado del Bot</b>
✅ Telegram: Conectado
⏱️ Escaneo cada: ${config.polling.intervalMinutes} min
📊 Plataformas activas: ${Object.values(config.scrapers).filter(s => s.enabled).length}
💾 Último escaneo: ${new Date().toLocaleString()}
    `.trim();
    
    await this.bot.sendMessage(chatId, status, { parse_mode: 'HTML' });
  }

  async handleCallback(query) {
    const chatId = query.message.chat.id;
    const data = query.data;
    
    await this.bot.answerCallbackQuery(query.id);
    
    if (data.startsWith('save_')) {
      const bountyId = data.replace('save_', '');
      await this.bot.sendMessage(chatId, `⭐ Bounty ${bountyId} guardado`);
    } else if (data.startsWith('ignore_')) {
      const bountyId = data.replace('ignore_', '');
      await this.bot.sendMessage(chatId, `❌ Bounty ${bountyId} ignorado`);
    } else if (data.startsWith('config_')) {
      await this.bot.sendMessage(chatId, `⚙️ Config: ${data} - En desarrollo`);
    }
  }

  async notifyNewBounties(bounties) {
    if (!config.telegram.chatId) return;
    
    for (const bounty of bounties) {
      const text = `
🆕 <b>Nueva bounty detectada</b>

💰 <b>${bounty.title}</b>
💵 $${bounty.reward} | ${bounty.platform}
💻 ${bounty.language || 'N/A'}

<a href="${bounty.url}">Ver detalles →</a>
      `.trim();
      
      await this.bot.sendMessage(config.telegram.chatId, text, { 
        parse_mode: 'HTML',
        disable_web_page_preview: true
      });
    }
  }
}

module.exports = { BountyBot };