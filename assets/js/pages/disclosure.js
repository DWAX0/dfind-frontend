/* 07 공시·조달 (2026-12-14 다시 엶 · 2026-12-17 나라장터는 진행 단계로)
   [주차별 건수] [조회: 기간·검색어·종류] [종류별 칸: DART 공시] [목록: DART 공시]
   [나라장터 조달 진행: 공고 하나를 공고 → 마감 → 개찰 → 낙찰(유찰) → 계약 단계로, dash_g2b_process] */
(function () {
  'use strict';
  var h = D.h;
  var STAGE = {
    notice: ['공고', 'gray'], open: ['입찰 진행 중', 'info'], closed: ['마감 · 개찰 대기', 'warn'], opened: ['개찰 · 결과 대기', 'warn'],
    awarded: ['낙찰', 'ok'], contract: ['계약', 'ok'], failed: ['유찰', 'bad'], rebid: ['재입찰', 'warn']
  };
  var FILTERS = [['all', '전체'], ['hospital', '병원 발주'], ['ing', '진행 중'], ['won', '낙찰·계약'], ['failed', '유찰']];
  function won(n) {
    if (n === null || n === undefined || n === '') return '';
    n = Number(n);
    if (n >= 1e8) return (Math.round(n / 1e7) / 10).toLocaleString('ko-KR') + '억원';
    if (n >= 1e4) return Math.round(n / 1e4).toLocaleString('ko-KR') + '만원';
    return n.toLocaleString('ko-KR') + '원';
  }
  // 시각 → 한국 날짜 (YYYY-MM-DD). 날짜만 온 값은 그대로
  function kstDay(t) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(t))) return String(t);
    var d = new Date(new Date(t).getTime() + 9 * 3600e3);
    return d.toISOString().slice(0, 10);
  }
  function day(ts) { return ts ? D.fmt(kstDay(ts)) : ''; }
  function ago(ts) { return ts && new Date(ts) <= new Date(); }

  function steps(x) {
    var aw = x.award || {}, ct = x.contract;
    var failed = (aw.status === 'failed' || aw.status === 'rebid') && x.stage === aw.status;  // 유찰 뒤 다시 공고했으면 새 공고 기준
    var refailed = (aw.status === 'failed' || aw.status === 'rebid') && !failed;
    var list = [
      ['공고', x.notice_at ? day(x.notice_at) : '정보 없음', !!x.notice_at,
        [x.reposts ? '재공고 ' + x.reposts + '회' : '', refailed ? '앞 공고 유찰 ' + day(aw.at) : ''].filter(Boolean).join(' · ') || null],
      ['입찰 마감', day(x.close_at), ago(x.close_at), null],
      ['개찰', day(x.open_at), ago(x.open_at), null],
      aw.status === 'awarded'
        ? ['낙찰', day(aw.at), true, h('span', null, D.companyLink(aw.company_id, aw.corp), ' ' + [won(aw.amount), aw.rate ? aw.rate + '%' : ''].filter(Boolean).join(' · '))]
        : failed ? [aw.status === 'failed' ? '유찰' : '재입찰', day(aw.at), true, null, 'bad']
        : ['낙찰', '', false, null],
      ['계약', ct ? day(ct.date) : '', !!ct, ct ? [ct.corp, won(ct.amount)].filter(Boolean).join(' · ') : null]
    ];
    var cur = -1;
    list.forEach(function (s, i) { if (s[2]) cur = i; });
    return h('ol', { class: 'gp-steps' }, list.map(function (s, i) {
      return h('li', { class: (s[2] ? 'done' : i === cur + 1 ? 'next' : 'todo') + (s[4] ? ' ' + s[4] : '') },
        h('span', { class: 'gp-dot', 'aria-hidden': 'true' }),
        h('b', { text: s[0] }), s[1] ? h('span', { class: 'note', text: ' ' + s[1] }) : null,
        s[3] ? h('div', { class: 'gp-extra' }, s[3]) : null);
    }));
  }

  function row(x) {
    var st = STAGE[x.stage] || STAGE.notice;
    return h('div', { class: 'gp-row' },
      h('div', { class: 'gp-top' },
        D.badge(x.hospital ? '병원 발주' : '공공 발주', x.hospital ? 'hosp' : 'gray'),
        h('a', { class: 'list-title', href: D.itemHref(x.item_key), text: x.title }),
        D.badge(st[0], st[1]),
        x.url ? h('a', { class: 'gp-link', href: x.url, target: '_blank', rel: 'noopener noreferrer', text: '나라장터 원문' }) : null),
      h('p', { class: 'note gp-meta', text: [x.org, x.biz, x.budget ? '배정예산 ' + won(x.budget) : '', x.changes ? '정정 ' + x.changes + '회' : '', '공고번호 ' + x.bid_no].filter(Boolean).join(' · ') }),
      steps(x));
  }

  D.g2bProcessCard = function () {
    var el = h('section', { class: 'card gp-card', 'aria-labelledby': 'gp-h' });
    var rows = [], filter = 'all', shown = 30, seq = 0;
    function pass(x) {
      if (filter === 'hospital') return x.hospital;
      if (filter === 'ing') return ['notice', 'open', 'closed', 'opened', 'rebid'].indexOf(x.stage) >= 0;
      if (filter === 'won') return x.stage === 'awarded' || x.stage === 'contract';
      if (filter === 'failed') return x.stage === 'failed';
      return true;
    }
    function count(f) { var keep = filter; filter = f; var n = rows.filter(pass).length; filter = keep; return n; }
    function draw() {
      var list = rows.filter(pass);
      D.set(el,
        h('div', { class: 'card-head' }, h('h2', { id: 'gp-h', text: '나라장터 조달 진행' })),
        h('div', { class: 'chips gp-filters', role: 'group', 'aria-label': '보기' }, FILTERS.map(function (f) {
          return h('button', { type: 'button', class: 'chip' + (filter === f[0] ? ' on' : ''), 'aria-pressed': filter === f[0] ? 'true' : 'false',
            text: f[1] + ' ' + count(f[0]), onclick: function () { filter = f[0]; shown = 30; draw(); } });
        })),
        list.length ? h('div', { class: 'gp-list' }, list.slice(0, shown).map(row)) : D.empty('이 기간에 나라장터 조달 소식이 없습니다.'),
        list.length > shown ? h('button', { type: 'button', class: 'btn more', text: '30건 더 보기', onclick: function () { shown += 30; draw(); } }) : null);
    }
    async function load(r) {
      var my = ++seq;
      D.set(el, D.loading());
      try {
        var v = await D.rpc('dash_g2b_process', { p_from: r.from, p_to: r.to, p_query: r.q || null });
        if (my !== seq) return;
        rows = v || []; draw();
      } catch (e) {
        if (/dash_g2b_process|PGRST202/.test((e && (e.message || e.code)) || '')) { el.hidden = true; return; }  // SQL 전
        D.set(el, D.fail(e));
      }
    }
    return { el: el, load: load };
  };

  var G2B = ['공공 조달 낙찰', '병원 입찰 공고', '공공 입찰 공고'];
  D.categoryPage({
    page: 'disclosure', category: 'disclosure', dot: 'disclosure', title: '공시·조달', defaultPer: '30',
    sub: '기업 공시와 공공 조달로 자금·계약 흐름을 봅니다 (공시: DART · 조달: 나라장터)',
    only: function (f) { return G2B.indexOf(f.kind) < 0; },  // 나라장터는 아래 '조달 진행'에서 한 건으로
    kinds: ['자금 조달', '계약·수주', '지배구조', '실적', '기타 공시'],
    kindNotes: { '자금 조달': 'DART · 유상증자·사채', '계약·수주': 'DART · 단일판매·공급계약', '지배구조': 'DART · 최대주주·합병·출자', '실적': 'DART · 잠정실적·정기보고서',
                 '기타 공시': 'DART' },
    after: function () { return D.g2bProcessCard(); },
    weeksSkipOrigin: 'g2b',  // 주차별 '공시' 건수는 DART 만, '조달' 건수는 아래 진행 칸과 같은 기준으로 따로
    weekExtra: {
      mainLabel: '공시', label: '조달',
      // 9주치 진행 건을 한 번 받아, 주마다 그 주에 어느 단계든 있는 건을 셈 (그 주를 누르면 아래 칸에 나오는 건수와 같음)
      count: async function (from, to) {
        var rows = await D.rpc('dash_g2b_process', { p_from: from, p_to: to, p_query: null, p_limit: 1000 });
        var dates = (rows || []).map(function (x) {
          return [x.notice_at, x.award && x.award.at, x.contract && x.contract.date].filter(Boolean).map(function (t) { return kstDay(t); });
        });
        return function (a, b) { return dates.filter(function (ds) { return ds.some(function (d) { return d >= a && d <= b; }); }).length; };
      }
    },
    searchHint: '기업·공시명·공고명', emptyText: '이 기간에 공시가 없습니다.'
  });
})();
