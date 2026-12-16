import fs from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = fs.readdirSync(inDir)[0];

// latin1 keeps every byte 1:1, so non-ASCII UTF-8 bytes pass through untouched
// and all pattern characters are ASCII. Anchored scans replace the first two
// regex passes: the email regex backtracks over every word in the log
// (~72 ms on the practice file), while '@' and '_' anchors jump straight to
// the only positions a match can involve.
// Character flags: 1 = email local-part, 2 = email domain, 4 = letter,
// 8 = key body.
const T = new Uint8Array(256);
for (let c = 48; c <= 57; c++) T[c] = 11;
for (let c = 65; c <= 90; c++) T[c] = 15;
for (let c = 97; c <= 122; c++) T[c] = 15;
T[46] = 3; // .
T[45] = 11; // -
T[95] = 9; // _
T[37] = 1; // %
T[43] = 1; // +

let s = fs.readFileSync(inDir + '/' + name, 'latin1');

// Pass 1: API keys /(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/ anchored at '_'. A key
// match is decided by the prefix before its '_' and the maximal body run
// after it; a failed candidate cannot hide a later key inside its short
// body, so scanning '_' left to right is exact.
{
  const n = s.length;
  const parts = [];
  let last = 0;
  let i = s.indexOf('_');
  while (i >= 0) {
    let start = -1;
    if (s.charCodeAt(i - 1) === 107) { // k
      const c2 = s.charCodeAt(i - 2);
      if (c2 === 115 || c2 === 112) start = i - 2; // sk_ / pk_
      else if (c2 === 102 && s.charCodeAt(i - 3) === 109) start = i - 3; // mfk_
    }
    if (start < last) { i = s.indexOf('_', i + 1); continue; }
    let j = i + 1;
    while (j < n && (T[s.charCodeAt(j)] & 8)) j++;
    if (j - i > 12) {
      parts.push(s.slice(last, start), '[KEY]');
      last = j;
      i = s.indexOf('_', j);
    } else {
      i = s.indexOf('_', i + 1);
    }
  }
  if (last) { parts.push(s.slice(last)); s = parts.join(''); }
}

// Pass 2: emails, anchored at '@'. For a given '@' the regex takes the
// maximal local run ending before it (clipped at the previous match) and,
// in the domain run after it, the rightmost dot followed by at least two
// letters, ending after that letter run. The first '@' that can match is
// the leftmost match, because a local part cannot cross another '@'.
{
  const n = s.length;
  const parts = [];
  let last = 0;
  let a = s.indexOf('@');
  while (a >= 0) {
    let ls = a;
    while (ls > last && (T[s.charCodeAt(ls - 1)] & 1)) ls--;
    let end = -1;
    if (ls < a) {
      let j = a + 1;
      while (j < n && (T[s.charCodeAt(j)] & 2)) j++;
      for (let d = j - 1; d >= a + 2; d--) {
        if (s.charCodeAt(d) === 46) {
          let e = d + 1;
          while (e < n && (T[s.charCodeAt(e)] & 4)) e++;
          if (e - d > 2) { end = e; break; }
        }
      }
    }
    if (end > 0) {
      parts.push(s.slice(last, ls), '[EMAIL]');
      last = end;
      a = s.indexOf('@', end);
    } else {
      a = s.indexOf('@', a + 1);
    }
  }
  if (last) { parts.push(s.slice(last)); s = parts.join(''); }
}

// Pass 3: card numbers (the regex engine scans this faster than a JS loop).
s = s.replace(/\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g, '[CARD]');

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outDir + '/' + name.replace(/\.in$/, '') + '.out', s, 'latin1');
