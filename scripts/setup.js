// One-command local setup: node scripts/setup.js  (or: npm run setup)
// 1. creates .env files from the examples (with a random JWT secret)
// 2. starts Postgres + MinIO in Docker and waits until they are healthy
// 3. applies migrations and seeds demo data
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const run = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' });

function copyEnv(dir, transform = (s) => s) {
  const target = path.join(root, dir, '.env');
  if (fs.existsSync(target)) return console.log(`- ${dir}/.env already exists, keeping it`);
  const example = fs.readFileSync(path.join(root, dir, '.env.example'), 'utf8');
  fs.writeFileSync(target, transform(example));
  console.log(`- created ${dir}/.env`);
}

console.log('\n1/3 Environment files');
copyEnv('server', (s) =>
  s.replace(
    'replace_me_with_a_long_random_string_at_least_32_chars',
    crypto.randomBytes(48).toString('hex')
  )
);
copyEnv('client');

console.log('\n2/3 Starting PostgreSQL + MinIO (Docker)');
run('docker compose up -d --wait');

console.log('\n3/3 Database migrations + demo data');
run('npm run db:deploy -w server');
run('npm run db:seed -w server');

console.log('\nDone! Now run:  npm run dev');
console.log('Then open http://localhost:5173  (stored files: http://localhost:9001)');
