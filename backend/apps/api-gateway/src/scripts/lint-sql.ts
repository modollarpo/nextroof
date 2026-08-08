/**
 * NextRoof — SQL schema-conformance linter (DB-free).
 *
 * Catches the snake_case-crash bug class at CI time instead of runtime:
 *   1. `alias.snake_col` → camelCase columns (e.g. `c.geo_point` → `"geoPoint"`)
 *   2. unquoted camelCase identifiers that Postgres silently folds to
 *      lowercase (`WHERE isActive` → `isactive` → column not found)
 *   3. stale references to columns that no longer exist in the schema
 *
 * The canonical schema is derived from the TypeORM migration files (the
 * source of truth) plus the TypeORM entities as a fallback — no database
 * connection required, so it runs anywhere CI runs.
 *
 * Usage:
 *   npx ts-node apps/api-gateway/src/scripts/lint-sql.ts [dir] [--migrations DIR] [--entities DIR]
 *   npm run lint:sql
 */
import * as fs from 'fs';
import * as path from 'path';

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────

type Schema = Map<string, Set<string>>; // "schema.table" -> exact-case column names
type BareIndex = Map<string, string[]>;  // "table" -> ["schema.table", ...]

interface Violation {
  kind: 'missing-quote' | 'snake-ref' | 'column-not-found';
  identifier: string;
  table?: string;
  detail: string;
  fix?: string;
}

// ─────────────────────────────────────────────────────────────
// Schema loading (from migrations + entities, no DB)
// ─────────────────────────────────────────────────────────────

function normalizeIdent(raw: string): string {
  return raw.replace(/^"|"$/g, '');
}

function splitTopLevelParens(body: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of body) {
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur);
  return parts;
}

