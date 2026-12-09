const appModule = require('../server/dist/index.js');

module.exports = appModule.default || appModule;
