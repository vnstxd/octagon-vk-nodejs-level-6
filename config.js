if (require('node:fs').existsSync('.env')) process.loadEnvFile();
const token = process.env.VK_TOKEN?.trim();
const groupId = Number(process.env.VK_GROUP_ID);
if (!token || !Number.isSafeInteger(groupId) || groupId <= 0) {
  console.error('Укажите VK_TOKEN и числовой VK_GROUP_ID в файле .env');
  process.exit(1);
}
module.exports = { token, groupId };