function parseCreateTable(sql: string, schema: Schema, bare: BareIndex): void {
  const m = sql.match(
    /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?((?:"?[a-zA-Z_][\w]*"?)(?:\s*\.\s*(?:"?[a-zA-Z_][\w]*"?))?)\s*\(/i,
  );
  if (!m) return;

  const tableKey = m[1].split('.').map(normalizeIdent).join('.');
  const parenStart = sql.indexOf('(', m.index + m[0].length - 1);
  if (parenStart < 0) return;

  let depth = 0;
  let end = parenStart;
  for (; end < sql.length; end++) {
    const ch = sql[end];
    if (ch === '(') depth++;
    else if (ch === ')') { depth--; if (depth === 0) break; }
  }
  const body = sql.slice(parenStart + 1, end);
  const cols = new Set<string>();
  const constraintKeywords = new Set([
    'constraint', 'primary', 'unique', 'check', 'foreign', 'references', 'exclude',
  ]);

  for (const seg of splitTopLevelParens(body)) {
    const first = seg.match(/^\s*"?([a-zA-Z_][\w]*)"?/);
    if (!first) continue;
    const tok = first[1];
    if (constraintKeywords.has(tok.toLowerCase())) continue;
    cols.add(normalizeIdent(tok));
  }

  if (cols.size) registerTable(schema, bare, tableKey, cols);
}

function parseAlterAddColumn(sql: string, schema: Schema, bare: BareIndex): void {
  const re = /ALTER\s+TABLE\s+((?:"?[a-zA-Z_][\w]*"?)(?:\s*\.\s*(?:"?[a-zA-Z_][\w]*"?))?)\s+ADD\s+(?:COLUMN\s+)?(?:IF\s+NOT\s+EXISTS\s+)?("?[a-zA-Z_][\w]*"?)/gi;
  let m: RegExpExecArray | null;
  const constraintKeywords = new Set([
    'constraint', 'primary', 'unique', 'check', 'foreign', 'references', 'exclude',
  ]);
  while ((m = re.exec(sql))) {
    const tableKey = m[1].split('.').map(normalizeIdent).join('.');
    const rawCol = m[2];
    const bareTok = rawCol.replace(/"/g, '');
    if (constraintKeywords.has(bareTok.toLowerCase())) continue; // ADD CONSTRAINT/UNIQUE/PRIMARY …
    const col = normalizeIdent(rawCol);
    const cols = schema.get(tableKey);
    if (cols) {
      cols.add(col);
    } else {
      registerTable(schema, bare, tableKey, new Set([col]));
    }
  }
}

function registerTable(schema: Schema, bare: BareIndex, tableKey: string, cols: Set<string>): void {
  schema.set(tableKey, cols);
  const bareName = tableKey.split('.').pop()!;
  if (!bare.has(bareName)) bare.set(bareName, []);
  if (!bare.get(bareName)!.includes(tableKey)) bare.get(bareName)!.push(tableKey);
}

function extractSqlFromTs(content: string): string[] {
  const out: string[] = [];
  const backtick = /`([^`\\]|\\.)*`/g;
  let m: RegExpExecArray | null;
  while ((m = backtick.exec(content))) {
    const sql = m[0].slice(1, -1);
    if (/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|WITH|DROP|TRUNCATE|GRANT|REVOKE|BEGIN|COMMIT|ROLLBACK|EXPLAIN|COPY|SET|SELECT)/is.test(sql)) {
      out.push(sql);
    }
  }
  const inline = /\.query\(\s*["']([^"']{30,})["']/g;
  while ((m = inline.exec(content))) {
    const sql = m[1];
    if (/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|WITH)/is.test(sql)) out.push(sql);
  }
  return out;
}

export function loadSchema(migrationsDir: string, entitiesDirs: string[]): { schema: Schema; bare: BareIndex } {
  const schema: Schema = new Map();
  const bare: BareIndex = new Map();

  // 1) Migrations are the canonical DDL
  const migFiles: string[] = [];
  collectFiles(migrationsDir, /\.ts$/, migFiles);
  for (const file of migFiles) {
    const content = fs.readFileSync(file, 'utf8');
    for (const sql of extractSqlFromTs(content)) {
      parseCreateTable(sql, schema, bare);
      parseAlterAddColumn(sql, schema, bare);
    }
  }

  // 2) Entities fill gaps (tables declared in code, not yet in migrations)
  const entityFiles: string[] = [];
  for (const dir of entitiesDirs) collectFiles(dir, /\.(ts)$/, entityFiles);
  for (const file of entityFiles) {
    const content = fs.readFileSync(file, 'utf8');
    parseEntityDecorators(content, schema, bare);
  }

  return { schema, bare };
}

function collectFiles(dir: string, re: RegExp, acc: string[]): void {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, re, acc);
    } else if (re.test(entry.name)) {
      acc.push(full);
    }
  }
}

function parseEntityDecorators(content: string, schema: Schema, bare: BareIndex): void {
  const entityRe = /@Entity\(\{[\s\S]*?schema:\s*'([^']+)'[\s\S]*?name:\s*'([^']+)'[\s\S]*?\}\)\s*(?:@\w+(?:\([^)]*\))?\s*)*export\s+class\s+\w+\s*\{([\s\S]*?)\n\}/g;
  let m: RegExpExecArray | null;
  while ((m = entityRe.exec(content))) {
    const tableKey = `${m[1]}.${m[2]}`;
    const body = m[3];
    const cols = new Set<string>();

    for (const rawLine of body.split('\n')) {
      let line = rawLine;
      let prev = '';
      while (prev !== line) {
        prev = line;
        line = line.replace(/^\s*@\w+(?:\([^)]*\))?\s*/, '');
      }
      const pm = line.match(/^\s*([a-zA-Z_][\w]*)\s*:\s*(?!\()/);
      if (pm) cols.add(pm[1]);
    }

    // Column name overrides / join columns
    const nameRe = /@(?:Column|JoinColumn)\(\s*\{[^}]*name:\s*'([^']+)'/g;
    let nm: RegExpExecArray | null;
    while ((nm = nameRe.exec(body))) cols.add(nm[1]);

    // Entities are a fallback: merge columns into the migration-derived
    // schema rather than overwriting it (migrations are the source of truth).
    const existing = schema.get(tableKey);
    if (existing) {
      for (const c of cols) existing.add(c);
    } else if (cols.size) {
      registerTable(schema, bare, tableKey, cols);
    }
  }
}

// Normalize an identifier for fuzzy matching: strip underscores and case.
function norm(id: string): string {
  return id.toLowerCase().replace(/_/g, '');
}

function fuzzyMatch(columns: Set<string>, id: string): string | undefined {
  const target = norm(id);
  return [...columns].find(c => norm(c) === target);
}

// ─────────────────────────────────────────────────────────────
// SQL linting
// ─────────────────────────────────────────────────────────────

function lineFor(content: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < content.length; i++) {
    if (content[i] === '\n') line++;
  }
  return line;
}

interface TableRef {
  key: string;        // normalized "schema.table" or bare name
  alias?: string;
  qualified: boolean; // referenced with explicit schema prefix (schema.table)
}

function parseTables(sql: string): { aliases: Map<string, { key: string; qualified: boolean }>; tables: TableRef[] } {
  const aliases = new Map<string, { key: string; qualified: boolean }>();
  const tables: TableRef[] = [];

  const re = /(?:FROM|JOIN|UPDATE|INTO)\s+((?:"?[a-zA-Z_][\w]*"?)(?:\s*\.\s*(?:"?[a-zA-Z_][\w]*"?))?)(?:\s+(?:AS\s+)?("?[a-zA-Z_][\w]*"?))?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sql))) {
    const raw = m[1];
    if (/^\(/.test(raw)) continue;
    const parts = raw.split('.').map(normalizeIdent);
    const key = parts.join('.');
    const qualified = parts.length === 2;
    tables.push({ key, qualified });
    const alias = m[2] ? normalizeIdent(m[2]) : parts[parts.length - 1];
    aliases.set(alias, { key, qualified });
  }

  // Also handle comma-separated FROM lists
  const commaRe = /FROM\s+((?:"?[a-zA-Z_][\w]*"?)(?:\s*\.\s*(?:"?[a-zA-Z_][\w]*"?))?)\s*,\s*((?:"?[a-zA-Z_][\w]*"?)(?:\s*\.\s*(?:"?[a-zA-Z_][\w]*"?))?)/gi;
  while ((m = commaRe.exec(sql))) {
    for (const g of [m[1], m[2]]) {
      const parts = g.split('.').map(normalizeIdent);
      const key = parts.join('.');
      const qualified = parts.length === 2;
      if (!tables.some(t => t.key === key)) {
        tables.push({ key, qualified });
        aliases.set(parts[parts.length - 1], { key, qualified });
      }
    }
  }

  return { aliases, tables };
}

function collectAliases(sql: string): Set<string> {
  const aliases = new Set<string>();
  const re = /\bAS\s+([a-zA-Z_][\w]*)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sql))) aliases.add(m[1]);
  return aliases;
}

function resolveColumns(schema: Schema, bare: BareIndex, tableRef: string): Set<string> | null {
  const exact = schema.get(tableRef);
  if (exact) return exact;
  const bareName = tableRef.split('.').pop()!;
  const candidates = bare.get(bareName);
  if (candidates && candidates.length === 1) return schema.get(candidates[0]) ?? null;
  return null;
}

function lintSql(
  sql: string,
  schema: Schema,
  bare: BareIndex,
): Violation[] {
  const { aliases, tables } = parseTables(sql);
  const selectAliases = collectAliases(sql);
  const unionCols = new Set<string>();
  for (const t of tables) {
    const cols = resolveColumns(schema, bare, t.key);
    if (cols) for (const c of cols) unionCols.add(c);
  }

  const violations: Violation[] = [];
  const seen = new Set<string>();

  const add = (v: Violation) => {
    const sig = `${v.kind}:${v.identifier}@${v.table ?? ''}`;
    if (!seen.has(sig)) {
      seen.add(sig);
      violations.push(v);
    }
  };

  // Schema names, so `schema.table` references are not mistaken for
  // `alias.column` references (e.g. `FROM contractors.contractors c`).
  const knownSchemas = new Set<string>();
  for (const key of schema.keys()) {
    const parts = key.split('.');
    if (parts.length === 2) knownSchemas.add(parts[0]);
  }

  // 1) Qualified references: alias.column
  const qualRe = /([a-zA-Z_][\w]*)\.("([^"]+)"|([a-zA-Z_][\w]*))/g;
  let m: RegExpExecArray | null;
  while ((m = qualRe.exec(sql))) {
    const alias = m[1];
    const quoted = !!m[3];
    const column = quoted ? m[3] : m[4];

    if (knownSchemas.has(alias)) continue; // schema.table, not alias.column

    const aliasInfo = aliases.get(alias);
    if (!aliasInfo) continue; // unresolved alias (CTE / subquery) — cannot verify
    const tableKey = aliasInfo.key;
    const cols = resolveColumns(schema, bare, tableKey);
    if (!cols) continue; // table not in schema — cannot verify

    if (quoted) {
      if (!cols.has(column)) {
        add({
          kind: 'column-not-found',
          identifier: column,
          table: tableKey,
          detail: `Quoted column "${column}" does not exist on ${tableKey}.`,
        });
      }
      continue;
    }

    if (cols.has(column)) continue; // exact lowercase match is safe

    // Fuzzy match → camelCase column that unquoted refs would fold away from
    const folded = fuzzyMatch(cols, column);
    if (folded) {
      add({
        kind: 'snake-ref',
        identifier: `${alias}.${column}`,
        table: tableKey,
        detail: `Reference "${alias}.${column}" does not match "${folded}" on ${tableKey}. Unquoted identifiers fold to lowercase in Postgres.`,
        fix: `${alias}."${folded}"`,
      });
    } else {
      add({
        kind: 'column-not-found',
        identifier: `${alias}.${column}`,
        table: tableKey,
        detail: `Column "${column}" not found on ${tableKey}.`,
      });
    }
  }

  // 2) Unquoted camelCase standalone identifiers (would fold to lowercase).
  //    Operate on a sanitized copy: strip ${...} JS interpolations, quoted
  //    identifiers, and qualified refs so we only examine unquoted, unqualified
  //    SQL tokens (JS variables inside template interpolation are NOT SQL).
  const sanitized = sql
    .replace(/\$\{[^}]*\}/g, ' ')
    .replace(/"[^"]+"/g, '""')
    .replace(/[a-zA-Z_][\w]*\.[a-zA-Z_][\w]*/g, ' ');

  const camelRe = /\b([a-zA-Z][a-zA-Z0-9_]*[A-Z][a-zA-Z0-9_]*)\b/g;
  let cm: RegExpExecArray | null;
  const alreadyChecked = new Set<string>();
  while ((cm = camelRe.exec(sanitized))) {
    const id = cm[1];
    if (!/[a-z]/.test(id) || !/[A-Z]/.test(id)) continue; // skip all-upper keywords
    if (selectAliases.has(id)) continue;
    if (alreadyChecked.has(id)) continue;
    alreadyChecked.add(id);
    if (unionCols.has(id)) {
      add({
        kind: 'missing-quote',
        identifier: id,
        detail: `Identifier "${id}" must be double-quoted — Postgres folds unquoted identifiers to lowercase ("${id.toLowerCase()}").`,
        fix: `"${id}"`,
      });
    }
  }

  // 3) Standalone snake_case identifiers that match a camelCase column case-insensitively
  const snakeRe = /\b([a-z][a-z0-9]*_[a-z0-9_]+)\b/g;
  let sm: RegExpExecArray | null;
  const checkedSnake = new Set<string>();
  while ((sm = snakeRe.exec(sanitized))) {
    const id = sm[1];
    if (selectAliases.has(id)) continue;
    if (checkedSnake.has(id)) continue;
    checkedSnake.add(id);
    const folded = fuzzyMatch(unionCols, id);
    if (folded && !unionCols.has(id)) {
      add({
        kind: 'snake-ref',
        identifier: id,
        detail: `Identifier "${id}" likely refers to camelCase column "${folded}" which unquoted references would miss.`,
        fix: `"${folded}"`,
      });
    }
  }

  return violations;
}

// ─────────────────────────────────────────────────────────────
// Safe auto-fix (--fix)
// ─────────────────────────────────────────────────────────────

interface SqlSegment { sql: string; start: number; end: number; raw: string; }

function collectSqlSegments(content: string): SqlSegment[] {
  const segs: SqlSegment[] = [];
  const backtick = /`([^`\\]|\\.)*`/g;
  let m: RegExpExecArray | null;
  while ((m = backtick.exec(content))) {
    const raw = m[0];
    const sql = raw.slice(1, -1);
    if (/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|WITH|DROP|TRUNCATE|GRANT|REVOKE|BEGIN|COMMIT|ROLLBACK|EXPLAIN|COPY|SET)/is.test(sql)) {
      segs.push({ sql, start: m.index, end: m.index + raw.length, raw });
    }
  }
  const inline = /\.query\(\s*["']([^"']{30,})["']/g;
  while ((m = inline.exec(content))) {
    const raw = m[1];
    if (/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|WITH)/is.test(raw)) {
      const innerStart = m.index + m[0].indexOf(raw);
      segs.push({ sql: raw, start: innerStart, end: innerStart + raw.length, raw });
    }
  }
  return segs;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Compute the safe replacement map for a single SQL string.
 * Only deterministic fixes are emitted:
 *  - `alias.snake_col` → `alias."camelCol"` when the alias resolves to a
 *    schema-qualified (canonical) table;
 *  - unquoted camelCase / snake_case identifiers → quoted camelCase, but
 *    only when every table in the query is schema-qualified (so legacy
 *    bare-table queries are never touched).
 */
function fixMap(sql: string, schema: Schema, bare: BareIndex): Map<string, string> {
  const fixes = new Map<string, string>();
  const { aliases, tables } = parseTables(sql);
  const violations = lintSql(sql, schema, bare);
  const allQualified = tables.length > 0 && tables.every(t => t.qualified);

  for (const v of violations) {
    if (!v.fix) continue;
    if (v.kind === 'snake-ref' && v.identifier.includes('.')) {
      const alias = v.identifier.split('.')[0];
      const aliasInfo = aliases.get(alias);
      // Safe when the table is schema-qualified OR resolves unambiguously to
      // a single canonical table via the bare index (e.g. `media` → crm.media).
      const safe = !!aliasInfo && (aliasInfo.qualified || !!resolveColumns(schema, bare, aliasInfo.key));
      if (safe) fixes.set(v.identifier, v.fix);
    } else if (allQualified && (v.kind === 'missing-quote' || v.kind === 'snake-ref')) {
      fixes.set(v.identifier, v.fix);
    }
  }
  return fixes;
}

function applyFixes(sql: string, fixes: Map<string, string>): string {
  // Mask ${...} JS expressions so identifier rewrites never touch them.
  const interps: string[] = [];
  const masked = sql.replace(/\$\{[^}]*\}/g, m => {
    interps.push(m);
    return `\u0000${interps.length - 1}\u0000`;
  });
  let out = masked;
  for (const [id, fix] of fixes) {
    out = out.replace(new RegExp(`\\b${escapeRegex(id)}\\b`, 'g'), fix);
  }
  return out.replace(/\u0000(\d+)\u0000/g, (_, i: string) => interps[+i]);
}

function fixFile(content: string, schema: Schema, bare: BareIndex): { content: string; fixed: number } {
  const segments = collectSqlSegments(content);
  const edits: Array<{ start: number; end: number; text: string }> = [];
  for (const seg of segments) {
    const fixes = fixMap(seg.sql, schema, bare);
    if (!fixes.size) continue;
    const newSql = applyFixes(seg.sql, fixes);
    if (newSql === seg.sql) continue;
    edits.push({ start: seg.start, end: seg.end, text: seg.raw.replace(seg.sql, newSql) });
  }
  if (!edits.length) return { content, fixed: 0 };

  let result = content;
  for (const e of [...edits].sort((a, b) => b.start - a.start)) {
    result = result.slice(0, e.start) + e.text + result.slice(e.end);
  }
  return { content: result, fixed: edits.length };
}

// ─────────────────────────────────────────────────────────────
// Runner
// ─────────────────────────────────────────────────────────────

function usage(): void {
  console.log(`Usage: ts-node apps/api-gateway/src/scripts/lint-sql.ts [dir]
  dir         source tree to lint (default: apps/api-gateway/src)
Options:
  --migrations DIR   migrations directory (default: <dir>/migrations)
  --entities  DIR    entities directory (repeatable, default: <dir>)
  --ignore-file GLOB  skip files matching glob (repeatable)
  --fix              apply safe mechanical renames (unquoted/snake_case → quoted camelCase)`);
}

function globToRe(glob: string): RegExp {
  const escaped = glob
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '__DOUBLE__')
    .replace(/\*/g, '[^/\\\\]*')
    .replace(/__DOUBLE__/g, '.*');
  return new RegExp(`^${escaped}$`);
}

