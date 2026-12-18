/**
 * СЛОЙ ПРЕДСТАВЛЕНИЯ (UI): окно чата поддержки.
 * PRESENTATION LAYER (UI): support chat window.
 *
 * Перенесено из inline-<script> в index.html. Ответы бота — в services/chat-service.js.
 * Moved from the inline <script> in index.html. Bot replies live in services/chat-service.js.
 */
import { ChatService } from '../services/chat-service.js';


/** Стиль пузыря сообщения пользователя. / User message bubble style. */
const CHAT_USER_BUBBLE_STYLE = 'background: #1a73e8; color: white; padding: 12px 16px; border-radius: 16px; font-size: 0.9rem; align-self: flex-end; max-width: 85%; margin-bottom: 10px;';

/** Стиль пузыря сообщения бота. / Bot message bubble style. */
const CHAT_BOT_BUBBLE_STYLE = 'background: white; padding: 12px 16px; border-radius: 16px; font-size: 0.9rem; border: 1px solid #e5e7eb; align-self: flex-start; max-width: 85%; margin-bottom: 10px;';

/** Открыть/закрыть окно чата (кнопка «Поддержка» в шапке). / Toggle the chat window ("Support" header button). */
export function toggleChat() {
    const chatWindow = document.getElementById('chatWindow');
    chatWindow.style.display = chatWindow.style.display === 'flex' ? 'none' : 'flex';
}

/**
 * Добавить сообщение в ленту чата и прокрутить вниз.
 * Append a message to the chat feed and scroll down.
 * @param {string} text
 * @param {string} style - CSS пузыря / bubble CSS
 */
function appendChatMessage(text, style) {
    const messages = document.getElementById('chatMessages');
    const bubble = document.createElement('div');
    bubble.style.cssText = style;
    bubble.textContent = text;
    messages.appendChild(bubble);
    messages.scrollTop = messages.scrollHeight;
}

/**
 * Отправить сообщение из поля ввода и показать ответ бота с задержкой.
 * Send the message from the input and show the bot reply after a delay.
 */
function sendChatMessage() {
    const input = document.getElementById('chatInput');
    const text = input.value.trim();
    if (!text) return;
    // Скрыть быстрые ответы после первого сообщения. / Hide quick replies after the first message.
    const quickReplies = document.getElementById('chatQuickReplies');
    if (quickReplies) quickReplies.style.display = 'none';
    appendChatMessage(text, CHAT_USER_BUBBLE_STYLE);
    input.value = '';
    setTimeout(() => appendChatMessage(ChatService.getReply(text), CHAT_BOT_BUBBLE_STYLE), ChatService.REPLY_DELAY_MS);
}

/**
 * Кнопка быстрого ответа: подставить текст и отправить.
 * Quick reply button: insert the text and send it.
 * (Раньше функция объявлялась дважды — оставлена одна.) / (Used to be declared twice — one is kept.)
 * @param {string} text
 */
export function handleQuickReply(text) {
    document.getElementById('chatInput').value = text;
    sendChatMessage();
}

/** Подключить обработчики чата. / Wire chat event handlers. */
export function initChat() {
    const input = document.getElementById('chatInput');
    const sendBtn = document.getElementById('chatSendBtn');
    const closeBtn = document.getElementById('chatCloseBtn');
    if (!input || !sendBtn) return;
    if (closeBtn) closeBtn.addEventListener('click', () => { document.getElementById('chatWindow').style.display = 'none'; });
    sendBtn.addEventListener('click', sendChatMessage);
    input.addEventListener('keypress', event => { if (event.key === 'Enter') sendChatMessage(); });
}
