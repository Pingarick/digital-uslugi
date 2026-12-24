/* Настройки подключения барбершопа «Срез» к Supabase.
 *
 * Как подключить живую базу:
 * 1. В Supabase Dashboard -> Project Settings -> API скопируйте:
 *    - Project URL            -> supabaseUrl
 *    - Publishable / anon key -> supabaseKey (публичный ключ, НЕ service_role!)
 * 2. Пока поля пустые, сайт работает в автономном демо-режиме через localStorage
 *    и полностью имитирует занятость слотов, сохранение записей и ссылку в Telegram.
 */
window.BARBER_CONFIG = {
  supabaseUrl: 'https://czeyvipdgokrbwyjhybk.supabase.co',
  supabaseKey: 'sb_publishable_lkwhvPkFO8aAK0jhLEzxuA_aUXYoEkI',
  bookingFunction: 'create-booking',
  telegramUrl: 'https://t.me/Pingachok23',
  botUsername: 'testpdfkp_bot',
  phoneDisplay: '+7 (959) 000-00-00',
  phoneHref: 'tel:+79590000000',
  address: 'Луганск, ул. Советская, 18',
};
