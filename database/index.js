const { Sequelize, DataTypes: types } = require('sequelize');

module.exports = async function openDatabase(storage) {
  const db = new Sequelize({ dialect: 'sqlite', storage, logging: false });
  const integer = () => ({ type: types.BIGINT, allowNull: false });
  const time = () => ({ type: types.DATE, allowNull: false, defaultValue: types.NOW });
  const define = (name, data, options) => db.define(name, data, {
    tableName: name, timestamps: false, ...options,
  });
  const member = () => ({ peer: integer(), user: integer() });
  const uniqueMember = () => ({ indexes: [{ unique: true, fields: ['peer', 'user'] }] });
  const users = define('users', { ...member(), registeredAt: time() }, uniqueMember());
  const roles = define('roles', { ...member(), role: types.STRING }, uniqueMember());
  const warnings = define('warnings', { ...member(), actor: integer(), at: time() });
  const mutes = define('mutes', { ...member(), until: time() });
  const logs = define('logs', { ...member(), actor: integer(), event: types.STRING, at: time() });
  await db.sync();
  return { db, users, roles, warnings, mutes, logs };
};

