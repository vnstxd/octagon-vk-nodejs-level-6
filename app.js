const VkBot = require('node-vk-bot-api');
const { token, groupId } = require('./config');
const createHandler = require('./handlers/commands');

async function main() {
  const bot = new VkBot({ token, group_id: groupId, execute_timeout: 50 });
  const api = async (method, params) => {
    const { response } = await bot.api(method, { ...params, access_token: token });
    return response;
  };
  const handle = await createHandler({ api });
  let pending = Promise.resolve();

  bot.on(ctx => {
    const message = ctx.message;
    const peer = message.peer_id;
    if (!peer || message.out) return;
    const send = (text, options) => api('messages.send', {
      peer_id: peer, message: text, random_id: require('node:crypto').randomInt(1, 2147483647),
      ...options,
    });
    pending = pending
      .then(() => handle(message, send))
      .catch(async () => {
        console.error('Ошибка обработки сообщения VK');
        await send('Не удалось обработать сообщение. Попробуйте позже.').catch(() => {});
      });
    return pending;
  });

  await bot.startPolling(error => {
    if (error) console.error('Ошибка Long Poll. Проверьте VK_GROUP_ID, ключ и настройки сообщества.');
    else console.log('Бот подключён к VK Long Poll');
  });
}

if (require.main === module) main().catch(() => {
  console.error('Не удалось запустить бота. Проверьте конфигурацию и доступ к базе.');
  process.exit(1);
});

