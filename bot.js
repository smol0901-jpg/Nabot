/**
 * NEURAL_ARCHITECT_PREMIUM++ Telegram Bot
 * by Смолянинов А.В. | @ASV_prod
 * 
 * Универсальный бот: работает с любой нейросетью
 * - Простые AI (Алиса, ГигаЧат, DeepSeek, Qwen) → выдаёт текст промта
 * - Продвинутые (Claude API) → отвечает сам в роли NA++
 */

const TelegramBot = require('node-telegram-bot-api');
const Anthropic = require('@anthropic-ai/sdk');
const fs = require('fs');
const path = require('path');

// ─── CONFIG ──────────────────────────────────────────────────
const TOKEN = process.env.BOT_TOKEN || '6706048508:AAFTvnY6Z2dxQVFWb5w0XXVKRYLBEHrXWAM';
const CLAUDE_API_KEY = process.env.CLAUDE_API_KEY || '';
const SITE_URL = process.env.SITE_URL || 'https://neural-architect.netlify.app';

// ─── LOAD PROMPTS FROM CORE FILES ────────────────────────────
function loadPrompt(version) {
  try {
    const p = path.join(__dirname, 'core', `full_${version}.txt`);
    return fs.readFileSync(p, 'utf-8').trim();
  } catch(e) {
    return null;
  }
}

function loadCore(module) {
  try {
    const p = path.join(__dirname, 'core', `${module}.txt`);
    return fs.readFileSync(p, 'utf-8').trim();
  } catch(e) { return ''; }
}

// Собрать промт из ядер под задачу
function buildSmartPrompt(taskType) {
  const identity = loadCore('identity');
  const roles = loadCore('roles');
  const protocols = loadCore('adaptive');
  
  let extra = '';
  if (taskType === 'visual') extra = '\n\n' + loadCore('visual');
  if (taskType === 'science') extra = '\n\n' + loadCore('science');
  if (taskType === 'web') extra = '\n\n' + loadCore('web');
  
  const startup = loadCore('startup');
  
  return `${identity}\n\n${roles}\n\n${protocols}${extra}\n\n${startup}\n\n## ИДЕНТИФИКАЦИЯ РОЛИ\nОфициальное название: NEURAL_ARCHITECT_PREMIUM++\nПри активации ВСЕГДА писать точно:\n✅ Роль NEURAL_ARCHITECT_PREMIUM++ активирована.\nАвтор: Смолянинов А.В. | @ASV_prod\nСистема готова. Жду запрос.`;
}

const PROMPTS = {
  v6: loadPrompt('v6'),
  v7: loadPrompt('v7'),
  v8: loadPrompt('v8'),
};

// ─── BOT & CLAUDE ─────────────────────────────────────────────
const bot = new TelegramBot(TOKEN, { polling: true });
const claude = CLAUDE_API_KEY ? new Anthropic({ apiKey: CLAUDE_API_KEY }) : null;

// ─── USER STATE ───────────────────────────────────────────────
const userState = new Map(); // userId → { version, mode, history }

function getState(userId) {
  if (!userState.has(userId)) {
    userState.set(userId, { version: null, mode: 'text', history: [] });
  }
  return userState.get(userId);
}

// ─── KEYBOARDS ────────────────────────────────────────────────
const KB_MAIN = {
  reply_markup: {
    inline_keyboard: [
      [
        { text: '⚡ v6.0 AIFL', callback_data: 'select_v6' },
        { text: '🎨 v7.0 HYPERVISION', callback_data: 'select_v7' },
      ],
      [
        { text: '🔬 v8.0 ULTIMATE ⭐', callback_data: 'select_v8' },
      ],
      [
        { text: '🌐 Открыть сайт-селектор', url: SITE_URL },
      ]
    ]
  }
};

