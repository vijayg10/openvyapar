import knex from 'knex';
import path from 'path';

const db = knex({
  client: 'pg',
  connection: process.env.DATABASE_URL,
  migrations: {
    directory: path.resolve(__dirname, 'migrations'),
    loadExtensions: ['.js'],
  },
  seeds: {
    directory: path.resolve(__dirname, 'seeds'),
    loadExtensions: ['.js'],
  },
});

async function run() {
  try {
    console.log('Running migrations...');
    const [batch, migrations] = await db.migrate.latest();
    if (migrations.length === 0) {
      console.log('Already up to date.');
    } else {
      console.log(`Batch ${batch}: ${migrations.length} migration(s) applied.`);
      migrations.forEach((m: string) => console.log(`  - ${m}`));
    }

    if (process.argv.includes('--seed')) {
      console.log('Running seeds...');
      const [seeds] = await db.seed.run();
      if (seeds.length === 0) {
        console.log('No seed files found.');
      } else {
        console.log(`${seeds.length} seed file(s) executed.`);
        seeds.forEach((s: string) => console.log(`  - ${s}`));
      }
    }
  } catch (err) {
    console.error('Failed:', err);
    process.exit(1);
  } finally {
    await db.destroy();
  }
}

run();
