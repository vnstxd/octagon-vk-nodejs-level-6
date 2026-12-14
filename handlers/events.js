module.exports = ({ api }) => {
  const bursts = new Map();
  return async (message, send, service, role) => {
    const { action, from_id: user, peer_id: peer } = message;
    if (['chat_invite_user', 'chat_invite_user_by_link'].includes(action?.type)) {
      const joined = Number(action.member_id ?? user);
      if (joined > 0) {
        await service.register(joined);
        await service.log('join', joined);
        await send(`[id${joined}|Добро пожаловать]! Правила доступны по /rules.`);
      }
      return true;
    }
    if (await service.active(user)) {
      const id = message.conversation_message_id;
      if (id) {
        try {
          const result = await api('messages.delete', {
            peer_id: peer, cmids: id, delete_for_all: 1,
          });
          if (Object.values(result ?? {}).some(value => Number(value) === 1)) return true;
        } catch { /* VK может запретить удаление без прав администратора. */ }
      }
      await send(`[id${user}|Участник], вы временно ограничены.`);
      return true;
    }
    if (role !== 'user') return false;

    const now = Date.now();
    const key = `${peer}:${user}`;
    const recent = (bursts.get(key) ?? []).filter(time => time > now - 3000);
    recent.push(now);
    bursts.set(key, recent);
    setTimeout(() => {
      if (bursts.get(key) === recent) bursts.delete(key);
    }, 3000).unref();
    if (recent.length <= 5) return false;

    bursts.delete(key);
    const { count, muted } = await service.warn(user, true);
    await send(`[id${user}|Участник], предупреждение за флуд (${count}).${muted ? ' Мут на 10 минут.' : ''}`);
    return true;
  };
};
