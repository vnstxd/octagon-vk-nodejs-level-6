const openDatabase = require('../database');
const moderation = require('../services/moderation');
const createEvents = require('./events');
const { normalize, isChat } = require('../utils/helpers');
const { targetId, roleNames, rules } = require('../utils/moderation');

const commands = new Map([
  ['/rules', { run: () => rules }],
  ['/warnings', { target: true, run: async ({ service, user }) =>
    `Предупреждений: ${await service.warningCount(user)}.` }],
  ['/stats', { target: true, run: async ({ service, user }) => {
    const [record] = await service.register(user);
    return [
      `Роль: ${roleNames[await service.role(user)]}`,
      `Предупреждений: ${await service.warningCount(user)}`,
      `Мутов: ${await service.muteCount(user)}`,
      `Регистрация: ${record.registeredAt.toISOString().slice(0, 10)}`,
    ].join('\n');
  } }],
  ['/warn', { access: 'moderator', target: true, run: async ({ service, user }) => {
    const { count, muted } = await service.warn(user);
    return `Предупреждение выдано. Всего: ${count}.${muted ? ' Мут на 10 минут.' : ''}`;
  } }],
  ['/mute', { access: 'moderator', target: true, run: async ({ service, user, extra }) => {
    const minutes = Number(extra ?? 10);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) return 'Укажите от 1 до 1440 минут.';
    return await service.mute(user, minutes) ? `Мут на ${minutes} мин.` : 'Мут уже действует.';
  } }],
  ['/unmute', { access: 'moderator', target: true, run: async ({ service, user }) =>
    await service.unmute(user) ? 'Мут снят.' : 'У участника нет активного мута.' }],
  ['/mod', { access: 'admin', target: true, run: async ({ service, user }) => {
    await service.setRole(user, 'moderator');
    return 'Назначен модератор.';
  } }],
  ['/unmod', { access: 'admin', target: true, run: async ({ service, user }) => {
    await service.setRole(user, 'user');
    return 'Роль модератора снята.';
  } }],
]);
const priority = { user: 0, moderator: 1, admin: 2 };

module.exports = async ({ api, storage = process.env.DB_PATH || 'moderation.sqlite' }) => {
  const data = await openDatabase(storage);
  const events = createEvents({ api });
  return async (message, send) => {
    if (!isChat(message) || message.from_id <= 0) return;
    const admins = new Set((process.env.VK_ADMIN_IDS ?? '').split(',').map(Number).filter(id => id > 0));
    const service = moderation(data, message.peer_id, message.from_id, admins);
    await service.register(message.from_id);
    const role = await service.role(message.from_id);
    if (await events(message, send, service, role)) return;

    const match = /^(\S+)(?:\s+(\[id\d+\|[^\]]+\]|\S+))?(?:\s+(\S+))?$/i.exec(message.text?.trim() ?? '');
    const command = commands.get(normalize(match?.[1]));
    if (!command) return;
    if (command.access && priority[role] < priority[command.access]) return send('Недостаточно прав.');
    const user = command.target ? targetId(message, match[2]) : null;
    if (command.target && !user) return send('Укажите @id123, VK-упоминание или ответьте на сообщение участника.');
    if (command.access && priority[await service.role(user)] >= priority[role]) {
      return send('У участника равная или более высокая роль.');
    }
    if (user) await service.register(user);
    return send(await command.run({ service, user, extra: match[3] }));
  };
};
