/**
 * Prints the backend's OpenAPI document as JSON. Run by generate-api-types.mjs through the
 * backend's own tsx, so it reads the document straight from the Zod schemas in
 * Backend/src without starting the API or needing a database.
 */
const backendDocs = new URL('../../Backend/src/docs/openapi.ts', import.meta.url);
const { openApiDocument } = (await import(backendDocs.href)) as { openApiDocument: unknown };
process.stdout.write(`${JSON.stringify(openApiDocument, null, 2)}\n`);
