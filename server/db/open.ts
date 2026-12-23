import fs from 'node:fs';
import { config } from '../config.ts';
import { openPglite, openPostgres, type Database } from './client.ts';

const CERTIFICATE = /-----BEGIN CERTIFICATE-----([\s\S]+?)-----END CERTIFICATE-----/g;

/** Accepts a file name or the certificate itself. Settings pages often lose its line breaks, so they are put back. */
export function readCertificate(value: string): string {
  const text = value.includes('BEGIN CERTIFICATE') ? value : fs.readFileSync(value, 'utf8');
  const lines = (body: string) => body.replaceAll('\\n', '').replace(/\s/g, '').match(/.{1,64}/g)?.join('\n') ?? '';
  return [...text.matchAll(CERTIFICATE)].map(([, body]) => `-----BEGIN CERTIFICATE-----\n${lines(body!)}\n-----END CERTIFICATE-----\n`).join('');
}

/** Turns the database faults people meet when hosting into what to do about them. */
export function explainConnection(error: unknown, url: string | null): string | null {
  const { code = '', message = '' } = (error ?? {}) as { code?: string; message?: string };
  if (code === 'ERR_INVALID_URL') return 'DATABASE_URL is not a valid address. If the password contains symbols such as @ # / or ?, percent-encode them, or choose a password of letters and numbers.';
  if (['ENOTFOUND', 'ENETUNREACH', 'EHOSTUNREACH', 'ETIMEDOUT'].includes(code) && /@db\.[a-z0-9]+\.supabase\.co/i.test(url ?? '')) {
    return 'This is Supabase’s direct address, which needs IPv6. Use the Session pooler connection string instead (Connect, then Session pooler).';
  }
  if (['SELF_SIGNED_CERT_IN_CHAIN', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE'].includes(code)) {
    return 'The database signs its own certificate. Download it from the database host and set DATABASE_SSL_CA to its file name or its text.';
  }
  if (/tenant or user not found/i.test(message)) return 'Supabase does not know this user name. Copy the Session pooler string again: the user is postgres.YOUR_PROJECT_REF and the host must match exactly.';
  if (code === '28P01') return 'The database refused the password in DATABASE_URL.';
  if (['ENOTFOUND', 'ECONNREFUSED', 'ENETUNREACH', 'EHOSTUNREACH', 'ETIMEDOUT'].includes(code)) return 'The database could not be reached. Check the host and port in DATABASE_URL, and that the database is running and not paused. Symbols in the password, such as @ # / or ?, must be percent-encoded.';
  return null;
}

/** Your PostgreSQL when DATABASE_URL is set, otherwise the embedded one. */
export async function openDatabase(): Promise<Database> {
  if (!config.databaseUrl) return openPglite(config.pgliteDir);
  return openPostgres(config.databaseUrl, config.databaseSsl && { ca: config.databaseSslCa ? readCertificate(config.databaseSslCa) : undefined });
}
