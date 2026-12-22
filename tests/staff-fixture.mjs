// Disposable owner account for browser tests: writes data/staff.json with a
// random per-run password so tests never use the deployed bootstrap credential.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';

export async function seedStaff(dataDir, username = 'Archo') {
  const password = 'test-' + randomBytes(12).toString('hex'),
    salt = randomBytes(16).toString('hex'),
    id = randomUUID();
  await mkdir(dataDir, { recursive: true });
  await writeFile(
    join(dataDir, 'staff.json'),
    JSON.stringify({
      ownerId: id,
      ownerVersion: 'archo-2027',
      users: [
        {
          id,
          username,
          salt,
          hash: scryptSync(password, salt, 64).toString('hex'),
          permissions: { admin: true, news: true, daily: true },
          active: true,
          mustChangePassword: false,
        },
      ],
    }),
    { mode: 0o600 },
  );
  return { username, password };
}
