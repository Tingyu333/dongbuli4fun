#!/usr/bin/env node
// 月榜的「月初的底」：從舊後端每天的試算表備份（.xlsx）抓每個人當時的錢包 earned，寫成 earned_base 的 SQL（2026-12-17）
// 只有 2026-12 要用：新後端 12/15 才上線，12/1 的錢包只在雲端硬碟「丼步喱備份」裡；2027-01 起排程會自己抄。
//
// 用法（在 worker/ 裡）：
//   node tools/month_base.mjs data/丼步喱備份-2026-12-01-0300.xlsx 2026-12 data/base-2026-12.sql
//   npx wrangler@4 d1 execute dongbuli --remote --file data/base-2026-12.sql
// 備份檔有電話、Email：放 worker/data/（.gitignore 擋著），不要放進 repo。只讀 Players 分頁的 line_id、earned 兩欄。
// 產出的 SQL 先刪掉這個月的底再整個寫，可以重跑。
import fs from 'node:fs';
import zlib from 'node:zlib';

const [, , IN, MONTH, OUT] = process.argv;
if (!IN || !/^\d{4}-\d{2}$/.test(MONTH || '') || !OUT) {
  console.error('用法：node tools/month_base.mjs <備份.xlsx> <月份 2026-12> <要寫出的 sql>');
  process.exit(1);
}

// ===== 讀 xlsx（就是 zip）：只要幾個檔，自己解，不用裝套件 =====
function unzip(buf) {
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('這不是 xlsx（找不到 zip 的目錄）');
  const n = buf.readUInt16LE(e + 10), files = {};
  let p = buf.readUInt32LE(e + 16);
  for (let i = 0; i < n; i++) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nl);
    files[name] = () => {
      const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28), raw = buf.subarray(start, start + size);
      return (method === 8 ? zlib.inflateRawSync(raw) : raw).toString('utf8');
    };
    p += 46 + nl + xl + cl;
  }
  return files;
}
const unxml = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&amp;/g, '&');
const texts = xml => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t\s*\/>/g)].map(m => unxml(m[1] || '')).join('');

const zip = unzip(fs.readFileSync(IN));
const wb = zip['xl/workbook.xml'](), rels = zip['xl/_rels/workbook.xml.rels']();
const sheetTag = [...wb.matchAll(/<sheet\b[^>]*>/g)].map(m => m[0]).find(t => /name="Players"/.test(t));
if (!sheetTag) throw new Error('備份裡找不到 Players 分頁');
const rid = /r:id="([^"]+)"/.exec(sheetTag)[1];
const target = new RegExp(`<Relationship\\b[^>]*Id="${rid}"[^>]*>`).exec(rels)[0].match(/Target="([^"]+)"/)[1].replace(/^\/?(xl\/)?/, 'xl/');
const shared = zip['xl/sharedStrings.xml'] ? [...zip['xl/sharedStrings.xml']().matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => texts(m[1])) : [];
const col = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
const rows = [...zip[target]().matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)].map(m => {
  const out = [];
  for (const c of m[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const attrs = c[1], body = c[2] || '', ref = /r="([A-Z]+\d+)"/.exec(attrs)?.[1], t = /t="([^"]+)"/.exec(attrs)?.[1];
    if (!ref) continue;
    const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
    out[col(ref)] = t === 's' ? shared[+v] : t === 'inlineStr' ? texts(body) : v == null ? '' : unxml(v);
  }
  return out;
});

// ===== Players：line_id、earned =====
const head = rows[0].map(h => String(h || '').trim()), iId = head.indexOf('line_id'), iE = head.indexOf('earned');
if (iId < 0 || iE < 0) throw new Error('Players 第一列找不到 line_id 或 earned');
const q = s => "'" + String(s).replace(/'/g, "''") + "'";
const sql = [`DELETE FROM earned_base WHERE month = ${q(MONTH)};`];
let people = 0, bad = 0;
for (const r of rows.slice(1)) {
  const id = String(r[iId] || '').replace(/^'/, '').trim();
  if (!id) continue;
  let e;
  try { e = JSON.parse(r[iE] || '{}') || {}; } catch (err) { bad++; continue; }
  const kinds = Object.keys(e).filter(k => /^[a-z]{1,16}$/.test(k) && e[k] && typeof e[k] === 'object');
  if (!kinds.length) continue;
  people++;
  for (const k of kinds) {
    const times = Math.max(0, Math.round(Number(e[k].times) || 0)), total = Math.max(0, Math.round(Number(e[k].total) || 0));
    sql.push(`INSERT INTO earned_base (month, line_id, kind, times, total) VALUES (${q(MONTH)}, ${q(id)}, ${q(k)}, ${times}, ${total});`);
  }
}
fs.writeFileSync(OUT, sql.join('\n') + '\n');
console.log(`寫好 ${OUT}：${people} 個人、${sql.length - 1} 筆底${bad ? `；${bad} 個人的 earned 讀不懂，跳過` : ''}`);
