// Lists every installed package and its licence in docs/DEPENDENCIES.md.
// Fails if any licence is not on the approved open-source list, so a paid or closed package cannot slip in.
import fs from 'node:fs';
import path from 'node:path';

const APPROVED = new Set(['MIT', 'MIT-0', 'ISC', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'BlueOak-1.0.0', 'CC0-1.0', 'CC-BY-4.0', 'OFL-1.1', 'MPL-2.0', 'Python-2.0', 'Unlicense', 'Zlib', 'PostgreSQL']);
const USED_FOR = {
  '@electric-sql/pglite': 'Embedded PostgreSQL for local use and tests', '@fontsource-variable/anek-latin': 'Anek Latin typeface, hosted with the app', '@hookform/resolvers': 'Connects Zod to the forms',
  bcryptjs: 'Password hashing', express: 'API server', 'express-rate-limit': 'Slows down password guessing', helmet: 'Security headers', 'lucide-react': 'Icons', motion: 'Animation (Framer Motion’s current name)',
  pg: 'PostgreSQL client', react: 'User interface', 'react-dom': 'User interface', 'react-hook-form': 'Forms', 'react-is': 'Needed by Recharts', 'react-router': 'Navigation', recharts: 'Admin charts', sonner: 'Toast messages',
  tsx: 'Runs the TypeScript server', zod: 'Validation, shared by browser and server',
  '@eslint/js': 'Lint rules', '@playwright/test': 'Browser tests', '@tailwindcss/vite': 'Tailwind in Vite', '@testing-library/jest-dom': 'Component test checks', '@testing-library/react': 'Component tests', '@testing-library/user-event': 'Component tests',
  '@vitejs/plugin-react': 'React in Vite', concurrently: 'Starts API and web together', eslint: 'Lint', 'eslint-plugin-react-hooks': 'Lint rules', globals: 'Lint settings', jsdom: 'Browser stand-in for component tests',
  supertest: 'API tests', tailwindcss: 'Styling', typescript: 'Type checking', 'typescript-eslint': 'Lint rules', vite: 'Development server and build', vitest: 'Test runner',
};

const manifest = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8'));
const licenceOf = (dir, entry) => {
  let own = {};
  try {
    own = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  } catch {
    // Optional builds for other systems are in the lockfile but not installed here.
  }
  const found = own.license ?? own.licenses ?? entry.license;
  return (Array.isArray(found) ? found.map((l) => l.type ?? l).join(' OR ') : (found?.type ?? found)) ?? 'UNKNOWN';
};
const approved = (licence) => {
  const plain = licence.replace(/[()]/g, '');
  return plain.split(' OR ').some((option) => option.split(' AND ').every((l) => APPROVED.has(l.trim())));
};

const packages = Object.entries(lock.packages).filter(([dir]) => dir.startsWith('node_modules/')).map(([dir, entry]) => ({
  name: dir.slice(dir.lastIndexOf('node_modules/') + 13), direct: dir.indexOf('node_modules/', 1) === -1, version: entry.version, licence: licenceOf(dir, entry),
}));
const row = (name) => {
  const p = packages.find((x) => x.direct && x.name === name);
  return `| ${name} | ${p.version} | ${p.licence} | ${USED_FOR[name] ?? 'Type definitions'} |`;
};
const table = (names) => ['| Package | Version | Licence | Used for |', '| --- | --- | --- | --- |', ...names.map(row)].join('\n');
const counts = Object.entries(Object.groupBy(packages, (p) => p.licence)).sort((a, b) => b[1].length - a[1].length);
const refused = packages.filter((p) => !approved(p.licence));

fs.writeFileSync('docs/DEPENDENCIES.md', `# Dependencies and licences

Written by \`npm run licences\`, which fails if any package, direct or indirect, has a licence that is not on its approved open-source list. No package needs a paid plan or an API key.

## In the running app

${table(Object.keys(manifest.dependencies))}

## For development and tests only

${table(Object.keys(manifest.devDependencies))}

## Everything, including indirect packages

| Licence | Packages |
| --- | --- |
${counts.map(([licence, list]) => `| ${licence} | ${list.length} |`).join('\n')}

Total: ${packages.length}. MPL-2.0 packages are used unmodified. The Anek Latin typeface is under the SIL Open Font Licence.

All logos, pocket shapes and other graphics are drawn in this repository with SVG and CSS. There are no stock photos or third-party illustrations.
`);
console.log(`${packages.length} packages: ${counts.map(([l, list]) => `${l} ${list.length}`).join(', ')}`);
if (refused.length) {
  console.error('Not approved:', refused.map((p) => `${p.name} (${p.licence})`).join(', '));
  process.exit(1);
}
