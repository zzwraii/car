/**
 * СЛОЙ ЛОГИКИ (Services): ответы бота поддержки по ключевым словам.
 * LOGIC LAYER: support bot replies by keyword.
 */
export const ChatService = {
    /** Ответ, если ни одно правило не подошло. / Reply when no rule matches. */
    DEFAULT_REPLY: 'Я пока только учусь. Пожалуйста, позвоните в поддержку: +7 (391) 200-00-00',

    /** Задержка «печати» ответа, мс. / Reply "typing" delay, ms. */
    REPLY_DELAY_MS: 800,

    /**
     * Правила: если текст содержит любое из ключевых слов — вернуть reply.
     * Rules: if the text contains any keyword, return reply.
     */
    RULES: [
        { keywords: ['аренд'], reply: 'Чтобы арендовать авто: 1) Войдите в аккаунт. 2) Выберите машину на карте или в разделе «Автомобили». 3) Нажмите «Забронировать». 4) Оплата при завершении поездки.' },
        { keywords: ['парков'], reply: 'Бесплатные парковки отмечены на карте синими метками «P». Вы можете оставлять машину на любых из них.' },
        { keywords: ['тариф'], reply: 'У нас три тарифа: Поминутный (от 8 ₽/мин), Пакет 2 часа (от 390 ₽) и Суточный (от 2100 ₽). Бензин и страховка включены!' },
        { keywords: ['дтп', 'авари'], reply: 'При ДТП: 1) Остановитесь. 2) Позвоните в поддержку: +7 (391) 200-00-00. 3) Следуйте инструкциям оператора. Все авто застрахованы.' },
        { keywords: ['оператор', 'человек'], reply: 'Оператор скоро ответит в этом чате! Пожалуйста, подождите или позвоните нам для срочной связи: +7 (391) 200-00-00.' },
    ],

    /**
     * Подобрать ответ бота на сообщение пользователя.
     * Pick the bot reply for a user message.
     * @param {string} text
     * @returns {string}
     */
    getReply(text) {
        const lowerText = text.toLowerCase();
        const rule = this.RULES.find(({ keywords }) => keywords.some(word => lowerText.includes(word)));
        return rule ? rule.reply : this.DEFAULT_REPLY;
    },
};
