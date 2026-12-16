// PostToolUse hook (Write | Edit) sobre los archivos que Claude crea o edita:
// 1. Elimina las líneas en blanco del código (respeta strings y template literals).
// 2. Formatea con Prettier.
// 3. Aplica ESLint --fix; si quedan problemas, se los devuelve a Claude (exit 2).
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, relative } from "node:path";
const SCRIPT_EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs"]);
const COMPACT_EXT = new Set([...SCRIPT_EXT, ".css", ".json"]);
const PRETTIER_EXT = new Set([...COMPACT_EXT, ".md"]);
const projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0);
}
const filePath = input?.tool_input?.file_path;
if (!filePath || !existsSync(filePath)) process.exit(0);
const ext = extname(filePath).toLowerCase();
if (!PRETTIER_EXT.has(ext)) process.exit(0);
const rel = relative(projectDir, filePath);
// Fuera del proyecto: no tocar.
if (rel.startsWith("..")) process.exit(0);
// Rangos [inicio, fin) de strings/template literals, donde una línea vacía es contenido.
function protectedRanges(source) {
  if (!SCRIPT_EXT.has(ext)) return [];
  const require = createRequire(`${projectDir}/package.json`);
  const ts = require("typescript");
  const kind =
    ext === ".tsx" || ext === ".jsx" ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(
    filePath,
    source,
    ts.ScriptTarget.Latest,
    true,
    kind,
  );
  const ranges = [];
  const visit = (node) => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateExpression(node)
    ) {
      ranges.push([node.getStart(sf), node.end]);
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return ranges;
}
function removeBlankLines(source) {
  const ranges = protectedRanges(source);
  const inProtected = (pos) => ranges.some(([s, e]) => pos > s && pos < e);
  const lines = source.split(/(?<=\n)/);
  let pos = 0;
  let out = "";
  for (const line of lines) {
    if (line.trim() !== "" || inProtected(pos)) out += line;
    pos += line.length;
  }
  return out;
}
if (COMPACT_EXT.has(ext)) {
  try {
    const original = readFileSync(filePath, "utf8");
    const compact = removeBlankLines(original);
    if (compact !== original) writeFileSync(filePath, compact);
  } catch (err) {
    process.stderr.write(
      `No se pudieron quitar las líneas en blanco de ${rel}: ${err.message}\n`,
    );
  }
}
const run = (args) =>
  spawnSync("npx", ["--no-install", ...args], {
    cwd: projectDir,
    encoding: "utf8",
    shell: true,
  });
const quoted = `"${filePath}"`;
const prettier = run(["prettier", "--write", "--ignore-unknown", quoted]);
if (prettier.status !== 0) {
  process.stderr.write(
    `Prettier falló en ${rel}:\n${prettier.stderr || prettier.stdout}`,
  );
  process.exit(2);
}
if (SCRIPT_EXT.has(ext)) {
  const eslint = run([
    "eslint",
    "--fix",
    "--no-warn-ignored",
    "--max-warnings",
    "0",
    quoted,
  ]);
  if (eslint.status !== 0) {
    process.stderr.write(
      `ESLint encontró problemas en ${rel}; corrígelos siguiendo sus recomendaciones:\n${eslint.stdout}${eslint.stderr}`,
    );
    process.exit(2);
  }
}
process.exit(0);
