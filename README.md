# 🤖 EncuentraFix - Bounty Hunter Bot

Bot de Telegram que escanea plataformas de bounties (Algora, Gitcoin, Bounties Network) y te notifica oportunidades de desarrollo que coincidan con tus filtros.

## 🎯 La idea

> **La mejor forma de matar tres pájaros de un tiro**: ganas dinero real, te curtes leyendo código de producción y llenas tu perfil de PRs reales.

Funciona así:
1. Entra a sitios como **Algora.io** o **Gitcoin**
2. Filtra por lenguaje/tecnología y busca issues con monto ($20, $50, $150 USD)
3. Lee la issue, clona el repo, encuentra el fallo, sube el PR
4. Si aprueban y hacen merge → te pagan directo

**Empieza por bounties pequeños ($20–50)**: bugs sencillos o refactors que la gente senior ignora por tiempo, pero para ti son oro puro.

## 🚀 Instalación

```bash
cd encuentrafix
npm install
cp .env.example .env
# Edita .env con tus credenciales de Telegram
npm start
```

## ⚙️ Configuración (.env)

| Variable | Descripción |
|----------|-------------|
| `TELEGRAM_BOT_TOKEN` | Token de @BotFather |
| `TELEGRAM_CHAT_ID` | Tu Chat ID (de @userinfobot) |
| `TELEGRAM_ADMIN_CHAT_ID` | Opcional: para logs de admin |

## 📱 Comandos del Bot

| Comando | Descripción |
|---------|-------------|
| `/start` | Iniciar y ver bienvenida |
| `/bounties` | Ver bounties actuales filtrados |
| `/config` | Ajustar filtros (recompensa, lenguajes, etc.) |
| `/status` | Estado de scrapers y último escaneo |
| `/help` | Ayuda |

## 🔧 Filtros por defecto

- **Recompensa**: $20 – $500
- **Lenguajes**: JavaScript, TypeScript, Python, Go, Rust
- **Excluye**: frontend, design, ui, ux, translation, documentation
- **Escaneo**: cada 30 minutos

Modifica en `src/config/index.js` o vía `/config` en el bot.

## 🏗️ Arquitectura

```
src/
├── index.js              # Entry point + cron scheduler
├── config/index.js       # Configuración centralizada
├── telegram/bot.js       # Bot de Telegram (adaptado de extension)
├── scrapers/
│   ├── base.js           # Clase base para scrapers
│   ├── aggregator.js     # Coordina todos + deduplicación
│   ├── algora.js         # Scraper Algora.io
│   ├── gitcoin.js        # Scraper Gitcoin
│   └── bountiesNetwork.js # Scraper Bounties Network
└── data/                 # Persistencia (seen-bounties.json)
```

## 📦 Dependencias principales

- `node-telegram-bot-api` - Bot de Telegram
- `axios` + `cheerio` - HTTP + parsing HTML
- `node-cron` - Programación de escaneos
- `puppeteer` - Para sitios que requieren JS (futuro)

## 🛠️ Desarrollo

```bash
npm run dev    # Con --watch para auto-reload
```

## 📝 Próximos pasos

- [ ] Scraper con Puppeteer para sitios SPA
- [ ] Filtros por dificultad/etiquetas
- [ ] Guardar bounties favoritos
- [ ] Estadísticas de earnings
- [ ] Soporte para más plataformas (CodeTriage, OpenCollective, etc.)

## 📄 Licencia

MIT