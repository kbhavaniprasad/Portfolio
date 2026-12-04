import dotenv from 'dotenv';
import { setServers } from 'node:dns';
import { dirname, resolve } from 'node:path';
import { isIP } from 'node:net';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../.env') });

const dnsServers = (process.env.MONGO_DNS_SERVERS || '')
  .split(',')
  .map((server) => server.trim())
  .filter(Boolean);

if (dnsServers.some((server) => !isIP(server))) {
  throw new Error('MONGO_DNS_SERVERS must contain comma-separated DNS server IP addresses.');
}
if (dnsServers.length) setServers(dnsServers);
