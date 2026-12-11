/**
 * Generates the API types from the backend's OpenAPI document.
 *
 *   npm run api:generate   refresh openapi/openapi.json and src/api/schema.gen.ts
 *   npm run api:check      fail if either is out of date with the backend (used in CI)
 *
 * The document is read from the backend source (Backend/src/docs/openapi.ts), so the backend's
 * dependencies must be installed (`npm install` in Backend/), but the API doesn't need to run.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import openapiTS, { astToString } from 'openapi-typescript';

const check = process.argv.includes('--check');
/** @param {string} path */
const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const specPath = root('openapi/openapi.json');
const typesPath = root('src/api/schema.gen.ts');
const backendTsx = root('../Backend/node_modules/tsx/dist/cli.mjs');

if (!existsSync(backendTsx)) {
  console.error('Backend dependencies are missing: run `npm install` in Backend/ first.');
  process.exit(1);
}

const spec = execFileSync(process.execPath, [backendTsx, root('scripts/export-openapi.mts')], {
  cwd: root('../Backend'),
  encoding: 'utf8',
});

const header =
  '/**\n' +
  ' * Generated from the backend OpenAPI document by `npm run api:generate`. Do not edit.\n' +
  ' * Use the friendlier aliases in ./types.ts.\n' +
  ' */\n\n';
// Fields with a server-side default are optional to send. (The API only uses defaults on
// request inputs, so this doesn't make any response field optional.)
const ast = await openapiTS(JSON.parse(spec), { defaultNonNullable: false });
const types = header + astToString(ast);

const outputs = [
  { path: specPath, content: spec },
  { path: typesPath, content: types },
];

if (check) {
  const stale = outputs.filter(
    ({ path, content }) => !existsSync(path) || readFileSync(path, 'utf8') !== content,
  );
  if (stale.length) {
    console.error(
      `API types are out of date with the backend: ${stale.map(({ path }) => path).join(', ')}\n` +
        'Run `npm run api:generate` in Frontend/ and commit the result.',
    );
    process.exit(1);
  }
  console.log('API types are up to date with the backend.');
} else {
  for (const { path, content } of outputs) writeFileSync(path, content);
  console.log(`Wrote ${outputs.map(({ path }) => path).join(' and ')}`);
}
