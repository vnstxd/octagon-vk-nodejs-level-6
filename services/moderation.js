const { Op } = require('sequelize');

module.exports = ({ db, users, roles, warnings, mutes, logs }, peer, actor, administrators) => {
  const member = user => ({ peer, user });
  const register = user => users.findOrCreate({ where: member(user) });
  const role = async user => administrators.has(user) ? 'admin'
    : (await roles.findOne({ where: member(user) }))?.role ?? 'user';
  const log = (event, user, transaction) => logs.create({
    ...member(user), actor, event,
  }, { transaction });
  const active = (user, transaction) => mutes.findOne({
    where: { ...member(user), until: { [Op.gt]: new Date() } }, transaction,
  });
  const mute = async (user, minutes, transaction) => {
    if (await active(user, transaction)) return false;
    await mutes.create({ ...member(user), until: new Date(Date.now() + minutes * 60_000) }, { transaction });
    await log('mute', user, transaction);
    return true;
  };

  return {
    active, register, role, log,
    warningCount: user => warnings.count({ where: member(user) }),
    muteCount: user => mutes.count({ where: member(user) }),
    setRole: (user, value) => db.transaction(async transaction => {
      await roles.upsert({ ...member(user), role: value }, { transaction });
      await log(`role:${value}`, user, transaction);
    }),
    warn: (user, flood = false) => db.transaction(async transaction => {
      const row = await warnings.create({ ...member(user), actor }, { transaction });
      await log('warn', user, transaction);
      if (flood) await log('antiflood', user, transaction);
      const count = await warnings.count({ where: member(user), transaction });
      // Каждая третья запись завершает очередную группу предупреждений.
      const muted = row && count % 3 === 0 && await mute(user, 10, transaction);
      return { count, muted };
    }),
    mute: (user, minutes) => db.transaction(transaction => mute(user, minutes, transaction)),
    unmute: user => db.transaction(async transaction => {
      const [count] = await mutes.update({ until: new Date() }, {
        where: { ...member(user), until: { [Op.gt]: new Date() } }, transaction,
      });
      if (count) await log('unmute', user, transaction);
      return Boolean(count);
    }),
  };
};