function matchesAny(file: string, globs: string[]): boolean {
  const rel = file.replace(/\\/g, '/');
  return globs.some(g => globToRe(g.replace(/\\/g, '/')).test(rel));
}

// Known legacy / pre-canonical-schema files. These modules are NOT registered
// in app.module.ts (they are not part of the Nest module graph, i.e. dead
// code) and query tables/columns that predate the SchemaReconcile migration
// (public.jobs, public.contractors, crm.tenants, kiki.maintenance_requests,
// snake_case columns, etc.). They will be either deleted or migrated to the
// canonical `contractors.*`/`tenancy.*`/`crm.*` schemas separately; linting
// them would produce a wall of noise against tables that no longer exist
// canonically. Keep the list here so the CI gate stays green for active code.
const DEFAULT_IGNORES: string[] = [
  '**/kiki/kiki.service.ts',
  '**/gdpr.service.ts',
  '**/deposit-protection/deposit-protection.service.ts',
  '**/kiki-chat/kiki-chat.service.ts',
  '**/rent-collection/rent-collection.service.ts',
  '**/right-to-rent/right-to-rent.service.ts',
  '**/tenant-experience/tenant-experience.service.ts',
  '**/referral-program/referral-program.service.ts',
  '**/insurance-marketplace/insurance-marketplace.service.ts',
  '**/workflow-builder/workflow-builder.service.ts',
];