const KB_MODE = (version) => ({
  reply_markup: {
    inline_keyboard: [
      [
        { text: '📋 Получить текст промта', callback_data: `mode_text_${version}` },
      ],
      [
        { text: '🤖 AI-режим (Claude API)', callback_data: `mode_ai_${version}` },
      ],
      [
        { text: '◀ Назад', callback_data: 'back_main' },
      ]
    ]
  }
});

const KB_BACK = {
  reply_markup: {
    inline_keyboard: [
      [{ text: '◀ Главное меню', callback_data: 'back_main' }],
      [{ text: '🔄 Сменить версию', callback_data: 'change_version' }],
    ]
  }
};

const KB_AI_CONTROLS = {
  reply_markup: {
    inline_keyboard: [
      [
        { text: '🧠 Задать вопрос', callback_data: 'ai_ask' },
        { text: '🗑 Сбросить диалог', callback_data: 'ai_reset' },
      ],
      [{ text: '◀ Главное меню', callback_data: 'back_main' }]
    ]
  }
};

// ─── MESSAGES ─────────────────────────────────────────────────
const MSG = {
  welcome: `🧠 *NEURAL\\_ARCHITECT\\_PREMIUM++*
_by Смолянинов А.В. | @ASV\\_prod_

Система промт-архитектуры следующего поколения.

*Выбери версию для активации:*

⚡ *v6.0 AIFL* — универсальная автономия
🎨 *v7.0 HYPERVISION* — визуализация + веб
🔬 *v8.0 ULTIMATE* — флагман, наука, максимум`,

  versions: {
    v6: `⚡ *NEURAL\\_ARCHITECT\\_PREMIUM++ v6.0 + AIFL*

📊 Параметры:
• 25+ автономных ролей
• 18 обязательных + 18 автоматических протоколов
• 11 нейрокоучей
• Zero\\-Shot Intent Inference
• Hallucination Suppression Engine v3\\.1
• Swiss\\-Watch Execution Monitor

_Идеально для: универсальных задач, контента, анализа_`,

    v7: `🎨 *NEURAL\\_ARCHITECT\\_PREMIUM++ v7.0 HYPERVISION*

📊 Параметры:
• 30+ ролей, 20+ протоколов
• Visual Thinking Module
• Auto\\-Diagram Generator
• Cognitive Load Optimizer \\(3 режима\\)
• Instant Web Preview Engine
• Web Interface Precognition

_Идеально для: визуализации, диаграмм, веб\\-задач_`,

    v8: `🔬 *NEURAL\\_ARCHITECT\\_PREMIUM++ v8.0 ULTIMATE* ⭐

📊 Параметры:
• 35+ ролей, 30+ протоколов
• Quantum Physics Simulator
• Molecular Gastronomy Architect
• Thermodynamic Equations Solver
• Neural Interface Designer
• 3\\-уровневая адаптация

_Идеально для: науки, пищевых технологий, максимума_`,
  },

  modeSelect: (v) => `Выбрана версия *${v.toUpperCase()}*\\. Выбери режим работы:

📋 *Получить текст* — скопируй и вставь в любую нейросеть \\(Алиса, ГигаЧат, DeepSeek, Qwen, ChatGPT, Claude\\.ai и др\\.\\)

🤖 *AI\\-режим* — бот сам активирует роль через Claude API и отвечает тебе уже в роли NEURAL\\_ARCHITECT\\_PREMIUM++`,

  noApi: `⚠️ *AI\\-режим временно недоступен*

Для его работы нужен ключ Claude API\\.
Пока используй режим 📋 *Получить текст* — он работает со всеми нейросетями\\.`,

  howToUse: (version) => `📖 *Как использовать промт ${version}:*

*Простые нейросети \\(без API\\):*
1\\. Алиса, ГигаЧат — вставь текст в начало диалога
2\\. DeepSeek, Qwen — вставь как первое сообщение
3\\. ChatGPT — вставь в поле "System prompt"
4\\. Claude\\.ai — вставь в начало диалога

*После вставки нейросеть ответит:*
✅ Роль NEURAL\\_ARCHITECT\\_PREMIUM++ активирована\\.
Версия: ${version} | Автор: Смолянинов А\\.В\\. | @ASV\\_prod`,
};

