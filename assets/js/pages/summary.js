/* 01 SUMMARY (v3, 2026-11-30 · 2026-12-14 분야별 새 소식 추가): 오늘의 결론(헤드라인 + 4칸) · 신기술 확보 감지 · 뉴스 분류별 건수 ·
   떠오르는 핵심시장 시그널 · 주목 기업 · 분야별 새 소식(인허가·연구·공시·조달) · 분야별 주요 소식(뉴스)
   날짜 하나만 고름 (기간 선택 없음). 그날 메일과 같은 범위(지난 메일 날짜~그날, 맨 위에 표기)를 보여주고,
   결론은 매일 9시 작업이 DB(daily_summaries)에 저장해 둔 것을 읽음 — 화면에서는 Claude 를 부르지 않음 */
(async function () {
  'use strict';
  var main = await D.boot('summary');
  if (!main) return;
  var h = D.h;
  var TODAY = D.today();
  var SECURED = ['혁신의료기기 지정', '평가 유예', '신의료기술 평가', '혁신의료기술 평가', '디지털의료기기 허가', '신개발 의료기기 심사', '품목 허가'];
  var EXPECTED = ['임상시험 승인', '투자', '자금 조달', '계약·수주', '병원·임상', '연구·R&D', '전시·해외', '병원 협력', 'R&D 과제', '논문·연구'];
  var NEWS_KINDS = ['인허가·정책', '투자', '병원·임상', '연구·R&D', '제품·출시', '전시·해외', '경쟁사·파트너사', 'R&D 과제', '논문·연구', '병원 협력'];  // 뉴스 화면에서 보는 종류
  // 종류별 칸: 기업 발굴에 쓰는 종류는 0건이어도 늘 보여 줌 (빠진 것처럼 보이지 않게)
  var KINDS = [['혁신의료기기 지정', 'permit'], ['평가 유예', 'permit', '신의료기술 평가 유예'], ['신의료기술 평가', 'permit'], ['혁신의료기술 평가', 'permit'],
    ['디지털의료기기 허가', 'permit'], ['품목 허가', 'permit', '식약처 품목 허가'], ['임상시험 승인', 'research'], ['연구·R&D', 'research', '연구·R&D (뉴스)'],
    ['인허가·정책', 'market', '인허가·정책 (뉴스)'], ['투자', 'market'], ['병원·임상', 'market', '병원·임상 (뉴스)'], ['제품·출시', 'market'], ['전시·해외', 'market'],
    ['자금 조달', 'disclosure', 'DART 유상증자·전환사채'], ['계약·수주', 'disclosure', 'DART 공급계약'], ['지배구조', 'disclosure', 'DART 최대주주 변경·합병·타법인 취득'], ['실적', 'disclosure', 'DART 실적·정기보고서']];

  var titleEl = h('h1', { class: 'title' });
  var subEl = h('p', { class: 'sub' });
  var pastEl = h('p', { class: 'notice', hidden: true });
  var concl = h('div');
  var sense = h('div');
  var paperHl = h('div');  // 오늘 주목할 논문 (2026-12-23): 결론과 따로 불러옴 — 4칸 아래, 신기술 확보 감지 위
  var conclCard = h('section', { class: 'card concl brief', 'aria-labelledby': 'concl-h' }, concl, paperHl, h('hr', { class: 'brief-sep' }), sense);
  var tiles = h('section', { class: 'tiles', 'aria-label': '분야별 건수' });
  var kindTiles = h('section', { class: 'card', 'aria-labelledby': 'kinds-h' });
  var signals = h('section', { class: 'card', 'aria-labelledby': 'sig-h' });
  var top = h('section', { class: 'card', 'aria-labelledby': 'top-h' });
  var news = h('section', { class: 'card', 'aria-labelledby': 'news-h' });
  var fields = h('section', { class: 'card', 'aria-labelledby': 'fld-h' });  // 2026-12-14 인허가·연구·공시·조달 새 소식
  // 핵심 키워드 색 (보여 주는 순서와 상관없이 키워드마다 같은 색)
  var KW_COLOR = { '웨어러블 심전도': 'kw-red', '연속혈당·당뇨': 'kw-orange', '디지털 치료기기': 'kw-green', '의료AI 진단 보조': 'kw-purple', '원격 모니터링': 'kw-blue' };
  function kwClass(k, i) { return KW_COLOR[k] || ['kw-blue', 'kw-purple', 'kw-green', 'kw-orange', 'kw-red'][(i || 0) % 5]; }
  var bar = D.periodBar({ dayOnly: true, onChange: load });
  // 메일 리포트 전송 (관리자, ?send=1): 이 화면 그대로 + 위에 보내기 막대 (고른 날짜의 메일을 보냄)
  var sendBar = D.role === 'admin' && new URLSearchParams(location.search).get('send') === '1' ? D.mailSendBar() : null;
  D.set(main, sendBar,
    h('header', { class: 'top' }, h('div', { class: 'grow' }, titleEl,
      subEl, pastEl)),
    bar, conclCard, tiles, signals, top, fields, news);  // 종류별 건수(kindTiles)는 정보가 쌓일 때까지 숨김
  var loadSeq = 0;  // 날짜를 바꾸면 이전 결과는 버림 (bar.start 가 바로 load 를 부르므로 먼저 둠)
  bar.start();

  function settle(p) { return p.then(function (v) { return { ok: true, v: v }; }, function (e) { return { ok: false, e: e }; }); }

  async function load(r) {
    var single = r.from === r.to;
    var d = r.to;
    if (sendBar) sendBar.setDay(d);
    // 2026-12-28 공통 기간 = 메일과 같음: 지난 메일을 보낸 날 ~ 이 날짜 (평일 연속이면 전날~당일, 주말·공휴일 뒤엔 쉬는 동안까지)
    var period = null;
    if (single) { try { period = await D.rpc('dash_report_period', { p_date: d }); } catch (e) { period = null; } }
    var feedFrom = single ? ((period && period.from) || D.addDays(d, -1)) : r.from;
    titleEl.textContent = !single ? '기간 요약' : d === TODAY ? D.greeting() : Number(d.slice(5, 7)) + '월 ' + Number(d.slice(8)) + '일 요약';
    D.set(subEl, single
      ? [D.fmtLong(d) + ' · ', h('b', { class: 'period-label', text: '기간 ' + D.fmt(feedFrom) + ' ~ ' + D.fmt(d) + (period && period.after_mail ? ' · 지난 메일 이후' : '') }),
         ' 발표·승인된 정보']
      : D.fmt(r.from) + ' ~ ' + D.fmt(r.to) + ' 동안 발표·승인된 정보');
    pastEl.hidden = !(single && d < TODAY);
    pastEl.textContent = '지난 날짜입니다. 결론은 그날 오전 9시 메일과 같은 내용입니다.';
    D.set(paperHl, null);
    [concl, sense, tiles, kindTiles, signals, top, fields, news].forEach(function (el) { D.set(el, D.loading()); });

    // 2026-12-14 속도: 다 올 때까지 기다리지 않고, 온 것부터 칸마다 그림 (다른 날짜를 고르면 이전 결과는 버림)
    var my = ++loadSeq;
    function when(ps, fn) { Promise.all(ps).then(function (v) { if (my === loadSeq) fn.apply(null, v); }); }
    var pCounts = settle(D.rpc('dash_feed_counts', { p_from: feedFrom, p_to: d }));
    var pDaily = settle(D.q(D.sb.from('daily_summaries').select('*').eq('kind', 'daily').eq('summary_date', d).maybeSingle()));
    var pScores = settle(D.rpc('dash_company_scores', { p_as_of: d }));
    var pFeed = settle(D.rpc('dash_feed', { p_from: D.addDays(d, -27), p_to: d, p_category: null, p_limit: 2000 }));
    var pSignals = settle(D.rpc('dash_market_signals', { p_date: d }));
    var pResearch = settle(D.rpc('dash_research_signals', { p_date: d, p_days: 30 }));
    var pPaperHl = settle(D.rpc('dash_paper_highlights', { p_date: d }));
    var pKwNews = settle(D.rpc('dash_keyword_news', { p_date: d, p_per: 6 }));  // 시그널 근거 보기
    var pNews = settle(D.rpc('dash_summary_news', { p_from: feedFrom, p_to: d }));  // 분야별 주요 소식 (뉴스 탭 분류, 숫자 칸과 같은 기간)
    var pBrief = pDaily.then(function (x) { return x.ok ? D.briefOf(x.v) : null; });
    when([pDaily, pBrief], function (x, brief) { drawConclusions(x, brief, d, r); });
    when([pBrief, pFeed], function (brief, f) { drawSense(brief, f, d); });
    var pCheck = D.role === 'admin' ? settle(D.rpc('dash_research_check', { p_date: d })) : Promise.resolve(null);
    when([pBrief, pPaperHl, pCheck], function (brief, ph, ck) { drawPaperHighlights(brief, ph, ck); });
    when([pCounts], function (c) {
      drawTiles(c, '?per=range&from=' + feedFrom + '&to=' + d);
      pResearch.then(function (rs) { if (my === loadSeq) researchTile(rs, period); });  // 연구·R&D 칸: 이번 주 논문 수·등급 (2026-12-23)
      if (c.ok) {
        var total = c.v.reduce(function (s, x) { return s + Number(x.item_count); }, 0);
        subEl.appendChild(document.createTextNode(' ' + D.num(total) + '건'));  // 기간 굵은 글씨는 그대로 두고 건수만 붙임
      }
    });
    when([pSignals, pKwNews, pBrief, pResearch], function (sg, kn, brief, rs) { drawSignals(sg, kn, brief, d, rs); });
    when([pScores], function (sc) { drawTop(sc); });
    when([pFeed], function (f) { drawFields(f, feedFrom, d); });
    when([pNews], function (n) { drawNews(n, feedFrom, d); });
  }

  /* 관리자: 수집이 끝난 뒤 '요약 만들기' (1단계: 규칙 방식, 비용 없음). 2단계에서 Claude API 로 바뀜 */
  function makeButton(d, row, range) {
    if (D.role !== 'admin' || row) return null; // 이미 결론이 있으면 버튼 없음 (바꾸려면 관리자 › 오늘의 결론 입력)
    var label = row ? '요약 다시 만들기' : '요약 만들기';
    var msg = h('span', { class: 'note', role: 'status' });
    var btn = h('button', { type: 'button', class: 'btn primary small', onclick: async function () {
      var force = false;
      if (row && row.model === 'claude-app') {
        if (!window.confirm('담당자가 직접 입력한 결론이 있습니다. 규칙 요약으로 바꿀까요?')) return;
        force = true;
      }
      btn.disabled = true; msg.textContent = '만드는 중…';
      try {
        var r = await D.rpc('admin_make_summary', { p_date: d, p_force: force });
        msg.textContent = r && r.status === 'kept' ? '직접 입력한 결론이 있어 그대로 두었습니다.' : '만들었습니다.';
        load(range);
      } catch (e) { msg.textContent = '만들지 못했습니다: ' + (e.message || e); btn.disabled = false; }
    } }, D.svg('M4 4v6h6M20 20v-6h-6M5 15a7 7 0 0 0 12 3M19 9a7 7 0 0 0-12-3', 18), label);
    return h('span', { class: 'chips right' }, msg, btn);
  }
  // 분야별 새 소식 (2026-12-14): 뉴스 말고 출처에서 바로 온 정보 — 인허가·제도 · 연구 · 공시 · 조달 (전날~당일, 메일과 같은 범위)
  //   묶음마다 최신순 5건 + 더보기. 0건 묶음도 '새 소식 없음'으로 보여 줌 (빠진 게 아니라 없었다는 걸 알 수 있게)
  var FIELD_GROUPS = [
    ['permit', '인허가·제도', 'regulatory.html', function (f) { return f.category === 'permit' && f.kind !== '디지털의료기기 정보방'; }, '혁신의료기기 지정 · 허가·심사 · 신의료기술 · 공지'],
    ['research', '연구 (임상·논문)', 'research.html', function (f) { return f.category === 'research' && !/^news:/.test(f.item_key); }, '임상시험 승인 · PubMed 논문'],
    ['disc', '공시 (DART)', 'disclosure.html', function (f) { return f.category === 'disclosure' && /^dart/.test(f.item_key); }, '자금 조달 · 계약 · 지배구조 · 실적'],
    ['proc', '조달 (나라장터)', 'disclosure.html', function (f) { return f.category === 'disclosure' && /^g2b/.test(f.item_key); }, '낙찰 · 병원·공공 입찰']
  ];
  var fieldOpen = {};
  function drawFields(r, from, to, ko) {
    var q = '?per=range&from=' + from + '&to=' + to;
    var head = h('div', { class: 'card-head' }, h('h2', { id: 'fld-h', text: '분야별 새 소식' }));
    if (!r.ok) { D.set(fields, head, D.fail(r.e)); return; }
    var rows = r.v.filter(function (f) { return f.item_date >= from && f.item_date <= to; });
    var secs = FIELD_GROUPS.map(function (g) {
      var list = rows.filter(g[3]).sort(function (a, b) { return String(b.item_date).localeCompare(String(a.item_date)); });
      var sec = h('div', { class: 'kn2-sec fk-' + g[0] });
      function row(f) {
        var at = D.briefHref(f.item_key, f.url, f.company_id) || {};
        at.class = 'kn2-title'; at.text = f.title_ko || D.clean(f.title) || '(제목 없음)';  // 학술 논문은 한글 제목 (정리된 것)
        if (f.title_ko) at.title = D.clean(f.title);
        return h('div', { class: 'kn2-row fk-row' },
          h('span', { class: 'kn2-chip', title: f.kind, text: f.kind }),
          h('span', { class: 'kn2-press', title: f.company_name || '', text: f.company_name || '' }),
          h('span', { class: 'kn2-main' }, h('a', at), D.isNewItem(f) ? D.badge('NEW', 'new') : null),
          h('span', { class: 'kn2-date', text: D.fmt(f.item_date).replace(/\(.\)$/, '') }));
      }
      function draw() {
        var open = !!fieldOpen[g[0]];
        D.set(sec,
          h('div', { class: 'kn2-head' },
            h('a', { class: 'kn2-name', href: g[2] + q, title: g[4] }, g[1], h('b', { text: String(list.length) })),
            h('span', { class: 'note', text: g[4] }),
            list.length > NEWS_PER ? h('button', { type: 'button', class: 'kn2-more', 'aria-expanded': open ? 'true' : 'false',
              text: open ? '▲ 접기' : '▼ 더보기 (' + (list.length - NEWS_PER) + ')', onclick: function () { fieldOpen[g[0]] = !open; draw(); } }) : null),
          list.length ? h('div', { class: 'kn2-grid' }, (open ? list : list.slice(0, NEWS_PER)).map(row))
            : h('p', { class: 'note fk-none', text: '이 기간에 새 소식이 없습니다.' }));
      }
      draw();
      return sec;
    });
    D.set(fields, head, h('div', { class: 'kn2' }, secs));
    // 2026-12-29 연구 칸 학술 논문: 한글 제목(학술 논문 정리 결과)을 불러와 다시 그림
    if (!ko && rows.some(function (f) { return /^pubmed:/.test(f.item_key) && !f.title_ko; })) {
      var my = loadSeq;
      D.loadPaperAi(rows).then(function (by) {
        if (my !== loadSeq) return;
        var hit = false;
        rows.forEach(function (f) { var a = by[f.item_key]; if (a && a.title_ko) { f.title_ko = a.title_ko; hit = true; } });
        if (hit) drawFields(r, from, to, true);
      });
    }
  }
  function wd(s) { return '일월화수목금토'[new Date(s + 'T00:00:00Z').getUTCDay()]; }
  function drawConclusions(rr, brief, d, range) {
    var row = rr.ok ? rr.v : null;
    var head = h('div', { class: 'brief-head' }, h('h2', { id: 'concl-h', class: 'pill-h' }, h('span', { class: 'concl-pill', text: '오늘의 결론' })));
    var mk = makeButton(d, row, range);
    if (mk) head.appendChild(mk);
    if (!rr.ok) { D.set(concl, head, D.fail(rr.e)); return; }
    if (row && row.status === 'failed') { D.set(concl, head, h('p', { class: 'notice error', text: '이날 요약을 만들지 못했습니다. 관리자 › 로그 관리 › Claude 요약에서 원인을 확인하세요.' })); return; }
    if (!brief) {
      D.set(concl, head, D.empty('이날 결론이 아직 없습니다.' + (D.role === 'admin' ? ' 관리자 › 오늘의 결론 입력에서 Claude 결론을 넣거나 \'요약 만들기\'를 누르세요.' : '')));
      return;
    }
    D.set(concl, head, D.briefView(brief));
  }

  /* 오늘 주목할 논문 (표시 규칙 2): Claude 결론(research_highlights)이 고른 것 먼저, 모자라면 DB 규칙
     (이번 주 국내 기업 A·B 논문 · 키워드 첫 A등급, dash_paper_highlights)으로 채워 최대 2건. 없으면 섹션 숨김 */
  function drawPaperHighlights(brief, ph, ck) {
    var list = ((brief && brief.research_highlights) || []).slice(0, 2), seen = {};
    list.forEach(function (x) { ((x.evidence || [])[0] || {}).item_key && (seen[x.evidence[0].item_key] = 1); });
    if (ph && ph.ok) (ph.v || []).forEach(function (x) {
      var k = ((x.evidence || [])[0] || {}).item_key;
      if (list.length < 2 && k && !seen[k]) { seen[k] = 1; list.push(x); }
    });
    var issuesWithResearch = ((brief && brief.columns) || []).some(function (c) { return (c.issues || []).some(function (i) { return i.research; }); });
    D.set(paperHl, D.researchHighlights(list), list.length && issuesWithResearch ? null : researchCheck(ck, list.length, issuesWithResearch, brief));
  }
  /* 관리자에게만: 학술 근거 줄·오늘 주목할 논문이 안 보일 때 어느 단계에서 걸러졌는지 (조건: A·B · 관련도 중간 이상 · 이번 주 새 논문) */
  function researchCheck(ck, nHl, hasRes, brief) {
    if (!ck) return null;
    if (!ck.ok) {
      var m = (ck.e && ck.e.message) || '';
      return h('p', { class: 'rck' }, h('b', { text: '관리자 점검 · ' }),
        /Could not find the function|PGRST202|schema cache/i.test(m) ? 'SQL 20261223a~e 가 이 DB 에 아직 들어가지 않았어요 (학술 근거·오늘 주목할 논문이 나오려면 필요). ' : '점검 실패: ',
        h('small', { class: 'note', text: '(' + m + ')' }));
    }
    var c = ck.v || {}, lines = [];
    if (!hasRes) {
      lines.push(!brief ? '이슈별 학술 근거: 이날 결론이 아직 없어요.'
        : c.brief_highlights === -1 ? '이슈별 학술 근거: 이 결론은 예전 프롬프트로 만들어졌어요. 오늘의 결론 입력에서 프롬프트를 새로 복사해 다시 만들면 나와요.'
        : '이슈별 학술 근거: Claude 가 이슈와 맞는 논문을 고르지 않았어요 (입력 [5] 논문 = 12개월 관련도 중간 이상 ' + c.papers_12m_mid + '편, 그중 A·B ' + c.papers_12m_ab_mid + '편).');
    }
    if (!nHl) {
      lines.push('오늘 주목할 논문: 이번 주 새 논문 ' + c.week_new + '편 → 관련도 중간 이상 ' + c.week_mid + ' → A·B 등급 ' + c.week_ab
        + ' → 국내 기업 ' + c.week_domestic + ' / 키워드 첫 A ' + c.week_first_a + (c.week_ab ? '' : ' (조건에 맞는 논문이 없어 숨김)'));
    }
    if (c.no_grade_12m) lines.push('등급을 못 정한 논문 ' + c.no_grade_12m + '편 (12개월) — 수집 때 논문 유형을 400편씩 채우고, 학술 논문 정리를 저장하면 등급이 붙어요.');
    return lines.length ? h('div', { class: 'rck' }, h('b', { text: '관리자 점검 (관리자에게만 보임)' }), h('ul', null, lines.map(function (t) { return h('li', { text: t }); }))) : null;
  }

  // 숫자 칸: 뉴스 화면의 구분(분류 키워드)별 건수 (전날~당일). 인허가·연구·공시·조달은 아래 '분야별 새 소식' 칸에서
  var NEWS_TILE_KINDS = ['인허가·정책', '투자', '병원·임상', '연구·R&D', '제품·출시', '전시·해외', '경쟁사·파트너사'];
  function drawTiles(rc, q) {
    if (!rc.ok) { D.set(tiles, D.fail(rc.e)); return; }
    var n = {}, total = 0;
    rc.v.filter(function (x) { return x.category === 'market'; }).forEach(function (x) {
      n[x.kind] = (n[x.kind] || 0) + Number(x.item_count); total += Number(x.item_count);
    });
    var tile = function (label, cnt, href, note, cls) {
      return h('a', { class: 'tile' + (cls || '') + (cnt ? '' : ' zero'), href: href, 'data-kind': label, 'data-n': String(cnt) },
        h('span', { class: 'tile-label' }, h('span', { class: 'dot dot-market' }), label),
        h('span', { class: 'tile-num' }, D.num(cnt), h('small', { text: '건' })),
        note ? h('span', { class: 'tile-note', text: note }) : null);
    };
    tiles.classList.add('tiles-news');
    D.set(tiles, tile('뉴스 전체', total, 'market.html' + q, null, ' tile-all'),
      NEWS_TILE_KINDS.map(function (k) { return tile(k, n[k] || 0, 'market.html' + q + '&kind=' + encodeURIComponent(k)); }));
  }

  /* 연구·R&D 칸: 이번 주(최근 7일) 논문 수(관련도 중간 이상)와 등급 분포 → 연구·과제 화면 */
  /* 연구·R&D 칸 (2026-12-28): 큰 숫자 = 전날~당일 논문 수(관련도 중간 이상, 다른 칸과 같은 기간)
     아래 = 이번 주(월~일) 누적 '누적 N건 (m/d~m/d)' · 누르면 연구·과제 › 학술 논문 (이번 주 월요일 ~ 기준일) */
  function researchTile(rs, period) {
    var t = tiles.querySelector('[data-kind="연구·R&D"]');
    if (!t || !rs.ok || !rs.v || !rs.v.week) return;
    var w = rs.v.week, dy = rs.v.day || { n: 0 }, wn = Number(w.n) || 0;
    var n = period && period.papers !== undefined ? Number(period.papers) || 0 : Number(dy.n) || 0;  // 맨 위 공통 기간의 논문 수
    function md(x) { var p = String(x || '').split('-'); return p.length === 3 ? Number(p[1]) + '/' + Number(p[2]) : ''; }
    D.set(t, h('span', { class: 'tile-label' }, h('span', { class: 'dot dot-market' }), '연구·R&D'),
      h('span', { class: 'tile-num' }, D.num(n), h('small', { text: '건' })),
      h('span', { class: 'tile-note tile-grades', text: '누적 ' + D.num(wn) + '건 (' + md(w.from) + '~' + md(w.to) + ')' }));
    t.href = 'research.html?per=range&from=' + w.from + '&to=' + (rs.v.to || w.to) + '&kind=' + encodeURIComponent('학술 논문');
    t.title = '큰 숫자: 맨 위 기간의 논문 · 누적: 이번 주(월~일) 논문 (관련도 중간 이상)';
    t.classList.add('tile-research');
    t.classList.toggle('zero', !n && !wn);
  }

  function drawKinds(rc, q) {
    var head = h('div', { class: 'card-head' }, h('h2', { id: 'kinds-h', text: '종류별 건수' }), h('span', { class: 'note', text: '누르면 그 종류만 모아 봅니다' }));
    if (!rc.ok) { D.set(kindTiles, head, D.fail(rc.e)); return; }
    var n = {};
    rc.v.forEach(function (x) { n[x.kind] = (n[x.kind] || 0) + Number(x.item_count); });
    D.set(kindTiles, head, h('div', { class: 'kind-grid' }, KINDS.map(function (k) {
      var page = NEWS_KINDS.indexOf(k[0]) >= 0 ? 'market.html' : D.CAT[k[1]].page;  // 기사에서 온 종류는 뉴스 화면
      return h('a', { class: 'kind-chip' + (n[k[0]] ? ' has' : ''), href: page + '?' + q + '&kind=' + encodeURIComponent(k[0]) },
        h('span', { class: 'dot dot-' + k[1] }), h('span', { class: 'kind-name', text: k[2] || k[0] }), h('b', { text: D.num(n[k[0]] || 0) }));
    })));
  }

  // 신기술 확보 감지 (최근 4주): Claude 결론(tech_detection)이 있으면 그것, 없으면 DB 목록에서 기업마다 최신 1건
  function drawSense(brief, r, d) {
    var td = brief && brief.tech_detection;
    var sec, exp;
    if (td && ((td.secured || []).length || (td.expected || []).length)) {
      sec = td.secured || []; exp = td.expected || [];
    } else {
      if (!r.ok) { D.set(sense, D.fail(r.e)); return; }
      var pick = function (kinds) {
        var seen = {};
        return r.v.filter(function (f) {
          if (kinds.indexOf(f.kind) < 0) return false;
          var k = f.company_id ? 'c' + f.company_id : f.item_key;
          if (seen[k]) return false;
          seen[k] = 1; return true;
        }).slice(0, 5).map(function (f) {
          return { badge: f.kind, company: f.company_name, company_id: f.company_id, desc: D.clean(f.title).slice(0, 40),
            date: D.fmt(f.item_date).replace(/\(.\)$/, ''), url: /^news:/.test(f.item_key) ? f.url : null, item_id: f.item_key };
        });
      };
      sec = pick(SECURED); exp = pick(EXPECTED);
    }
    var head = h('div', { class: 'brief-head' }, h('h2', { id: 'sense-h', class: 'pill-h' }, h('span', { class: 'sense-pill', text: '신기술 확보 감지' }),
      h('b', { text: ' 최근 4주 · 확보 ' + sec.length + '곳 · 확보 기대 ' + exp.length + '곳' })),
      h('span', { class: 'note right', text: '기업명 클릭 → 기업 상세 · 전체 보기 → 기업 레이더' }));
    function col(cls, title, desc, list, side) {
      return h('div', { class: 'tech-col ' + cls }, h('h3', null, title, ' ', h('span', { class: 'note', text: desc })),
        list.length ? list.map(function (x) { return D.techRow(x, side); }) : D.empty('없음'));
    }
    D.set(sense, head, h('div', { class: 'tech' },
      col('secured', '확보', '혁신의료기기 지정 · 유예 대상 · 신의료기술 · 허가(국내·FDA)', sec, 'sec'),
      col('expected', '확보 기대', '임상 승인 · R&D 선정 · 투자 · 병원 실증', exp, 'exp')));
  }

  // 떠오르는 핵심시장 시그널: 숫자는 DB(최근 7일 vs 직전 7일 기사 수), 한 줄 해석·주요 기업은 Claude 결론
  /* 핵심시장 시그널: 주제마다 [뉴스] 최근 7일 기사 흐름 + [논문] 최근 30일 학술 논문 (2026-12-17 연구 동향을 합침) */
  function drawSignals(rs, rn, brief, d, rr) {
    var head = h('div', { class: 'card-head' }, h('h2', { id: 'sig-h', text: '떠오르는 핵심시장 시그널' }),
      h('span', { class: 'right sig-links' }, h('a', { href: 'market.html', text: '뉴스 ›' }), h('a', { href: 'research.html', text: '논문 ›' })));
    var paperBy = {};
    if (rr && rr.ok && rr.v) (rr.v.topics || []).forEach(function (t) { paperBy[t.topic] = t; });
    function papers(k) {
      var t = paperBy[k], note = ((by[k] || {}).research || {}).note;  // Claude 결론의 연구 근거 한 줄
      if (!rr || !rr.ok || !rr.v) return null;  // SQL 전이면 논문 칸 없음
      var n = t ? Number(t.high) + Number(t.mid) : 0;
      var g = t && t.grades;
      return h('div', { class: 'sig-part sig-paper' },
        h('p', { class: 'sig-label' }, h('span', { class: 'src-tag paper', text: '논문' }), h('b', { text: ' ' + n + '건' }),
          n ? h('span', { class: 'note', text: ' (관련 높음 ' + t.high + ' · 중간 ' + t.mid + ')' }) : null),
        // 연구 상태 (IT 계산: 기사 흐름 × 12개월 논문) · 12개월 등급 분포
        t && t.status ? h('p', { class: 'sig-status' },
          h('a', { class: 'rs-status st-' + String(t.status).replace(/[^가-힣]/g, ''), href: 'signal.html?kw=' + encodeURIComponent(k) + '&tab=papers', text: t.status }),
          h('span', { class: 'note', text: ' 12개월 ' + t.papers_12m + '편' + (g && t.papers_12m ? ' (A ' + g.A + ' · B ' + g.B + ' · C ' + g.C + ' · D ' + g.D + ')' : '') })) : null,
        note ? h('p', { class: 'sig-line sig-rnote', text: note }) : null,
        t && t.items.length ? h('ul', { class: 'rs-list' }, t.items.slice(0, 2).map(function (x) {
          var title = D.clean(x.title);
          return h('li', null, h('a', { href: D.itemHref(x.item_key), lang: x.translated ? 'ko' : 'en', text: title.length > 60 ? title.slice(0, 60) + '…' : title }),
            h('span', { class: 'note' }, D.relBadge(x.relevance), ' ' + [D.fmt(x.item_date), x.company].filter(Boolean).join(' · ')));
        })) : h('p', { class: 'sig-line note', text: '최근 30일 관련 논문 없음' }));
    }
    if (!rs.ok) { D.set(signals, head, D.fail(rs.e)); return; }
    var by = {};
    ((brief && brief.market_signals) || []).forEach(function (x) { by[x.keyword] = x; });
    var firstNews = {}, evid = {};
    if (rn.ok) rn.v.forEach(function (n) { if (!firstNews[n.keyword]) firstNews[n.keyword] = n; (evid[n.keyword] = evid[n.keyword] || []).push(n); });
    var list = rs.v.slice().sort(function (a, b) { return b.articles_now - a.articles_now || a.sort_order - b.sort_order; });
    var max = Math.max.apply(null, list.map(function (x) { return x.articles_now; }).concat([1]));
    var TR = { up: ['▲', 'up'], down: ['▼', 'down'], flat: ['■', 'flat'] };
    var cols = list.map(function (x, i) {
      var ai = by[x.keyword] || {}, tr = TR[x.trend] || TR.flat, cls = kwClass(x.keyword, x.sort_order);
      var n0 = firstNews[x.keyword];
      var comps = (ai.companies && ai.companies.length ? ai.companies : x.companies) || [];
      return h('div', { class: 'sig ' + cls },
        h('h3', null, h('a', { href: 'signal.html?kw=' + encodeURIComponent(x.keyword), text: x.keyword, title: '시그널 상세 (기사 · 연구/과제)' })),
        h('div', { class: 'sig-part sig-news' },
        h('p', { class: 'sig-label sig-trend ' + tr[1] }, h('span', { class: 'src-tag news', text: '뉴스' }), h('b', { text: ' ' + tr[0] + ' 기사 ' + x.articles_now }), h('span', { class: 'note', text: ' (지난주 ' + x.articles_prev + ')' })),
        h('span', { class: 'meter small sig-bar' }, D.width(h('span', { class: 'b1' }), x.articles_now / max * 100)),
        ai.line ? h('p', { class: 'sig-line' }, D.markText(ai.line, ai.highlights))
          : n0 ? h('p', { class: 'sig-line' }, '이번 주 많이 보도된 소식: ', h('a', Object.assign(D.briefHref(n0.item_key, n0.url, n0.company_id) || {}, { text: D.clean(n0.title).slice(0, 50) })))
          : h('p', { class: 'sig-line note', text: '이번 주 새 소식은 없습니다.' }),
        comps.length ? h('p', { class: 'note sig-co', text: comps.join(', ') }) : null,
        (evid[x.keyword] || []).length ? h('button', { type: 'button', class: 'btn small sig-ev', text: '근거 ' + evid[x.keyword].length + '건 보기',
          onclick: function () { openEvidence(x, ai, evid[x.keyword]); } }) : null),
        papers(x.keyword));
    });
    var kws = (brief && brief.today_keywords) || [];
    D.set(signals, head, h('div', { class: 'sigs' }, cols),
      kws.length ? h('div', { class: 'today-kw' }, h('b', { text: '오늘의 키워드' }), kws.map(function (k) { return h('span', { class: 'kw-chip', text: k.charAt(0) === '#' ? k : '#' + k }); })) : null);
  }

  function drawTop(r) {
    var head = h('div', { class: 'card-head' }, h('h2', { id: 'top-h', text: '주목 기업' }),
      h('a', { class: 'right', href: 'radar.html', text: '기업 레이더 전체' }));
    if (!r.ok) { D.set(top, head, D.fail(r.e)); return; }
    if (!r.v.length) { D.set(top, head, D.empty('점수를 계산할 기업이 없습니다.')); return; }
    var CATK = { '혁신의료기기 지정': 'permit', '평가 유예': 'permit', '신의료기술 평가': 'permit', '디지털의료기기 허가': 'permit', '임상시험 승인': 'research', '투자': 'market', '자금 조달': 'disclosure', '계약·수주': 'disclosure' };
    D.set(top, head, h('div', { class: 'coms' }, r.v.slice(0, 6).map(function (c) {
      var cat = CATK[c.recent_signal] || 'company';
      return h('div', { class: 'com cat-' + cat + '-top' },
        h('div', { class: 'h' }, h('a', { class: 'company-link cname', href: D.companyHref(c.company_id), text: c.company_name }),
          c.has_innovation ? h('span', { class: 'mini', text: '★ 혁신 지정' }) : null, h('span', { class: 'mini', text: c.rank + '위' })),
        h('div', { class: 'scoreline' }, h('b', { text: c.total }), h('span', { class: 'note', text: '/ 100' }),
          h('span', { class: 'meter small' }, D.width(h('span', { class: 'b1' }), c.total)), delta(c.delta)),
        h('span', { class: 'note', text: c.recent_signal ? '최근 ' + c.recent_signal + ' · ' + D.fmt(c.recent_date) : '최근 신호 없음' }));
    })));
  }
  function delta(n) {
    if (n > 0) return h('span', { class: 'delta-up', text: '▲ ' + n });
    if (n < 0) return h('span', { class: 'delta-down', text: '▼ ' + Math.abs(n) });
    return h('span', { class: 'delta-same', text: '–' });
  }

  // 시그널 근거: 그 키워드로 최근 7일 많이 보도된 소식 (뉴스는 언론사 원문 새 창, 나머지는 대시보드 정보 보기)
  function openEvidence(x, ai, list) {
    var dlg = h('dialog', { class: 'dialog wide', 'aria-labelledby': 'ev-dlg-h' },
      h('div', { class: 'card-head' }, h('h2', { id: 'ev-dlg-h', text: x.keyword + ' · 근거' }),
        h('span', { class: 'note', text: '최근 7일 기사 ' + x.articles_now + '건 (지난주 ' + x.articles_prev + ') · 많이 보도된 순' }),
        h('button', { type: 'button', class: 'btn small right', text: '닫기', onclick: function () { dlg.close(); } })),
      ai.line ? h('p', { class: 'sig-line' }, D.markText(ai.line, ai.highlights)) : null,
      ai.evidence ? h('p', { class: 'note', text: '근거: ' + ai.evidence }) : null,
      h('ul', { class: 'ev-list' }, list.map(function (n) {
        var at = D.briefHref(n.item_key, n.url, n.company_id) || {};
        at.text = D.clean(n.title) || '(제목 없음)';
        return h('li', null, h('a', at), n.cluster_size > 1 ? h('span', { class: 'kn-dup', text: ' 외 ' + (n.cluster_size - 1) + '건' }) : null,
          h('span', { class: 'note', text: ' · ' + [n.company_name, n.source_label, D.fmt(n.item_date)].filter(Boolean).join(' · ') }));
      })),
      h('p', { class: 'note' }, h('a', { href: 'market.html', text: '뉴스 화면에서 더 보기 ›' })));
    dlg.addEventListener('close', function () { dlg.remove(); });
    document.body.appendChild(dlg);
    dlg.showModal();
  }

  // 분야별 주요 소식: 핵심 키워드마다 최근 7일 많이 보도된 순 3건 (칼럼·주가 기사 제외), 두 단. 제목은 원문(새 창)
  // 분야별 주요 소식 (2026-12-02): 뉴스 탭과 같은 기사·같은 분류 (핵심 키워드와는 따로)
  //   언론사 우선순위에 있는 매체 기사만. 분류(뉴스 탭 칸 순서)마다 5건 + [더보기]. 분류 안은 최신순, 0건 분류는 안 보임
  //   같은 기사 묶음은 1건(외 N건). 경쟁사·파트너사는 언론사당 3건·모두 10건 (DB summary_news_raw). 칼럼·사설·주가 기사는 뺌
  var NEWS_PER = 5;
  var newsOpen = {};
  // 분류마다 다른 색 (nk-0 ~ nk-6 = 뉴스 탭 칸 순서)
  var NEWS_KINDS_ORDER = ['인허가·정책', '투자', '병원·임상', '연구·R&D', '제품·출시', '전시·해외', '경쟁사·파트너사'];
  function nkClass(kind) { var i = NEWS_KINDS_ORDER.indexOf(kind); return 'nk-' + (i < 0 ? 6 : i); }
  function drawNews(r, from, to) {
    var q = '?per=range&from=' + from + '&to=' + to;
    var head = h('div', { class: 'card-head' }, h('h2', { id: 'news-h', text: '분야별 주요 소식' }),
      h('span', { class: 'note', text: '제목을 누르면 언론사 원문(새 창)' }),
      h('a', { class: 'right', href: 'market.html' + q, text: '뉴스 전체 ›' }));
    if (!r.ok) { D.set(news, head, D.fail(r.e)); return; }
    if (!r.v.length) { D.set(news, head, D.empty('이 기간에 우선순위 언론사의 뉴스가 없습니다.')); return; }
    // 한 줄: [분류 칩] 언론사 | 제목 (외 N건) | 날짜 — 두 단 격자라 왼쪽·오른쪽 줄 높이가 같게 맞춰짐
    function row(n) {
      var at = D.briefHref(n.item_key, n.url, n.company_id) || {};
      at.class = 'kn2-title'; at.text = D.clean(n.title) || '(제목 없음)';
      return h('div', { class: 'kn2-row' },
        h('span', { class: 'kn2-chip ' + nkClass(n.kind), text: n.kind }),
        h('span', { class: 'kn2-press', title: n.source_label || '', text: n.source_label || '' }),
        h('span', { class: 'kn2-main' }, h('a', at), n.cluster_size > 1 ? h('span', { class: 'kn2-dup', text: '외 ' + (n.cluster_size - 1) + '건' }) : null),
        h('span', { class: 'kn2-date', text: D.fmt(n.item_date).replace(/\(.\)$/, '') }));
    }
    var order = [], by = {};
    r.v.forEach(function (n) { if (!by[n.kind]) { by[n.kind] = []; order.push(n.kind); } by[n.kind].push(n); });
    var secs = order.map(function (k) {
      var list = by[k], sec = h('div', { class: 'kn2-sec ' + nkClass(k) });
      function draw() {
        var open = !!newsOpen[k];
        D.set(sec,
          h('div', { class: 'kn2-head' },
            h('a', { class: 'kn2-name', href: 'market.html' + q + '&kind=' + encodeURIComponent(k), title: '뉴스 탭에서 ' + k + ' 보기' }, k, h('b', { text: String(list.length) })),
            list.length > NEWS_PER ? h('button', { type: 'button', class: 'kn2-more', 'aria-expanded': open ? 'true' : 'false',
              text: open ? '▲ 접기' : '▼ 더보기 (' + (list.length - NEWS_PER) + ')', onclick: function () { newsOpen[k] = !open; draw(); } }) : null),
          h('div', { class: 'kn2-grid' }, (open ? list : list.slice(0, NEWS_PER)).map(row)));
      }
      draw();
      return sec;
    });
    D.set(news, head, h('div', { class: 'kn2' }, secs));
  }
})();
