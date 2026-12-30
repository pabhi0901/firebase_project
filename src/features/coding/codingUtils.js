export const PLATFORMS = ['LeetCode', 'GFG', 'Codeforces', 'HackerRank', 'Other'];
export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
export const CODING_STATUSES = [
  'To solve',
  'Attempted',
  'Solved',
  'Solved with help',
  'Needs revision',
];

export function detectPlatformFromUrl(url = '') {
  const u = url.toLowerCase();
  if (u.includes('leetcode.com')) return 'LeetCode';
  if (u.includes('geeksforgeeks.org')) return 'GFG';
  if (u.includes('codeforces.com')) return 'Codeforces';
  if (u.includes('hackerrank.com')) return 'HackerRank';
  return 'Other';
}

export function normalizeLink(url = '') {
  return url.trim().replace(/\/+$/, '').toLowerCase();
}

export function extractLeetCodeSlug(url = '') {
  const match = String(url).match(/leetcode\.com\/problems\/([a-z0-9-]+)/i);
  return match ? match[1].toLowerCase() : '';
}

/**
 * Determines whether a coding question is due for revision on targetDateKey
 * based on its revisionDate and optional recurring revisionSchedule.
 */
export function isCodingRevisionDue(q, targetDateKey) {
  if (!q || q.deleted) return false;
  // Only hide for targetDateKey if it was actually marked Revised on targetDateKey
  const revisedOnTarget = (q.revisionHistory || []).some((r) => r.date === targetDateKey);
  if (revisedOnTarget) return false;

  const sched = q.revisionSchedule || {};
  const freq = sched.frequency || 'once';
  if (sched.endDate && targetDateKey > sched.endDate) return false;

  if (freq === 'once') {
    return Boolean(q.revisionDate && q.revisionDate <= targetDateKey);
  }

  const start = q.revisionDate || q.createdAt || targetDateKey;
  if (targetDateKey < start) return false;

  if (freq === 'daily') return true;
  if (freq === 'weekly') {
    const day = new Date(`${targetDateKey}T00:00:00`).getDay();
    return Array.isArray(sched.weekdays) && sched.weekdays.includes(day);
  }
  if (freq === 'monthly') {
    const dom = Number(targetDateKey.slice(8, 10));
    const anchorDom = Number(start.slice(8, 10));
    return dom === anchorDom;
  }
  if (freq === 'every_n') {
    const n = Math.max(1, Number(sched.everyN) || 3);
    const a = new Date(`${start}T00:00:00`);
    const b = new Date(`${targetDateKey}T00:00:00`);
    const diff = Math.round((b - a) / 86400000);
    return diff >= 0 && diff % n === 0;
  }
  return false;
}

const KEYWORDS = new Set([
  'function', 'const', 'let', 'var', 'return', 'if', 'else', 'for', 'while',
  'class', 'def', 'import', 'from', 'int', 'long', 'void', 'bool', 'boolean',
  'true', 'false', 'null', 'None', 'public', 'private', 'static', 'new', 'break',
  'continue', 'switch', 'case', 'in', 'of', 'async', 'await', 'try', 'catch',
]);

/**
 * Lightweight token-based syntax highlighter returning { text, className } tokens.
 */
export function highlightCodeLines(code = '') {
  return code.split('\n').map((line) => {
    const tokens = line.split(/(\s+|[(){}[\].,:;+\-*/=<>!&|]+|"[^"]*"|'[^']*'|`[^`]*`|\/\/.*|#.*)/g);
    return tokens.filter(Boolean).map((tok) => {
      if (tok.startsWith('//') || tok.startsWith('#')) {
        return { text: tok, className: 'text-emerald-400/75 italic' };
      }
      if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`')) {
        return { text: tok, className: 'text-amber-300' };
      }
      if (/^\d+$/.test(tok)) {
        return { text: tok, className: 'text-purple-300' };
      }
      if (KEYWORDS.has(tok)) {
        return { text: tok, className: 'text-[#ea7b58] font-semibold' };
      }
      return { text: tok, className: '' };
    });
  });
}
