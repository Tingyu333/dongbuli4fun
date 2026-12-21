// 囝仔・養模擬：幾種玩家各跑幾千場，看結局分布、花多少、拿回多少（node tools/ginna/sim.mjs [場數]）
import { createRequire } from 'node:module';
const R = createRequire(import.meta.url)('../../assets/ginna-rules.js');
const N = Number(process.argv[2]) || 4000;
// 經濟版本：第二個參數，node tools/ginna/sim.mjs 3000 2（2026-12-21 加；不寫是 1）
const ECON = R.setEcon(Number(process.argv[3]) || 1);
const K = ECON === 2 ? 10 : 1;
console.log(`經濟版本 ${ECON}`);
let seed = 1218; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pickR = a => a[Math.floor(rnd() * a.length)];
const ACT_KEYS = Object.keys(R.ACTS);
// 第二版的行程分年齡（第一版沒有 actOpen，全部都開）
const openActs = kid => R.actOpen ? ACT_KEYS.filter(k => R.actOpen(k, kid.age)) : ACT_KEYS;
const sides = e => ['a', 'b', 'c'].filter(k => e[k]);

// 離某個結局還差多少（叛逆上限也算）
const gap = (s, need) => Object.entries(need).reduce((a, [k, v]) => a + (v < 0 ? Math.max(0, s[k] - -v) : Math.max(0, v - s[k])), 0);
function after(kid, fx) { const s = { ...kid.stats }; Object.entries(fx || {}).forEach(([k, v]) => { s[k] = Math.max(0, Math.min(100, s[k] + v)); }); return s; }
// 朝某個結局排行程：選讓差距變最小的；叛逆偏高先壓
function aim(target) {
  return {
    act(kid) {
      const open = openActs(kid);
      if (kid.stats.rebel > 58) { const calm = ['team', 'temple', 'scouts', 'lotus'].filter(k => open.includes(k)); if (calm.length) return kid.stats.body < 60 && calm.includes('team') ? 'team' : calm[calm.length > 1 ? 1 : 0]; }
      let best = 'free', bg = Infinity;
      for (const k of open) { if (k === 'free') continue; const g = gap(after(kid, R.ACTS[k].fx), target.need) + R.ACTS[k].cost / (2000 * K); if (g < bg) { bg = g; best = k; } }
      return best;
    },
    ev(kid, e) { return sides(e).sort((x, y) => gap(after(kid, e[x].fx), target.need) + (e[x].cost || 0) / (4000 * K) - gap(after(kid, e[y].fx), target.need) - (e[y].cost || 0) / (4000 * K))[0]; },
  };
}
// 聰明的人：看個性挑一個最近的菁英；12 歲知道天分再換一次
function smart(tiers, route) {
  let tgt = null;
  const choose = kid => {
    const P = R.PERSONA[kid.persona], T = kid.age >= R.TALENT_AGE ? R.TALENT[kid.talent] : null;
    const score = e => -gap(kid.stats, e.need) + Object.keys(e.need).reduce((a, k) => a + ((P.mul[k] || 1) - 1) * 40 + (T && T.stat === k ? 25 : 0), 0);
    tgt = R.ENDS.filter(e => tiers.includes(e.tier) && e.need && (!route || e.route === route)).sort((a, b) => score(b) - score(a))[0];
  };
  return {
    start(kid) { tgt = null; choose(kid); },
    act(kid) { if (kid.age === R.TALENT_AGE && kid.half === 0) choose(kid); return aim(tgt).act(kid); },
    ev(kid, e) { return aim(tgt).ev(kid, e); },
  };
}
const PLAYERS = {
  '亂玩': { act: k => pickR(openActs(k)), ev: (k, e) => pickR(sides(e)) },
  '全放生': { act: () => 'free', ev: (k, e) => pickR(sides(e)) },
  '只送補習': { act: k => { const o = openActs(k); if (k.stats.rebel > 58 && o.includes('team')) return 'team'; const st = ['tutor', 'cram', 'daycare'].filter(x => o.includes(x)); return st.length ? st[rnd() < .5 ? 0 : st.length - 1] : 'free'; }, ev: () => 'b' },
  '走 8+9 路線': smart([2]),
  '認真拚菁英': smart([3]),
};
for (const [k, v] of Object.entries(R.ROUTES)) PLAYERS['路線・' + v] = smart([3, 2], k);
function play(P) {
  const kid = R.newKid(rnd); P.start && P.start(kid);
  for (kid.age = R.AGE_FROM; kid.age <= R.AGE_TO; kid.age++) {
    for (kid.half = 0; kid.half < 2; kid.half++) R.doAct(kid, P.act(kid), rnd);
    for (let n = rnd() < 0.3 ? 2 : 1; n > 0; n--) { const e = R.pickEvent(kid, rnd); if (e) R.doEvent(kid, e, P.ev(kid, e), rnd); }
  }
  return { kid, ...R.graduate(kid, rnd) };
}
const COVER = {};   // 所有玩法加起來每個結局出現幾次（最後印出來，看有沒有打不到的）
for (const [name, P] of Object.entries(PLAYERS)) {
  const tiers = [0, 0, 0, 0, 0], tnet = [0, 0, 0, 0, 0], ends = {}, avg = {}; let spent = 0, got = 0, net = 0;
  for (let i = 0; i < N; i++) { const r = play(P); tiers[r.tier]++; for (const k in r.kid.stats) avg[k] = (avg[k] || 0) + r.kid.stats[k] / N; ends[r.end.name] = (ends[r.end.name] || 0) + 1; COVER[r.end.id] = (COVER[r.end.id] || 0) + 1; spent += r.kid.spent; got += r.pay + r.kid.earned; net += r.net; tnet[r.tier] += r.net; }
  const pct = x => (x / N * 100).toFixed(0).padStart(3) + '%';
  console.log(`${name.padEnd(9)} 傳說${pct(tiers[4])} 菁英${pct(tiers[3])} 翻身${pct(tiers[2])} 普通${pct(tiers[1])} 複製${pct(tiers[0])}｜花 $${Math.round(spent / N).toLocaleString()}　拿回 $${Math.round(got / N).toLocaleString()}　淨 ${net >= 0 ? '+' : ''}$${Math.round(net / N).toLocaleString()}`);
  console.log('         各層平均淨賺 ' + ['照舊', '平凡', '翻身', '菁英', '傳說'].map((n, i) => tiers[i] ? `${n} ${tnet[i] >= 0 ? '+' : ''}$${Math.round(tnet[i] / tiers[i]).toLocaleString()}` : '').filter(Boolean).join('　'));
  console.log('         平均屬性 ' + Object.entries(avg).map(([k, v]) => `${R.STAT_NAME[k]}${Math.round(v)}`).join(' '));
  console.log('         ' + Object.entries(ends).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${(v / N * 100).toFixed(0)}%`).join('、'));
}
const ALL = R.ENDS.concat(R.RARE), TOT = Object.keys(PLAYERS).length * N;
console.log(`\n結局 ${ALL.length} 種，打得到 ${ALL.filter(e => COVER[e.id]).length} 種`);
console.log('很少（不到千分之一）或沒有：' + ALL.filter(e => (COVER[e.id] || 0) / TOT < 0.001).map(e => `${e.name} ${((COVER[e.id] || 0) / TOT * 1000).toFixed(1)}‰`).join('、'));
