/* ---------- 月間リザルト：1ヶ月の記録をストーリー形式で褒めたたえる ----------
   ページは全部まとめて描いておき、切り替えはクラスの付け替えだけ（画面全体を描き直さない） */

// ボディビルの掛け声
const KAKEGOE = [
  'よっ！ナイスバルク！', 'キレてる！キレてるよ！', '肩メロン！', '肩にジープ乗せてんのかい！',
  '大胸筋が歩いてる！', '背中に鬼の顔！', '腹筋板チョコ！', '腹筋6LDKかい！', '二頭がチョモランマ！',
  '冷蔵庫かい！', '仕上がってるよ！', 'デカい！', '脚が丸太！', '広背筋で空も飛べそう！', '血管が地図みたい！',
];
const KAKEGOE_ROBOT = ['すばらしい記録です。', 'よい1ヶ月でした。', '継続を確認しました。', '成長しています。'];

const RECAP_LINES = {
  intro: { trainer: '先輩！{m}月の結果発表ですよ！', meal: 'ふふ、1ヶ月よくがんばったわね♡' },
  weightUp: { trainer: '体がひと回り大きくなってますよ先輩！', meal: '順調に大きくなってるわね♡ ちゃんと食べた証拠よ' },
  weightKeep: { trainer: '体重キープ！ 安定感ありますね！', meal: 'ぶれないのは、毎日ちゃんと量ってるからよ♡' },
  weightDown: { trainer: '引き締まってきてますよ先輩！', meal: '数字は落ちても、続けたことがいちばん大事よ♡' },
  train: { trainer: 'こんなに持ち上げたんですよ！ 先輩すごすぎます！', meal: 'ジムに通い続けたの、ちゃんと見てたわよ♡' },
  growth: { trainer: '記録、ちゃんと伸びてます！ 私の指導のおかげですね♪', meal: '伸びた分だけ、体も応えてくれてるわ♡' },
  growthNone: { trainer: '同じ重さを守れたのも立派な成果です！', meal: '土台づくりの1ヶ月だったわね♡' },
  streak: { trainer: 'この連続記録、なかなか出せませんよ！', meal: '毎日コツコツ…お姉さん、胸がいっぱいよ♡' },
  final: { trainer: '{n}月も一緒に仕上げていきましょ、先輩！', meal: '来月も、ずっと見守ってるからね♡' },
};

