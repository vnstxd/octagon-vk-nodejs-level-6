const normalize = (text = '') => text.trim().toLocaleLowerCase('ru-RU');
const isChat = message => message.peer_id > 2000000000;
module.exports = { normalize, isChat };