function main(): void {
  const argv = process.argv.slice(2);
  const readFlag = (name: string): string | null => {
    const i = argv.indexOf(name);
    return i >= 0 && i + 1 < argv.length ? argv[i + 1] : null;
  };
  const collectFlag = (name: string): string[] => {
    const out: string[] = [];
    for (let i = 0; i < argv.length - 1; i++) {
      if (argv[i] === name) out.push(argv[i + 1]);
    }
    return out;
  };

  if (argv.includes('--help') || argv.includes('-h')) {
    usage();
    process.exit(0);
  }

  const fixMode = argv.includes('--fix');
  const targetDir = path.resolve(argv.find(a => !a.startsWith('--')) ?? 'apps/api-gateway/src');
  const migrationsDir = readFlag('--migrations') ? path.resolve(readFlag('--migrations')!) : path.join(targetDir, 'migrations');
  const entitiesDirsRaw = collectFlag('--entities');
  const entitiesDirs = entitiesDirsRaw.length
    ? entitiesDirsRaw.map(d => path.resolve(d))
    : [targetDir];
  const ignoreGlobs = [...DEFAULT_IGNORES, ...collectFlag('--ignore-file')];

  const { schema, bare } = loadSchema(migrationsDir, entitiesDirs);
  console.log(`[lint-sql] Loaded ${schema.size} tables from schema.`);

  const files: string[] = [];
  collectFiles(targetDir, /\.ts$/, files);
  const lintable = files.filter(f =>
    !/\.(spec|test)\.ts$/.test(f) &&
    !f.includes(`${path.sep}migrations${path.sep}`) &&
    !matchesAny(f, ignoreGlobs),
  );
  if (ignoreGlobs.length) {
    const ignored = files.filter(f => matchesAny(f, ignoreGlobs));
    if (ignored.length) {
      console.log(`[lint-sql] Ignoring ${ignored.length} legacy file(s):`);
      for (const f of ignored) console.log(`  - ${path.relative(process.cwd(), f)}`);
    }
  }

  if (fixMode) {
    let totalFixed = 0;
    let fixedFiles = 0;
    for (const file of lintable) {
      const content = fs.readFileSync(file, 'utf8');
      const res = fixFile(content, schema, bare);
      if (res.fixed) {
        fs.writeFileSync(file, res.content);
        totalFixed += res.fixed;
        fixedFiles++;
      }
    }
    console.log(`[lint-sql] --fix applied ${totalFixed} fix(es) across ${fixedFiles} file(s).`);
    if (!totalFixed) console.log('[lint-sql] ✓ Nothing to fix.');
  }

  let totalViolations = 0;
  let totalFiles = 0;
  const report: Array<{ file: string; line: number; sql: string; violations: Violation[] }> = [];

  for (const file of lintable) {
    const content = fs.readFileSync(file, 'utf8');
    const sqls = extractSqlFromTs(content);
    if (!sqls.length) continue;

    const fileReport: Array<{ line: number; sql: string; violations: Violation[] }> = [];
    for (const sql of sqls) {
      const violations = lintSql(sql, schema, bare);
      if (violations.length) {
        const idx = content.indexOf(sql);
        fileReport.push({
          line: lineFor(content, idx),
          sql: sql.split('\n')[0].trim().slice(0, 90),
          violations,
        });
      }
    }

    if (fileReport.length) {
      totalFiles++;
      for (const r of fileReport) {
        totalViolations += r.violations.length;
        report.push({ file, ...r });
      }
    }
  }

  if (!report.length) {
    console.log('[lint-sql] ✓ No SQL schema-conformance violations found.');
    process.exit(0);
  }

  for (const r of report) {
    console.log(`\n${path.relative(process.cwd(), r.file)}:${r.line}`);
    console.log(`  SQL: ${r.sql}`);
    for (const v of r.violations) {
      console.log(`  ✖ [${v.kind}] ${v.detail}${v.fix ? ` → replace with ${v.fix}` : ''}`);
    }
  }

  console.log(`\n[lint-sql] ✖ ${totalViolations} violation(s) across ${totalFiles} file(s).`);
  process.exit(1);
}

if (require.main === module) {
  main();
}
