// Pure helpers: no Forge imports, so they run under `node --test`.

/**
 * Flatten Atlassian Document Format (ADF) into lines of text.
 * Headings become "# text", list items become "- text", so the
 * acceptance-criteria parser can work on plain text either way.
 */
export function adfToLines(node) {
  const lines = [];

  const textOf = (n) => {
    if (!n) return '';
    if (n.type === 'text') return n.text || '';
    if (n.type === 'hardBreak') return '\n';
    if (n.type === 'mention') return n.attrs?.text || '';
    if (n.type === 'inlineCard') return n.attrs?.url || '';
    return (n.content || []).map(textOf).join('');
  };

  const walk = (n) => {
    if (!n) return;
    switch (n.type) {
      case 'heading':
        lines.push(`# ${textOf(n).trim()}`);
        return;
      case 'paragraph':
        for (const l of textOf(n).split('\n')) if (l.trim()) lines.push(l.trim());
        return;
      case 'listItem': {
        // First paragraph is the item text; nested lists are walked separately.
        const [first, ...rest] = n.content || [];
        lines.push(`- ${textOf(first).trim()}`);
        rest.forEach(walk);
        return;
      }
      case 'taskItem':
        lines.push(`- ${textOf(n).trim()}`);
        return;
      default:
        (n.content || []).forEach(walk);
    }
  };

  walk(node);
  return lines;
}

const AC_HEADING = /^#?\s*(acceptance criteria|acceptance|definition of done|ac)\s*:?\s*$/i;
const BULLET = /^\s*(?:[-*•]|\d+[.)]|ac\s*\d+\s*[:.)-])\s*/i;
const GHERKIN = /^\s*(given|when|then|and|but)\b/i;

/**
 * Extract numbered acceptance criteria from a description.
 * Accepts either ADF (Jira Cloud v3) or a plain string.
 *
 * Supported shapes:
 *   ## Acceptance criteria         Acceptance Criteria:
 *   - Cart total includes tax      1. Cart total includes tax
 *   - Empty cart shows message     AC2: Empty cart shows message
 *
 * Gherkin blocks (Given/When/Then) are grouped: each "Given" or "Scenario"
 * starts a new criterion.
 *
 * Returns [{ id: 'AC1', text: '...' }, ...]
 */
export function parseAcceptanceCriteria(description) {
  const lines = typeof description === 'string'
    ? description.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    : adfToLines(description);

  const start = lines.findIndex((l) => AC_HEADING.test(l.replace(/^#+\s*/, '')));
  if (start === -1) return [];

  const items = [];
  let gherkin = null;

  for (const raw of lines.slice(start + 1)) {
    if (raw.startsWith('# ')) break; // next heading ends the section
    const line = raw.replace(BULLET, '').trim();
    if (!line) continue;

    if (/^scenario\b/i.test(line) || /^given\b/i.test(line)) {
      if (gherkin) items.push(gherkin);
      gherkin = line;
      continue;
    }
    if (gherkin && GHERKIN.test(line)) {
      gherkin += ` ${line}`;
      continue;
    }
    if (gherkin) {
      items.push(gherkin);
      gherkin = null;
    }
    items.push(line);
  }
  if (gherkin) items.push(gherkin);

  return items.map((text, i) => ({ id: `AC${i + 1}`, text }));
}

/** The tag every generated test title must carry, e.g. "[SHOP-12 AC2]". */
export function criterionTag(issueKey, acId) {
  return `[${issueKey} ${acId}]`;
}

// Words that name a feeling, not a result a test can check.
const VAGUE = [
  'fast', 'quick', 'quickly', 'slow', 'easy', 'easily', 'simple', 'simply', 'user-friendly', 'user friendly',
  'intuitive', 'nice', 'good', 'better', 'best', 'clean', 'properly', 'correctly', 'appropriate',
  'appropriately', 'reasonable', 'reasonably', 'efficient', 'efficiently', 'seamless', 'seamlessly',
  'robust', 'smooth', 'smoothly', 'gracefully', 'as expected', 'should work', 'works well', 'etc',
  'and so on', 'if possible', 'where applicable', 'secure', 'securely', 'modern', 'responsive',
];
const VAGUE_RE = new RegExp(`(?<![\\w-])(${VAGUE.map((w) => w.replace(/[-\s]/g, '[-\\s]')).join('|')})(?![\\w-])`, 'gi');

/**
 * Cheap, deterministic hints that a criterion cannot be tested as written.
 * The agent adds its own judgment (two behaviours in one line, missing error text, ...).
 * @returns {{id:string, text:string, issues:string[]}[]} only the criteria with issues
 */
export function lintCriteria(criteria) {
  return criteria.map((ac) => {
    const issues = [];
    const vague = [...new Set([...ac.text.matchAll(VAGUE_RE)].map((m) => m[1].toLowerCase()))];
    if (vague.length) issues.push(`vague: "${vague.join('", "')}" has no measurable result`);
    if (ac.text.trim().split(/\s+/).length < 4) issues.push('too short to say what should happen');
    return { ...ac, issues };
  }).filter((ac) => ac.issues.length);
}