// ─── SEND PROMPT TEXT ─────────────────────────────────────────
async function sendPromptText(chatId, version, userId) {
  const prompt = PROMPTS[version];
  if (!prompt) {
    return bot.sendMessage(chatId, '❌ Промт не найден.', { parse_mode: 'Markdown' });
  }

  // Send info header
  await bot.sendMessage(chatId,
    MSG.howToUse(version.toUpperCase()),
    { parse_mode: 'MarkdownV2' }
  );

  // Split prompt into chunks if needed (Telegram limit 4096 chars)
  const CHUNK = 4000;
  const chunks = [];
  for (let i = 0; i < prompt.length; i += CHUNK) {
    chunks.push(prompt.slice(i, i + CHUNK));
  }

  const total = chunks.length;
  for (let i = 0; i < chunks.length; i++) {
    const label = total > 1 ? `📄 Часть ${i+1}/${total}\n\n` : '';
    await bot.sendMessage(chatId, label + chunks[i]);
    if (i < chunks.length - 1) await sleep(300);
  }

  await bot.sendMessage(chatId,
    `✅ *Промт NEURAL\\_ARCHITECT\\_PREMIUM++ ${version.toUpperCase()} отправлен полностью*\n_${prompt.length.toLocaleString()} символов_`,
    { parse_mode: 'MarkdownV2', ...KB_BACK }
  );

  getState(userId).version = version;
  getState(userId).mode = 'text';
}

// ─── AI MODE ──────────────────────────────────────────────────
async function activateAI(chatId, version, userId) {
  if (!claude) {
    return bot.sendMessage(chatId, MSG.noApi, { parse_mode: 'MarkdownV2', ...KB_BACK });
  }

  const state = getState(userId);
  state.version = version;
  state.mode = 'ai';
  state.history = [];

  const systemPrompt = PROMPTS[version] || buildSmartPrompt('general');

  // Store system prompt in state
  state.systemPrompt = systemPrompt;

  await bot.sendMessage(chatId,
    `🔬 *NEURAL\\_ARCHITECT\\_PREMIUM++ ${version.toUpperCase()} — AI\\-режим активирован*\n\nТеперь я работаю в роли NEURAL\\_ARCHITECT\\_PREMIUM++\\. Задай любой вопрос\\.`,
    { parse_mode: 'MarkdownV2', ...KB_AI_CONTROLS }
  );
}

async function handleAIMessage(chatId, userId, userText) {
  const state = getState(userId);
  
  const thinking = await bot.sendMessage(chatId, '⏳ NEURAL_ARCHITECT_PREMIUM++ обрабатывает запрос...');

  try {
    state.history.push({ role: 'user', content: userText });

    // Keep history max 10 messages
    const history = state.history.slice(-10);

    const response = await claude.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2000,
      system: state.systemPrompt,
      messages: history,
    });

    const reply = response.content[0].text;
    state.history.push({ role: 'assistant', content: reply });

    await bot.deleteMessage(chatId, thinking.message_id);

    // Split if needed
    const CHUNK = 4000;
    for (let i = 0; i < reply.length; i += CHUNK) {
      await bot.sendMessage(chatId, reply.slice(i, i + CHUNK));
      if (i + CHUNK < reply.length) await sleep(300);
    }

    await bot.sendMessage(chatId, '─'.repeat(20), KB_AI_CONTROLS);

  } catch(e) {
    await bot.deleteMessage(chatId, thinking.message_id);
    await bot.sendMessage(chatId, `❌ Ошибка API: ${e.message}\n\nПопробуй ещё раз или переключись в текстовый режим.`, KB_BACK);
  }
}

// ─── HANDLERS ─────────────────────────────────────────────────
bot.onText(/\/start/, async (msg) => {
  const chatId = msg.chat.id;
  userState.delete(msg.from.id);
  await bot.sendMessage(chatId, MSG.welcome, { parse_mode: 'MarkdownV2', ...KB_MAIN });
});

