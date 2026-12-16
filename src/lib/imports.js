// Find the local files a source file imports, so the agent can see the real
// APIs it has to call (for example cart.js when the PR only changed discounts.js).

const IMPORT_RE = /(?:require\(\s*|from\s+|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g;
const SOURCE_RE = /\.[cm]?[jt]sx?$/;

/** Normalise "a/b/../c/./d" to "a/c/d". */
function normalise(path) {
  const out = [];
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}

/**
 * Repository paths imported with a relative path by `fromPath`.
 * Bare specifiers ("jest", "@forge/api") are ignored. A path without an
 * extension gets ".js", which is right for plain Node/CommonJS projects.
 */
export function localImports(fromPath, content) {
  const dir = fromPath.includes('/') ? fromPath.slice(0, fromPath.lastIndexOf('/')) : '';
  const found = new Set();
  for (const m of String(content || '').matchAll(IMPORT_RE)) {
    let p = normalise(`${dir}/${m[1]}`);
    if (!SOURCE_RE.test(p)) p = `${p}.js`;
    found.add(p);
  }
  return [...found];
}

export const isSourceFile = (path) =>
  SOURCE_RE.test(path) && !/\.(test|spec)\.[cm]?[jt]sx?$/.test(path) && !/(^|\/)node_modules\//.test(path);
