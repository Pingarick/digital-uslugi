/* Публичная конфигурация сервиса ремонта техники «ПОРТ».
 * Без секретных ключей. Заявки сохраняются локально с выдачей реального номера квитанции
 * для мгновенной проверки в трекере статуса (поддерживается подключение к Supabase).
 */
window.PORT_CONFIG = {
  brand: 'ПОРТ',
  city: 'Луганск',
  address: 'Луганск, ул. Демёхина, 22',
  workHours: 'Пн-Вс, 10:00-20:00',
  openHour: 10,
  closeHour: 20,
  phoneDisplay: '+7 (959) 000-00-00',
  phoneHref: 'tel:+79590000000',
  telegramUrl: 'https://t.me/Pingachok23',
  telegramLabel: '@Pingachok23',
  storageKey: 'port_tickets_v1',
};