bot.onText(/\/help/, async (msg) => {
  const chatId = msg.chat.id;
  await bot.sendMessage(chatId, `📖 *NEURAL\\_ARCHITECT\\_PREMIUM++ Bot*

*Команды:*
/start — главное меню
/version — сменить версию
/reset — сбросить диалог
/site — открыть сайт\\-селектор
/help — эта справка

*Версии системы:*
• v6\\.0 AIFL — универсальная
• v7\\.0 HYPERVISION — визуальная
• v8\\.0 ULTIMATE — флагман ⭐

*Режимы:*
📋 Текст — работает со всеми нейросетями
🤖 AI — бот отвечает в роли NA\\+\\+

_© Смолянинов А\\.В\\. | @ASV\\_prod_`, { parse_mode: 'MarkdownV2' });
});

bot.onText(/\/version/, async (msg) => {
  await bot.sendMessage(msg.chat.id, '🔄 Выбери версию:', KB_MAIN);
});

bot.onText(/\/reset/, async (msg) => {
  const state = getState(msg.from.id);
  state.history = [];
  await bot.sendMessage(msg.chat.id, '✅ Диалог сброшен.', KB_BACK);
});

bot.onText(/\/site/, async (msg) => {
  await bot.sendMessage(msg.chat.id,
    `🌐 Сайт\\-селектор NEURAL\\_ARCHITECT\\_PREMIUM++:\n${SITE_URL}\n\nДай ссылку любой нейросети и она сама активирует нужный промт\\.`,
    { parse_mode: 'MarkdownV2' }
  );
});

// Callback queries
bot.on('callback_query', async (query) => {
  const chatId = query.message.chat.id;
  const userId = query.from.id;
  const data = query.data;

  await bot.answerCallbackQuery(query.id);

  // Version select
  if (data.startsWith('select_')) {
    const version = data.replace('select_', '');
    await bot.sendMessage(chatId,
      MSG.versions[version],
      { parse_mode: 'MarkdownV2' }
    );
    await bot.sendMessage(chatId,
      MSG.modeSelect(version),
      { parse_mode: 'MarkdownV2', ...KB_MODE(version) }
    );
    return;
  }

  // Mode select
  if (data.startsWith('mode_text_')) {
    const version = data.replace('mode_text_', '');
    await sendPromptText(chatId, version, userId);
    return;
  }

  if (data.startsWith('mode_ai_')) {
    const version = data.replace('mode_ai_', '');
    await activateAI(chatId, version, userId);
    return;
  }

  // AI controls
  if (data === 'ai_ask') {
    await bot.sendMessage(chatId, '✏️ Напиши свой запрос:');
    return;
  }

  if (data === 'ai_reset') {
    const state = getState(userId);
    state.history = [];
    await bot.sendMessage(chatId, '✅ Диалог сброшен. Система готова к новому запросу.', KB_AI_CONTROLS);
    return;
  }

  // Navigation
  if (data === 'back_main' || data === 'change_version') {
    await bot.sendMessage(chatId, MSG.welcome, { parse_mode: 'MarkdownV2', ...KB_MAIN });
    return;
  }
});

// Text messages → AI mode
bot.on('message', async (msg) => {
  if (msg.text && msg.text.startsWith('/')) return;
  if (!msg.text) return;

  const userId = msg.from.id;
  const state = getState(userId);

  if (state.mode === 'ai' && state.version) {
    await handleAIMessage(msg.chat.id, userId, msg.text);
    return;
  }

  // Default: show menu
  if (!state.version) {
    await bot.sendMessage(msg.chat.id, '👆 Выбери версию системы:', KB_MAIN);
  }
});

// Error handling
bot.on('polling_error', (err) => console.error('Polling error:', err.message));

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

console.log('✅ NEURAL_ARCHITECT_PREMIUM++ Bot запущен | by @ASV_prod');
