const targetId = (message, arg = '') => {
  const matched = /^(?:\[id(\d+)\|[^\]]+\]|@?id(\d+)|(\d+))$/i.exec(arg);
  const id = Number(matched?.slice(1).find(Boolean) ?? (arg ? 0 : message.reply_message?.from_id));
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};
const roleNames = { user: 'Пользователь', moderator: 'Модератор', admin: 'Администратор' };
const rules = 'Правила беседы: уважайте участников, не флудите, не публикуйте спам.';
module.exports = { targetId, roleNames, rules };
