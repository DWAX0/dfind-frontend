/* 전체 리스트: 분야별(인허가·제도 / 연구·과제 / 공시 / 뉴스) 모든 정보를 기간 제한 없이 표로 (dash_list, 100건씩 쪽 넘김)
   분야별 최신 정보 메뉴는 '요즘 새로 나온 것', 여기는 '처음부터 전부 찾아보기' */
(async function () {
  'use strict';
  var h = D.h;
  var CATS = [['permit', '인허가·제도'], ['research', '연구·과제'], ['disclosure', '공시·조달'], ['market', '뉴스']];
  var p = new URLSearchParams(location.search);
  var cat = CATS.some(function (c) { return c[0] === p.get('cat'); }) ? p.get('cat') : 'permit';
  var main = await D.boot('list');  // 왼쪽 메뉴 › 분야별 최신 정보 › 전체 보기
  if (!main) return;
  var label = CATS.filter(function (c) { return c[0] === cat; })[0][1];
  var PER = 100;
  // 분야 안 탭 (각 분야 화면의 탭과 같은 묶음). [코드, 이름, 종류들]. 어느 탭에도 없는 종류는 '기타' 탭
  var NEWS_KINDS = ['인허가·정책', '투자', '병원·임상', '연구·R&D', '제품·출시', '전시·해외', '경쟁사·파트너사'];
  var SUBS = {
    permit: [['innov', '혁신의료기기 지정', ['혁신의료기기 지정']],
      ['permit', '제품 허가·심사', ['디지털의료기기 허가', '신개발 의료기기 심사', '품목 허가']],
      ['neca', '신의료기술 평가·유예', ['신의료기술 평가', '평가 유예', '혁신의료기술 평가']],
      ['notice', '제도·정책 공지', ['식약처 공지', 'NECA 공지']],
      ['board', '디지털의료기기 정보방', ['디지털의료기기 정보방']]],
    research: [['trial', '임상시험', ['임상시험 승인', '임상시험 승인 정보공개']],
      ['rnd', 'R&D 과제 (보류)', ['R&D 과제', '국가R&D 과제']],
      ['paper', '학술 논문', ['학술 논문', '논문·연구']]],
    disclosure: [['dart', 'DART 공시', ['자금 조달', '계약·수주', '지배구조', '실적', '기타 공시']],
      ['g2b', '나라장터', ['공공 조달 낙찰', '병원 입찰 공고', '공공 입찰 공고']]],
    market: NEWS_KINDS.map(function (k, i) { return ['n' + i, k, [k]]; })
  }[cat];
  var st = { q: p.get('q') || '', kind: p.get('kind') || '', tab: p.get('tab') || '', from: p.get('from') || '', to: p.get('to') || '', page: Math.max(1, Number(p.get('page')) || 1) };
  var kindCounts = [];  // dash_list_kinds 결과
  function covered() { var all = []; SUBS.forEach(function (g) { all = all.concat(g[2]); }); return all; }
  function kindsOfTab(tab) {
    if (!tab) return null;
    if (tab === 'etc') { var c = covered(); return kindCounts.map(function (k) { return k.kind; }).filter(function (k) { return c.indexOf(k) < 0; }); }
    var g = SUBS.filter(function (x) { return x[0] === tab; })[0];
    return g ? g[2] : null;
  }
  var subTabs = h('div', { class: 'tabs sub-tabs', role: 'tablist', 'aria-label': '종류 묶음' });
  function drawSubTabs() {
    var n = {}, total = 0;
    kindCounts.forEach(function (k) { n[k.kind] = Number(k.item_count); total += Number(k.item_count); });
    var c = covered(), etc = kindCounts.filter(function (k) { return c.indexOf(k.kind) < 0; }).reduce(function (s, k) { return s + Number(k.item_count); }, 0);
    var tabs = [['', '전체', total]].concat(SUBS.map(function (g) {
      return [g[0], g[1], g[2].reduce(function (s, k) { return s + (n[k] || 0); }, 0)];
    }));
    if (etc) tabs.push(['etc', '기타', etc]);
    D.set(subTabs, tabs.map(function (t) {
      return h('button', { type: 'button', class: 'tab', role: 'tab', 'aria-selected': st.tab === t[0] ? 'true' : 'false',
        onclick: function () { st.tab = t[0]; st.kind = ''; drawSubTabs(); drawKindSel(); go(1); } },
        t[1], h('span', { class: 'badge gray', text: D.num(t[2]) }));
    }));
  }
  function drawKindSel() {
    var allow = kindsOfTab(st.tab);
    var ks = kindCounts.filter(function (k) { return !allow || allow.indexOf(k.kind) >= 0; });
    D.set(kindSel, h('option', { value: '', text: st.tab ? '이 탭 전체' : '전체 종류' }), ks.map(function (k) { return h('option', { value: k.kind, text: k.kind + ' (' + D.num(k.item_count) + ')' }); }));
    if (st.kind && !ks.some(function (k) { return k.kind === st.kind; })) kindSel.appendChild(h('option', { value: st.kind, text: st.kind }));
    kindSel.value = st.kind;
  }

  var qIn = h('input', { type: 'search', class: 'input', id: 'l-q', value: st.q, placeholder: '제목·기업·내용(본문·첨부 포함)', onkeydown: function (e) { if (e.key === 'Enter') go(1); } });
  var kindSel = h('select', { class: 'input', id: 'l-kind' }, h('option', { value: '', text: '전체 종류' }));
  var fromIn = h('input', { type: 'date', class: 'input', id: 'l-from', value: st.from, max: D.today() });
  var toIn = h('input', { type: 'date', class: 'input', id: 'l-to', value: st.to, max: D.today() });
  var listBox = h('section', { class: 'card', 'aria-labelledby': 'l-h' });

  D.set(main,
    D.header(label + ' 전체 리스트', '처음 수집한 정보부터 지금까지 모두 · 최신순 · 최근 소식만 보려면 「분야별 최신 정보」 메뉴'),
    h('div', { class: 'tabs', role: 'tablist', 'aria-label': '분야' }, CATS.map(function (c) {
      return h('a', { class: 'tab', role: 'tab', href: 'list.html?cat=' + c[0], 'aria-selected': c[0] === cat ? 'true' : 'false', text: c[1] });
    })),
    h('section', { class: 'card list-filter', 'aria-label': '찾기' },
      h('div', { class: 'top' },
        h('label', { class: 'field grow', for: 'l-q' }, '검색어', qIn),
        h('label', { class: 'field', for: 'l-kind' }, '종류', kindSel),
        h('label', { class: 'field', for: 'l-from' }, '시작일 (비우면 처음부터)', fromIn),
        h('label', { class: 'field', for: 'l-to' }, '끝일 (비우면 오늘)', toIn),
        h('div', { class: 'field btns' },
          h('button', { type: 'button', class: 'btn primary', text: '검색', onclick: function () { go(1); } }),
          h('button', { type: 'button', class: 'btn', text: '초기화', onclick: function () { qIn.value = ''; kindSel.value = ''; fromIn.value = ''; toIn.value = ''; st.tab = ''; drawSubTabs(); drawKindSel(); go(1); } })))),
    listBox);

  // 종류별 건수 (선택 칸에 같이)
  drawSubTabs();
  D.rpc('dash_list_kinds', { p_category: cat }).then(function (ks) {
    kindCounts = ks;
    drawSubTabs(); drawKindSel();
    if (st.tab === 'etc') go(st.page);  // 기타 탭은 종류 목록을 알아야 찾을 수 있음
  }).catch(function (e) { console.error(e); });
  kindSel.addEventListener('change', function () { go(1); });

  function save() {
    var q = new URLSearchParams();
    q.set('cat', cat);
    if (st.q) q.set('q', st.q);
    if (st.tab) q.set('tab', st.tab);
    if (st.kind) q.set('kind', st.kind);
    if (st.from) q.set('from', st.from);
    if (st.to) q.set('to', st.to);
    if (st.page > 1) q.set('page', st.page);
    history.replaceState(null, '', '?' + q.toString());
  }
  function go(page) {
    st.q = qIn.value.trim(); st.kind = kindSel.value; st.from = fromIn.value; st.to = toIn.value; st.page = page;
    if (st.from && st.to && st.from > st.to) { D.set(listBox, h('p', { class: 'notice error', text: '시작일이 끝일보다 앞이어야 합니다.' })); return; }
    save(); load();
  }
  function titleLink(f) {
    var t = D.clean(f.title) || '(제목 없음)';
    return /^news:/.test(f.item_key) && f.url
      ? h('a', { class: 'list-title', href: f.url, target: '_blank', rel: 'noopener noreferrer', title: '언론사 원문 (새 창)', text: t })
      : h('a', { class: 'list-title', href: D.itemHref(f.item_key), text: t });
  }
  function pager(total) {
    var pages = Math.max(1, Math.ceil(total / PER));
    if (pages <= 1) return null;
    var nums = [], lo = Math.max(1, st.page - 4), hi = Math.min(pages, lo + 8);
    lo = Math.max(1, hi - 8);
    for (var i = lo; i <= hi; i++) nums.push(i);
    function btn(n, text, dis) {
      return h('button', { type: 'button', class: 'btn small' + (n === st.page && !text ? ' primary' : ''), text: text || String(n), disabled: dis || null,
        'aria-current': n === st.page && !text ? 'page' : null, onclick: function () { go(n); listBox.scrollIntoView({ block: 'start' }); } });
    }
    return h('nav', { class: 'pager', 'aria-label': '쪽 넘기기' }, btn(1, '« 처음', st.page === 1), btn(st.page - 1, '‹ 이전', st.page === 1),
      nums.map(function (n) { return btn(n); }), btn(st.page + 1, '다음 ›', st.page === pages), btn(pages, '끝 »', st.page === pages),
      h('span', { class: 'note', text: st.page + ' / ' + D.num(pages) + '쪽' }));
  }
  // 인허가·제도 › 혁신의료기기 지정 탭: 인허가·제도 화면·기업 정보와 같은 카드 (+ 기업명). 검색어·시작일·끝일로 거름
  async function loadInnov() {
    var rows;
    try { rows = await D.rpc('dash_innovations', { p_query: st.q || null }); } catch (e) { D.set(listBox, subTabs, D.fail(e)); return; }
    rows = rows.filter(function (r) { return (!st.from || (r.designation_date && r.designation_date >= st.from)) && (!st.to || (r.designation_date && r.designation_date <= st.to)); });
    var shown = 24;
    function draw() {
      D.set(listBox, subTabs,
        h('div', { class: 'card-head' }, h('h2', { id: 'l-h', text: '혁신의료기기 지정' }),
          h('span', { class: 'note', text: '모두 ' + D.num(rows.length) + '건 · 최신 지정순 · 기업명을 누르면 기업 정보' })),
        D.innovationCards(rows.slice(0, shown), { company: true, emptyText: st.q ? '"' + st.q + '" 이(가) 들어간 혁신의료기기 지정이 없습니다.' : '조건에 맞는 혁신의료기기 지정이 없습니다.' }),
        rows.length > shown ? h('button', { type: 'button', class: 'btn more', text: '24건 더 보기 (' + shown + ' / ' + rows.length + ')',
          onclick: function () { shown += 24; draw(); } }) : null);
    }
    draw();
  }
  async function load() {
    D.set(listBox, subTabs, D.loading());
    if (cat === 'permit' && st.tab === 'innov' && !st.kind) { loadInnov(); return; }
    var rows;
    try {
      var kinds = kindsOfTab(st.tab);
      if (st.tab === 'etc' && !kindCounts.length) { D.set(listBox, D.loading()); return; }  // 종류 목록을 받은 뒤 다시 찾음
      rows = await D.rpc('dash_list', { p_category: cat, p_kind: st.kind || null, p_query: st.q || null, p_from: st.from || null, p_to: st.to || null,
        p_offset: (st.page - 1) * PER, p_limit: PER, p_kinds: kinds && kinds.length ? kinds : (st.tab ? ['(없음)'] : null) });
    } catch (e) { D.set(listBox, D.fail(e)); return; }
    var total = rows.length ? Number(rows[0].total_count) : 0;
    if (!rows.length && st.page > 1 && total === 0) { /* 범위 밖 쪽 */ }
    D.set(listBox, subTabs,
      h('div', { class: 'card-head' }, h('h2', { id: 'l-h', text: st.kind || (st.tab ? (st.tab === 'etc' ? '기타' : SUBS.filter(function (g) { return g[0] === st.tab; }).map(function (g) { return g[1]; })[0] || '전체') : '전체') }),
        h('span', { class: 'note', text: '모두 ' + D.num(total) + '건' + (total ? ' · ' + D.num((st.page - 1) * PER + 1) + '~' + D.num((st.page - 1) * PER + rows.length) + '번째' : '') + ' · 최신순' })),
      rows.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'grid list-table' },
        h('thead', null, h('tr', null, ['날짜', '종류', '기업', '제목', '출처', ''].map(function (t, i) { return h('th', { scope: 'col', class: ['w-date', 'w-kind', 'w-co', null, 'w-pub', 'w-star'][i], text: t }); }))),
        h('tbody', null, rows.map(function (f) {
          var t = titleLink(f);
          var tr = h('tr', null,
            h('td', { class: 'nowrap', text: f.item_date || '-' }),
            h('td', null, D.catBadge(f.category, f.kind)),
            h('td', null, f.company_name ? D.companyLink(f.company_id, f.company_name) : h('span', { class: 'note', text: '-' })),
            h('td', { class: 'wrap' }, t, D.isNewItem(f) ? D.badge('NEW', 'new') : null),
            h('td', { class: 'nowrap', text: f.source_label || '-' }),
            h('td', null, D.favButton('item', f.item_key, D.clean(f.title), { small: true })));
          D.accordionRow(f, t, tr, 6);  // 뉴스 말고는 제목을 누르면 그 줄 아래에 펼침
          return tr;
        })))) : D.empty(st.q ? '"' + st.q + '" 이(가) 들어간 정보가 없습니다.' : '정보가 없습니다.'),
      pager(total));
  }
  load();
})();