const monthOf = (k) => k.slice(0, 7);
const prevMonth = (ym) => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
const monthNum = (ym) => Number(ym.slice(5, 7));
function monthRange(ym) {
  const [y, m] = ym.split('-').map(Number);
  const first = `${ym}-01`;
  const last = `${ym}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
  return { first, last, end: last < today() ? last : today(), days: new Date(y, m, 0).getDate() };
}
function longestRun(keys, has) {
  let best = 0, cur = 0;
  keys.forEach((k) => { cur = has(k) ? cur + 1 : 0; best = Math.max(best, cur); });
  return best;
}
// その月にあった記録を集める
function monthStats(ym) {
  const r = monthRange(ym);
  const keys = [];
  for (let k = r.first; k <= r.end; k = addDays(k, 1)) keys.push(k);
  const pts = keys.filter((k) => S.weights[k] != null).map((k) => ({ k, kg: S.weights[k] }));
  const avgOf = (arr) => (arr.length ? arr.reduce((a, p) => a + p.kg, 0) / arr.length : null);
  const wStart = avgOf(pts.slice(0, Math.min(7, pts.length)));
  const wEnd = avgOf(pts.slice(-Math.min(7, pts.length)));
  const ws = S.workouts.filter((w) => w.date >= r.first && w.date <= r.end);
  let volume = 0, sets = 0;
  const firstW = {}, lastW = {};
  ws.forEach((w) => w.exercises.forEach((ex) => {
    const e = EXERCISES[ex.exId];
    if (!e) return;
    const done = ex.sets.filter((s) => s.done);
    sets += done.length;
    if (!isSec(ex.exId)) done.forEach((s) => { volume += (e.kind === 'bodyweight' ? bodyKg() + (setW(ex, s) || 0) : setW(ex, s) || 0) * s.reps; });
    if (e.kind === 'bodyweight' || !done.length) return;
    const top = Math.max(...done.map((s) => setW(ex, s) || 0));
    if (firstW[ex.exId] == null) firstW[ex.exId] = top;
    lastW[ex.exId] = top;
  }));
  const growth = Object.keys(lastW).map((id) => ({ id, from: firstW[id], to: lastW[id], d: +(lastW[id] - firstW[id]).toFixed(2) }))
    .filter((g) => g.d > 0).sort((a, b) => b.d - a.d).slice(0, 3);
  const pbs = ws.reduce((a, w) => a + (w.pbs ? w.pbs.length : 0), 0);
  const hasW = (k) => S.weights[k] != null;
  const hasStretch = (k) => !!(S.stretchLog && S.stretchLog[k]);
  return {
    ym, ...r, keys, pts, wStart, wEnd,
    workouts: ws.length, sets, volume, pbs, growth,
    weighDays: keys.filter(hasW).length, mealDays: keys.filter(hasMeal).length, fullMeals: keys.filter((k) => mealDayInfo(k).complete).length,
    stretchDays: keys.filter(hasStretch).length,
    streakW: longestRun(keys, hasW), streakM: longestRun(keys, hasMeal), streakS: longestRun(keys, hasStretch),
    partial: r.end < r.last,
  };
}
const monthHasData = (st) => st.pts.length + st.workouts + st.mealDays > 0;
// その月の称号
function recapTitle(st) {
  if (st.weighDays >= st.days) return '皆勤賞の体重計マスター';
  if (st.workouts >= 12) return 'ジムの主（ぬし）';
  if (st.pbs >= 5) return '自己ベスト更新マシーン';
  if (st.mealDays >= 25) return '記録の鬼';
  if (st.growth.length >= 3) return '伸び盛りの新星';
  if (st.workouts >= 8) return '努力の筋肉職人';
  return '伸びしろの塊';
}
// 新しい月になって最初に開いたとき、先月のリザルトを1回だけ出す
function recapDue() {
  const ym = prevMonth(monthOf(today()));
  if (S.lastRecap === ym || S.active) return false;
  if (Number(today().slice(8, 10)) > 10) return false;
  return monthHasData(monthStats(ym));
}

let _rcTimer = null;
const RC_DUR = [3800, 5200, 5200, 5200, 5200, 0];
function openRecap(ym, morning) {
  const st = monthStats(ym);
  if (!monthHasData(st)) { toast('この月はまだ記録がありません'); return; }
  if (!st.partial) { S.lastRecap = ym > (S.lastRecap || '') ? ym : S.lastRecap; save(); }
  U.recap = { ym, st, i: 0, morning: !!morning, paused: false };
  U.recapPick = false;
  render();
  rcGo(0);
}
function rcLine(key, who, st) {
  const t = (isRobot() ? { trainer: 'よい記録です。', meal: '記録を確認しました。' } : RECAP_LINES[key])[who];
  return t.replace('{m}', monthNum(st.ym)).replace('{n}', monthNum(st.ym) % 12 + 1);
}
const rcFace = (who, line, expr) => (isRobot() ? `<span class="rc-face bot">${robotSVG(who)}</span>` : `<span class="rc-face" style="${faceStyle(charSrc(who, line, expr), 64)}"></span>`);
function rcSay(key, who, st, expr) {
  const line = rcLine(key, who, st);
  return `<div class="rc-say ${who === 'meal' ? 'r' : ''}">${who === 'meal' ? '' : rcFace(who, line, expr)}<p>${phrase(line)}</p>${who === 'meal' ? rcFace(who, line, expr) : ''}</div>`;
}
function rcShouts(n, seed) {
  const list = isRobot() ? KAKEGOE_ROBOT : KAKEGOE;
  const out = [];
  for (let i = 0; i < n; i++) out.push(list[(seed * 7 + i * 5) % list.length]);
  return out;
}
// 体重のミニグラフ（線が引かれていく）
function rcChart(st) {
  const p = st.pts;
  if (p.length < 2) return '';
  const W = 300, H = 120, min = Math.min(...p.map((x) => x.kg)) - 0.3, max = Math.max(...p.map((x) => x.kg)) + 0.3;
  const x = (k) => 8 + ((daysBetween(st.first, k) / Math.max(1, st.days - 1)) * (W - 16));
  const y = (kg) => 8 + (1 - (kg - min) / (max - min)) * (H - 16);
  const d = p.map((q, i) => `${i ? 'L' : 'M'}${x(q.k).toFixed(1)},${y(q.kg).toFixed(1)}`).join(' ');
  const last = p[p.length - 1];
  return `<svg class="rc-chart" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${d}" pathLength="1"/><circle cx="${x(last.k).toFixed(1)}" cy="${y(last.kg).toFixed(1)}" r="6"/></svg>`;
}
function recapView() {
  const R = U.recap, st = R.st, m = monthNum(st.ym);
  const tons = st.volume / 1000;
  const dw = st.wStart != null && st.wEnd != null ? +(st.wEnd - st.wStart).toFixed(1) : null;
  const wKey = dw == null ? 'weightKeep' : dw >= 0.2 ? 'weightUp' : dw <= -0.2 ? 'weightDown' : 'weightKeep';
  const sh = (i, seed) => rcShouts(i, seed).map((t, k) => `<span class="rc-shout s${k}">${esc(t)}</span>`).join('');
  const bigStreak = Math.max(st.streakW, st.streakM);
  const pages = [
    // 1. オープニング
    `<section class="rc-page p0">
      <p class="rc-kick">${st.ym.slice(0, 4)} / ${m}月${st.partial ? '（途中経過）' : ''}</p>
      <h2 class="rc-hero">MONTHLY<br>RESULT</h2>
      <p class="rc-sub">${m}月の結果発表〜！！</p>
      <div class="rc-duo">${isRobot() ? robotSVG('trainer') + robotSVG('meal') : `<img src="${charSrc('trainer', 'x', 'laugh')}" alt=""><img src="${charSrc('meal', 'x', 'smile')}" alt="">`}</div>
      ${rcSay('intro', 'trainer', st, 'laugh')}
    </section>`,
    // 2. 体重
    `<section class="rc-page p1">
      <p class="rc-kick">体重の変遷</p>
      ${dw == null ? '<h2 class="rc-big">記録なし</h2>' : `<h2 class="rc-big"><span class="num" data-count="${Math.abs(dw)}" data-dec="1" data-sign="${dw >= 0 ? '+' : '−'}">${dw >= 0 ? '+' : '−'}${fmt1(Math.abs(dw))}</span><small>kg</small></h2>
      <p class="rc-sub num">${fmt1(st.wStart)} → ${fmt1(st.wEnd)}kg<span>（週平均）</span></p>`}
      ${rcChart(st)}
      <p class="rc-mini">体重を量った日 <b class="num">${st.weighDays}</b>日</p>
      ${sh(2, 1)}
      ${rcSay(wKey, 'meal', st, 'smile')}
    </section>`,
    // 3. トレーニング
    `<section class="rc-page p2">
      <p class="rc-kick">トレーニング</p>
      <h2 class="rc-big"><span class="num" data-count="${st.workouts}">${st.workouts}</span><small>回</small></h2>
      <p class="rc-sub">合計 <b class="num" data-count="${tons}" data-dec="1">${tons.toFixed(1)}</b>トン 持ち上げた！</p>
      ${tons >= 1 ? `<p class="rc-mini">アフリカゾウ <b class="num">${(tons / 6).toFixed(1)}</b>頭分！</p>` : ''}
      <div class="rc-tiles"><span><b class="num">${st.sets}</b>セット</span><span><b class="num">${st.pbs}</b>回<br>自己ベスト更新</span></div>
      ${sh(2, 2)}
      ${rcSay('train', 'trainer', st, 'grin')}
    </section>`,
    // 4. 記録の伸び
    `<section class="rc-page p3">
      <p class="rc-kick">記録の伸び</p>
      ${st.growth.length ? `<h2 class="rc-big rc-mid">重さが上がった<br>種目 <span class="num">${st.growth.length}</span></h2>
      <ol class="rc-grow">${st.growth.map((g) => `<li><span class="nm">${esc(EXERCISES[g.id].name)}</span><span class="num">${fmtKg(g.from)}→<b>${fmtKg(g.to)}</b>kg</span><em class="num">+${fmtKg(g.d)}</em></li>`).join('')}</ol>` : `<h2 class="rc-big rc-mid">重さを<br>キープ！</h2><p class="rc-sub">同じ重さで${st.sets}セットやりきった</p>`}
      ${sh(2, 3)}
      ${rcSay(st.growth.length ? 'growth' : 'growthNone', 'trainer', st, 'kyun')}
    </section>`,
    // 5. 連続記録
    `<section class="rc-page p4">
      <p class="rc-kick">連続記録</p>
      <h2 class="rc-big"><span class="num" data-count="${bigStreak}">${bigStreak}</span><small>日連続</small></h2>
      <div class="rc-tiles three"><span>体重<br><b class="num">${st.streakW}</b>日</span><span>食事<br><b class="num">${st.streakM}</b>日</span><span>ストレッチ<br><b class="num">${st.stretchDays}</b>日</span></div>
      <p class="rc-mini">食事を記録した日 <b class="num">${st.mealDays}</b>日（3食そろった日 <b class="num">${st.fullMeals}</b>日）</p>
      ${sh(2, 4)}
      ${rcSay('streak', 'meal', st, 'love')}
    </section>`,
    // 6. フィナーレ
    `<section class="rc-page p5">
      <p class="rc-kick">${m}月の称号</p>
      <h2 class="rc-badge">${esc(recapTitle(st))}</h2>
      <div class="rc-duo big">${isRobot() ? robotSVG('trainer') + robotSVG('meal') : `<img src="${charSrc('trainer', 'x', 'kyunkyun')}" alt=""><img src="${charSrc('meal', 'x', 'love')}" alt="">`}</div>
      <div class="rc-ticker" aria-hidden="true"><div>${[...rcShouts(8, 5), ...rcShouts(8, 5)].map((t) => `<span>${esc(t)}</span>`).join('')}</div></div>
      ${rcSay('final', 'trainer', st, 'kyunkyun')}
      ${rcSay('final', 'meal', st, 'love')}
      <button class="btn rc-close" data-act="recapClose">${m % 12 + 1}月もがんばる！</button>
    </section>`,
  ];
  return `<div class="recap" role="dialog" aria-label="${m}月の月間リザルト">
    <div class="rc-bars">${pages.map((_, i) => `<i class="b${i}${i < R.i || (i === R.i && !RC_DUR[i]) ? ' done' : ''}"><b></b></i>`).join('')}</div>
    <button class="rc-x" data-act="recapClose" aria-label="とじる">${IC.close(22)}</button>
    ${pages.map((p, k) => (k === R.i ? p.replace('class="rc-page', 'class="rc-page on') : p)).join('')}
    <button class="rc-tap prev" data-act="recapPrev" aria-label="前へ"></button>
    <button class="rc-tap next" data-act="recapNext" aria-label="次へ"></button>
    <div class="rc-fx"></div>
  </div>`;
}
// ページを切り替える（クラスの付け替えと、数字のカウントアップ・演出だけ）
function rcGo(i) {
  const R = U.recap;
  const el = document.querySelector('.recap');
  if (!R || !el) return;
  i = Math.max(0, Math.min(RC_DUR.length - 1, i));
  R.i = i;
  el.querySelectorAll('.rc-page').forEach((p, k) => p.classList.toggle('on', k === i));
  el.querySelectorAll('.rc-bars i').forEach((b, k) => { b.classList.toggle('done', k < i); b.classList.remove('run'); });
  const bar = el.querySelector(`.rc-bars .b${i}`);
  if (bar && RC_DUR[i]) { bar.style.setProperty('--d', RC_DUR[i] + 'ms'); void bar.offsetWidth; bar.classList.add('run'); }
  if (bar && !RC_DUR[i]) bar.classList.add('done');
  // 数字のカウントアップ
  el.querySelectorAll(`.rc-page.p${i} [data-count]`).forEach((n) => {
    const to = Number(n.dataset.count), dec = Number(n.dataset.dec || 0), sign = n.dataset.sign || '';
    const t0 = performance.now(), dur = 900;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), v = to * (1 - Math.pow(1 - k, 3));
      n.textContent = sign + (dec ? v.toFixed(dec) : Math.round(v));
      if (k < 1 && U.recap && U.recap.i === i) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  // 紙吹雪
  const fx = el.querySelector('.rc-fx');
  if (fx) fx.innerHTML = fxLayer(i === RC_DUR.length - 1 ? { fall: 90, burst: 70, rays: true, ring: 3, y: '32%', seed: 9, fallRepeat: 3 } : i === 0 ? { fall: 50, burst: 50, ring: 2, y: '30%', seed: 4 } : { burst: 34, ring: 1, y: '28%', seed: i + 2 });
  el.classList.remove('shake-m', 'shake-l'); void el.offsetWidth;
  el.classList.add(i === RC_DUR.length - 1 ? 'shake-l' : 'shake-m');
  chime(i === RC_DUR.length - 1 ? 'rest' : 'go');
  clearTimeout(_rcTimer);
  if (RC_DUR[i]) _rcTimer = setTimeout(() => rcGo(i + 1), RC_DUR[i]);
}
function recapPickView() {
  const months = [];
  let ym = monthOf(today());
  for (let n = 0; n < 12; n++) { if (monthHasData(monthStats(ym))) months.push(ym); ym = prevMonth(ym); }
  return `<div class="sheet-scrim" data-act="recapPickClose"></div>
  <section class="sheet" role="dialog" aria-label="月間リザルト">
    <div class="grab"></div>
    <h2 style="font-size:17px">月間リザルト</h2>
    ${months.length ? `<div class="list">${months.map((x) => `<a href="#" data-act="recapOpen" data-ym="${x}"><span style="flex:1;font-size:15px;font-weight:700">${x.slice(0, 4)}年${monthNum(x)}月${x === monthOf(today()) ? '<span class="sub" style="font-size:12px;font-weight:500">（途中経過）</span>' : ''}</span><span class="sub">${IC.chevR()}</span></a>`).join('')}</div>` : '<p class="sub">まだ記録がありません</p>'}
  </section>`;
}
