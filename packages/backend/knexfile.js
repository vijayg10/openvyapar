require('dotenv').config({ path: require('path').resolve(__dirname, '.env') });

/** @type {import('knex').Knex.Config} */
module.exports = {
  client: 'pg',
  connection: process.env.DATABASE_URL,
  migrations: {
    directory: require('path').resolve(__dirname, 'migrations'),
    extension: 'ts',
    loadExtensions: ['.ts'],
  },
  seeds: {
    directory: require('path').resolve(__dirname, 'seeds'),
    extension: 'ts',
    loadExtensions: ['.ts'],
  },
};
