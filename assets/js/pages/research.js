/* 06 연구·과제 (2026-12-14 다시 엶): 임상시험 승인(이머디) · 학술 논문(PubMed, 한국 소속 저자)
   R&D 과제(NTIS)는 인증키가 등록 IP 에서만 되어 보류 — 고정 IP 실행 환경이 생기면 같은 화면에 나옴
   [주차별 건수] [조회: 기간·검색어·종류] [종류별 칸] [목록] — 뉴스 속 연구 소식은 뉴스 화면에서
   2026-12-23 학술 논문 목록 = 목업 2 등급 보기 (paper-view.js): 시그널 칩 · 등급 칩 · A/B 구간 · C·D 접기 · 활용/보완/기업 */
(function () {
  'use strict';
  var h = D.h;
  var topicOn = 'all';  // 시그널(핵심 키워드) 칩

  function paperOf(f, ai) {
    var p = Object.assign({ item_key: f.item_key, title: f.title, item_date: f.item_date, url: f.url }, ai || {});
    if (!p.topic && p.relevance_topic) p.topic = p.relevance_topic;
    if (!p.terms && p.relevance_terms) p.terms = p.relevance_terms;
    return p;
  }

  function renderList(card, groups, ctx, api) {
    var rows = groups.map(function (g) { return g.f; });
    var paperRows = rows.filter(function (f) { return /^pubmed:/.test(f.item_key); });
    var others = groups.filter(function (g) { return !/^pubmed:/.test(g.f.item_key); });
    var papers = paperRows.map(function (f) { return paperOf(f, (ctx.papers || {})[f.item_key]); });

    // 시그널 칩: 이 기간 논문에 나온 핵심 키워드 (관련도 중간 이상), 누르면 그 시그널만 · 시그널 상세로 가는 링크
    var tc = {};
    papers.forEach(function (p) { if (p.topic && (p.relevance === 'high' || p.relevance === 'mid')) tc[p.topic] = (tc[p.topic] || 0) + 1; });
    var topics = Object.keys(tc).sort(function (a, b) { return tc[b] - tc[a]; });
    if (topicOn !== 'all' && !tc[topicOn]) topicOn = 'all';
    var shown = topicOn === 'all' ? papers : papers.filter(function (p) { return p.topic === topicOn && (p.relevance === 'high' || p.relevance === 'mid'); });
    var topicBar = topics.length ? h('div', { class: 'pgv-topics', role: 'group', 'aria-label': '시그널' },
      h('span', { class: 'note', text: '시그널' }),
      [['all', '전체']].concat(topics.map(function (t) { return [t, t]; })).map(function (x) {
        return h('button', { type: 'button', class: 'pgv-chip' + (topicOn === x[0] ? ' on' : ''), 'aria-pressed': String(topicOn === x[0]),
          onclick: function () { topicOn = x[0]; api.redraw(); } }, x[1], x[0] !== 'all' ? h('b', { text: ' ' + tc[x[0]] }) : null);
      }),
      topicOn !== 'all' ? h('a', { class: 'right', href: 'signal.html?kw=' + encodeURIComponent(topicOn) + '&tab=papers', text: topicOn + ' 시그널 상세 (12개월) ›' }) : null) : null;

    var paperPart = paperRows.length ? [
      h('div', { class: 'card-head' }, h('h2', { id: 'list-h', text: '학술 논문' }),
        h('span', { class: 'note', text: shown.length + '편' + (topicOn !== 'all' ? ' · ' + topicOn : '') })),
      topicBar,
      D.paperGradeView(shown, { emptyText: '이 시그널의 논문이 없습니다.' })] : null;
    var otherPart = others.length ? [
      h('div', { class: 'card-head' + (paperRows.length ? ' sp-split' : '') }, h('h2', { id: paperRows.length ? 'list-h2' : 'list-h', text: ctx.kind === 'all' ? '임상시험 승인·기타' : ctx.kind }),
        h('span', { class: 'note', text: others.length + '건 · 최신순' })),
      others.slice(0, ctx.shown).map(function (g) { return D.listEntry(g, ctx); }),
      others.length > ctx.shown ? h('button', { type: 'button', class: 'btn more', text: '60건 더 보기', onclick: function () { ctx.shown += 60; api.redraw(); } }) : null] : null;
    D.set(card, paperPart, otherPart,
      !paperRows.length && !others.length ? D.empty(ctx.q ? '"' + ctx.q + '" 이(가) 들어간 정보가 없습니다.' : '이 기간에 임상시험 승인·학술 논문이 없습니다.') : null);
  }

  D.categoryPage({
    page: 'research', category: 'research', dot: 'research', title: '연구·과제', defaultPer: '30',
    news: 'exclude',
    extra: function () { return D.paperAiCard(); },  // 논문 정리 현황 · 관리자 [Claude 앱으로 정리하기]
    only: function (f) { return !/^news:/.test(f.item_key); },
    renderList: renderList,
    sub: '임상시험 승인과 학술 논문으로 기업의 기술 단계를 봅니다 (임상: 이머디 · 논문: PubMed)',
    kinds: ['임상시험 승인', '임상시험 승인 정보공개', '학술 논문', '국가R&D 과제'],
    kindNotes: { '임상시험 승인': '출처: 이머디 (식약처 임상시험 승인)', '임상시험 승인 정보공개': '출처: 이머디 (정보공개 목록)', '학술 논문': '출처: PubMed (한국 소속 저자)', '국가R&D 과제': '준비 중' },
    searchHint: '기업·제목·초록·저자 소속', emptyText: '이 기간에 임상시험 승인·학술 논문이 없습니다.'
  });
})();
