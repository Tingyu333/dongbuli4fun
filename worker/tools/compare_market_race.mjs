// compare_market.mjs 的第二段：很多支手機同時按。舊後端靠排隊，新後端靠版本號和主鍵，這裡看錢會不會多、東西會不會重複
import { clock, db, web, askNew } from './harness.mjs';

export default async ({ ok, people, R, games }) => {
  console.log('');
  const a = people[0], row = id => db.prepare('SELECT * FROM players WHERE line_id = ?').get(id), n = (sql, ...x) => db.prepare(sql).get(...x).n;
  const till = async b => { for (let i = 0; i < 80; i++) { const r = await askNew(b); if (!/在忙/.test(r.error || '')) return r; } throw new Error('一直送不進去'); };
  const times = (k, f) => Promise.all(Array.from({ length: k }, (_, i) => till(f(i)))), won = rs => rs.filter(r => r.result === 'success' && r.done);
  const blank = () => people.forEach(p => db.prepare("UPDATE players SET stock = '{}', stock_open = 0, coin = '{}', coin_open = 0, money = 0 WHERE line_id = ?").run(p.line_id));
  const at = (days, hour) => { clock.now = (Math.floor((clock.now + 8 * 3600e3) / 864e5) + days) * 864e5 + (hour - 8) * 3600e3 + 60e3; };
  blank(); at(1, 12);

  // 股市：錢只夠買 3 次
  const q = await till({ type: 'stockQuote' }), s = q.stocks.find(x => !x.state), cost = Math.round(s.price * 10) + Math.ceil(Math.round(s.price * 10) * 0.01);
  setMoney2(a.line_id, cost * 3 + 5);
  let rs = await times(12, () => ({ type: 'stockTrade', session: a.session, code: s.code, side: 'buy', n: 10, slot: q.slot }));
  ok('錢只夠買 3 次，同時買 12 次，只成 3 次', won(rs).length === 3 && row(a.line_id).money === 5 && JSON.parse(row(a.line_id).stock).h[s.code].n === 30, `剩 $${row(a.line_id).money}`);
  at(1, 12);
  const q2 = await till({ type: 'stockQuote' }), s2 = q2.stocks.find(x => x.code === s.code), was = row(a.line_id).money;
  if (s2.state === 'down') throw new Error('剛好跌停，換一個 SEED 再跑');
  rs = await times(12, () => ({ type: 'stockTrade', session: a.session, code: s.code, side: 'sell', n: 10, slot: q2.slot }));
  const back = Math.round(s2.price * 10) - Math.ceil(Math.round(s2.price * 10) * 0.01);
  ok('有 30 股，同時賣 12 次（每次 10 股），只成 3 次', won(rs).length === 3 && row(a.line_id).money === was + back * 3 && !JSON.parse(row(a.line_id).stock).h[s.code]);

  // 掛單：大家各掛一張會成交的，價格一跳，20 支手機同時打開
  at(1, 12); blank();
  const q3 = await till({ type: 'stockQuote' }), day = Math.floor(q3.slot / 16);
  people.forEach((p, i) => db.prepare('UPDATE players SET stock = ?, stock_open = 1, money = 0 WHERE line_id = ?').run(JSON.stringify({ h: {}, o: [{ id: 'Orace' + i, code: s.code, side: 'buy', n: 10, price: 99999, day, at: clock.now, reserve: 2000000 }], pl: 0, fee: 0, notes: [] }), p.line_id));
  const orders = n('SELECT count(*) n FROM stock_trades'), slots = n('SELECT count(*) n FROM stock_prices');
  clock.now += 3600e3;
  await times(20, i => (i % 2 ? { type: 'stockQuote' } : { type: 'stockMine', session: people[i % people.length].session }));
  ok('價格一跳、20 支手機同時打開：價格只補一格，每張委託只成交一次',
    n('SELECT count(*) n FROM stock_prices') === slots + 1 && n('SELECT count(*) n FROM stock_trades') === orders + people.length && people.every(p => row(p.line_id).money === 2000000 - 999990 - 10000 && JSON.parse(row(p.line_id).stock).h[s.code].n === 10 && !row(p.line_id).stock_open));
  // 好幾天沒人開：分段補
  const last = n('SELECT max(slot) n FROM stock_prices'); clock.now += 9 * 864e5;
  await times(10, () => ({ type: 'stockQuote' }));
  ok('九天沒人開，10 支手機同時打開：中間每一格都補上、沒有跳號', n('SELECT count(*) n FROM stock_prices WHERE slot > ?', last) === R.stockSlotAt(clock.now) - last && n('SELECT max(slot) n FROM stock_prices') === R.stockSlotAt(clock.now), `補了 ${R.stockSlotAt(clock.now) - last} 格`);

  // 紀念幣
  blank(); setMoney2(a.line_id, 35035);
  rs = await times(12, () => ({ type: 'coinOpen', session: a.session, key: 'c1', dir: 'up', lev: 2, margin: 10000, slot: R.coinSlot(clock.now) }));
  ok('錢只夠開 3 張單，同時開 12 次，只成 3 張', won(rs).length === 3 && row(a.line_id).money === 35035 - 3 * 10020 && JSON.parse(row(a.line_id).coin).p.length === 3);
  const id = won(rs)[0].id, m0 = row(a.line_id).money;
  rs = await times(12, () => ({ type: 'coinClose', session: a.session, id }));
  ok('同一張單同時收 12 次，錢只回來一次', won(rs).length === 1 && row(a.line_id).money === m0 + won(rs)[0].back);
  clock.now += 60 * 864e5;
  const booms = n("SELECT count(*) n FROM coin_trades WHERE kind = 'boom'");
  db.prepare('UPDATE players SET coin = ? WHERE line_id = ?').run(JSON.stringify({ h: {}, p: [{ id: 'Pboom', key: 'c2', dir: 'up', lev: 100, m: 1000, n: 100000, ad: 0, e: 1e12, liq: 1e12, at: 0, chk: R.coinIdx(R.COINS[1], clock.now) - 50000, t: 1, f: 1, g: 1 }], pl: 0, fee: 0, notes: [], boom: 0, lost: 0 }), a.line_id);
  await times(12, () => ({ type: 'coinMine', session: a.session }));
  ok('爆倉的單 12 支手機同時打開，只記一次', n("SELECT count(*) n FROM coin_trades WHERE kind = 'boom'") === booms + 1 && JSON.parse(row(a.line_id).coin).boom === 1 && !JSON.parse(row(a.line_id).coin).p.length);

  // 運動：錢只夠押 3 注；比完 20 支手機同時打開，只派一次、官網只爬一次
  db.exec("DELETE FROM bets WHERE status = 'open'");   // 隨機那段沒開完的注：不清的話會在這時候派彩，錢突然變多，下面就不準了
  const g = { id: 'RACE1', no: '1', start: clock.now + 1800e3, venue: '頂樓', home: games[0].home, away: games[0].away, fate: 'final', score: '3:1' };
  games.push(g);
  db.prepare("INSERT INTO sport_matches (id, no, date, time, start_at, home, away, status) VALUES ('RACE1', '1', '2027-01-01', '00:00', ?, ?, ?, 'SCHEDULED')").run(g.start, g.home, g.away);
  db.prepare('UPDATE players SET coin = ? WHERE line_id = ?').run('{}', a.line_id); setMoney2(a.line_id, 3500);
  rs = await times(12, () => ({ type: 'sportBet', session: a.session, match: 'RACE1', kind: 'win', pick: 'home', amount: 1000 }));
  if (!won(rs).length) console.log('    ', rs[0].error);
  ok('錢只夠押 3 注，同時押 12 注，只成 3 注', won(rs).length === 3 && row(a.line_id).money === 500 && n("SELECT count(*) n FROM bets WHERE match_id = 'RACE1'") === 3);
  db.prepare("DELETE FROM kv WHERE key = 'sportTriedAt'").run();
  let crawls = 0; const real = web.tpvl; web.tpvl = () => { crawls++; return real(); };
  clock.now = g.start + 3 * 3600e3;
  await times(20, i => (i % 2 ? { type: 'sportQuote' } : { type: 'sportMine', session: people[i % people.length].session }));
  await till({ type: 'sportQuote' });
  const pay = db.prepare("SELECT sum(payout) n, count(DISTINCT status) k, min(status) s FROM bets WHERE match_id = 'RACE1'").get();
  ok('比完 20 支手機同時打開，獎金只派一次、官網只爬一次', crawls === 1 && pay.s === 'won' && pay.k === 1 && row(a.line_id).money === 500 + pay.n, `爬 ${crawls} 次，派 $${pay.n}`);

  function setMoney2(id2, m) { db.prepare('UPDATE players SET money = ? WHERE line_id = ?').run(m, id2); }
};
