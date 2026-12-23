import path from 'node:path';

const env = process.env;
const production = env.NODE_ENV === 'production';

const databaseUrl = env.DATABASE_URL?.trim() || null;
const onThisComputer = !databaseUrl || ['localhost', '127.0.0.1', '[::1]'].includes(URL.parse(databaseUrl)?.hostname ?? '');

/** It is printed in this repository, so it may only open a database on your own computer. */
const PUBLISHED_ADMIN_PASSWORD = 'DreamAdmin1';
export function adminPassword(chosen: string | undefined, shared: boolean): string | null {
  const password = chosen?.trim() || PUBLISHED_ADMIN_PASSWORD;
  return shared && password === PUBLISHED_ADMIN_PASSWORD ? null : password;
}

export const config = {
  production,
  // In development PORT belongs to the web server. Hosts such as Render set it for the one production server.
  port: Number(env.API_PORT ?? (production ? env.PORT : undefined) ?? 4310),
  databaseUrl,
  databaseSsl: env.DATABASE_SSL === 'true',
  /** For hosts that sign their own certificates, such as Supabase: the certificate's file name, or its text. */
  databaseSslCa: env.DATABASE_SSL_CA?.trim() || null,
  pgliteDir: path.resolve(env.PGLITE_DIR ?? './.data/pglite'),
  /**
   * Which proxies may say where a visitor is, for the sign-in limits: a number of them, or `all` for hosts
   * such as Render that put the visitor's own address first. Nothing is trusted in development.
   */
  trustProxy: production && (env.TRUST_PROXY === 'all' ? true : Number(env.TRUST_PROXY || 1)),
  sessionDays: 14,
  /** Password hashing work factor. Only development and tests may lower it. */
  bcryptCost: production ? 12 : Number(env.BCRYPT_COST ?? 12),
  /** Secure cookies need HTTPS. Set COOKIE_SECURE=false only to try production mode over plain HTTP locally. */
  cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : production,
  demo: {
    email: env.DEMO_EMAIL ?? 'demo@dreampocket.test',
    password: env.DEMO_PASSWORD ?? 'DreamDemo1',
  },
  admin: {
    email: env.ADMIN_EMAIL ?? 'admin@dreampocket.test',
    password: adminPassword(env.ADMIN_PASSWORD, production || !onThisComputer),
  },
};
