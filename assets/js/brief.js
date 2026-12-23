/* 오늘의 결론 v3 그리기 (SUMMARY 화면 · 관리자 › 오늘의 결론 입력 미리 보기가 같이 씀)
   brief = 프롬프트 v3 답을 DB(brief_resolve_raw)가 풀어 둔 것: headline · columns(4칸) · tech_detection · market_signals · today_keywords
   brief 가 없는 날(규칙 방식·예전 결론)은 conclusions 문장으로 같은 모양을 만들어 보여 줌 (D.briefOf) */
(function () {
  'use strict';
  var h = D.h;
  var COLS = [['reg', '인허가·제도'], ['inv', '투자·자금'], ['ch', '병원·해외'], ['risk', '리스크']];
  // 규칙 결론을 칸에 나눌 때: 근거 정보의 종류 → 칸 (나머지는 인허가·제도)
  var KIND_COL = {
    '투자': 'inv', '자금 조달': 'inv', 'R&D 과제': 'inv', '연구·R&D': 'inv', '국가R&D 과제': 'inv', '논문·연구': 'inv',
    '병원·임상': 'ch', '병원 협력': 'ch', '전시·해외': 'ch', '계약·수주': 'ch', '임상시험 승인': 'ch', '제품·출시': 'ch',
    '병원 입찰 공고': 'ch', '공공 입찰 공고': 'ch', '공공 조달 낙찰': 'ch',
    '경쟁사·파트너사': 'risk', '지배구조': 'risk', '실적': 'risk'
  };
  D.BRIEF_COLS = COLS;
  /* 한 줄 결론: 강조 단어 형광펜 + ' — ' 뒤(해석·행동 제안)는 회색 (목업 1) */
  D.markLine = function (text, words) {
    var t = String(text || ''), i = t.indexOf(' — ');
    if (i < 0) return D.markText(t, words);
    return D.markText(t.slice(0, i), words).concat([h('span', { class: 'btail', text: ' — ' }, D.markText(t.slice(i + 3), words))]);
  };

  /* 글 안의 강조 단어를 형광펜으로 (긴 낱말 먼저, 겹치면 앞의 것) */
  D.markText = function (text, words) {
    var t = String(text || '');
    var ws = (words || []).filter(function (w) { return w && String(w).trim(); }).map(String)
      .sort(function (a, b) { return b.length - a.length; });
    if (!ws.length) return [document.createTextNode(t)];
    var spans = [];
    ws.forEach(function (w) {
      var i = t.indexOf(w);
      if (i < 0) return;
      var j = i + w.length;
      if (spans.some(function (s) { return i < s[1] && j > s[0]; })) return;
      spans.push([i, j]);
    });
    spans.sort(function (a, b) { return a[0] - b[0]; });
    var out = [], last = 0;
    spans.forEach(function (s) {
      if (s[0] > last) out.push(document.createTextNode(t.slice(last, s[0])));
      out.push(h('mark', { class: 'hl', text: t.slice(s[0], s[1]) }));
      last = s[1];
    });
    if (last < t.length) out.push(document.createTextNode(t.slice(last)));
    return out;
  };
  function starWords(text) {
    var out = [], re = /\*\*(.+?)\*\*/g, m;
    while ((m = re.exec(String(text || '')))) out.push(m[1]);
    return out;
  }
  function md(s) { return s ? Number(String(s).slice(5, 7)) + '/' + Number(String(s).slice(8, 10)) : ''; }

  /* daily_summaries 한 줄 → brief (v3 이면 그대로, 아니면 결론 문장으로 같은 모양) */
  D.briefOf = function (row) {
    if (!row) return null;
    if (row.brief && row.brief.version) return row.brief;
    var concl = (row.conclusions || []).filter(function (c) { return c && c.text; });
    if (!concl.length) return null;
    var by = {};
    concl.forEach(function (c) {
      var r0 = (c.refs || [])[0] || {};
      var key = KIND_COL[r0.kind] || 'reg';
      (by[key] = by[key] || []).push({
        title: r0.company_name || r0.kind || '', line: D.plain(c.text), highlights: starWords(c.text), is_first_seen: false,
        evidence: (c.refs || []).slice(0, 2).map(function (r) {
          return { item_id: r.item_key, title: r.title, url: r.url, press: r.kind || '', date: md(r.item_date), company_id: r.company_id };
        })
      });
    });
    return {
      version: 0, rule: true, headline: D.plain(concl[0].text), headline_highlights: starWords(concl[0].text),
      columns: COLS.map(function (c) { return { key: c[0], title: c[1], issues: (by[c[0]] || []).slice(0, 2) }; }),
      tech_detection: null, market_signals: [], today_keywords: []
    };
  };

  // 뉴스는 언론사 원문(새 창), 그 밖(허가·지정·공시 등)은 대시보드 정보 보기
  //   (식약처 게시판 주소는 바로 열면 '서버처리중 오류(500)'가 나는 경우가 있어 대시보드 화면을 거침 — 거기서 원본 보기)
  function isNews(id) { return /^news:/.test(id || ''); }
  D.briefHref = function (id, url, companyId) {
    if (isNews(id) && url) return { href: url, target: '_blank', rel: 'noopener noreferrer', title: '언론사 원문 (새 창)' };
    if (D.isRegKey(id)) return { href: D.regHref(id, companyId), title: '기업 정보 › 허가 제품' };  // 대장 엑셀에서 뽑은 허가 제품
    if (id) return { href: D.itemHref(id), title: '대시보드에서 자세히 보기' };
    return url ? { href: url, target: '_blank', rel: 'noopener noreferrer' } : null;
  };
  function evLink(e) {
    var label = [e.press, e.date].filter(Boolean).join(' ');
    var at = D.briefHref(e.item_id, e.url, e.company_id);
    if (!at) return h('span', { text: label });
    at.text = label || '원문';
    if (e.title) at.title = e.title;
    return h('a', at);
  }
  function newPill() { return h('span', { class: 'new-pill', text: 'NEW' }); }

  /* 헤드라인 + 4칸 */
  D.briefView = function (b) {
    if (!b) return D.empty('이날 결론이 아직 없습니다.');
    var cols = COLS.map(function (c) {
      var col = (b.columns || []).filter(function (x) { return x.key === c[0]; })[0] || { issues: [] };
      var issues = col.issues || [];
      return h('div', { class: 'bcol bcol-' + c[0] }, h('h3', { text: c[1] }),
        issues.length ? issues.map(function (it) {
          return h('div', { class: 'bissue' },
            it.title ? h('h4', null, it.title, it.is_first_seen ? newPill() : null) : null,
            h('p', null, D.markLine(it.line, it.highlights)),
            (it.evidence || []).length ? h('div', { class: 'bev' }, (it.evidence || []).map(function (e, i) {
              return [i ? h('span', { class: 'sep', text: ' · ' }) : null, evLink(e)];
            })) : null,
            researchLine(it.research));
        }) : h('p', { class: 'note', text: '해당 소식 없음' }));
    });
    return [h('p', { class: 'bheadline' }, D.markText(b.headline, b.headline_highlights)), h('div', { class: 'bcols' }, cols)];
  };

  /* 2026-12-23 이슈별 학술 근거 한 줄 (결론 v2): [등급] 학술 근거 N편 · 핵심 결과 → 시그널 상세 › 연구/과제 */
  function researchLine(r) {
    if (!r || !r.line) return null;
    var href = r.keyword ? 'signal.html?kw=' + encodeURIComponent(r.keyword) + '&tab=papers'
      : (r.evidence && r.evidence[0] && r.evidence[0].item_key ? D.itemHref(r.evidence[0].item_key) : 'research.html');
    return h('a', { class: 'bres', href: href, title: (r.evidence || []).map(function (e) {
      return [e.title_ko, [e.design, e.n, e.journal, e.date].filter(Boolean).join(' · ')].filter(Boolean).join(' — ');
    }).join('\n') }, D.gradeBadge(r.grade, null), h('span', { class: 'bres-ico', 'aria-hidden': 'true', text: '📄' }),
      h('span', null, (/^학술 근거/.test(r.line) || !r.count ? '' : '학술 근거 ' + r.count + '편 · '), D.markText(r.line, r.highlights)));
  }
  /* 연구·근거 섹션 (조건에 맞는 논문이 있을 때만, 0~2건): 국내 기업 등장 · 첫 A등급 · 기사와 상충 */
  var RH = { domestic_company: ['국내 기업 등장', 'dom'], first_a_grade: ['첫 A등급', 'firsta'], conflicts_news: ['기사와 상충', 'conf'] };
  D.researchHighlights = function (list) {
    list = Array.isArray(list) ? list : ((list && list.research_highlights) || []);
    if (!list.length) return null;
    return h('section', { class: 'rh-band', 'aria-labelledby': 'rh-h' },
      h('div', { class: 'rh-head' }, h('span', { class: 'rh-pill', text: '연구·근거' }),
        h('h3', { id: 'rh-h', text: '오늘 주목할 논문 ' + list.length + '건' }),
        h('a', { class: 'right', href: 'research.html', text: '연구/과제 전체 보기 ›' })),
      h('div', { class: 'rh-cards' }, list.map(function (x) {
        var ev = (x.evidence || [])[0] || {}, r = RH[x.reason] || ['', ''];
        return h('article', { class: 'rh-card' },
          r[0] ? h('span', { class: 'rh-tag ' + r[1], text: r[0] }) : null,
          h('h4', null, ev.item_key ? h('a', { href: D.itemHref(ev.item_key), text: x.title || ev.title_ko || '' }) : (x.title || '')),
          h('p', null, D.markLine(x.line, x.highlights)),
          h('p', { class: 'rh-meta' }, D.gradeBadge(ev.grade, ev.design),
            ' ' + [ev.design, ev.n, ev.country, ev.journal, ev.date].filter(Boolean).join(' · ')));
      })));
  };

  /* 신기술 확보 감지 한 줄: [배지] 기업 · 한 줄 · 날짜 · NEW */
  D.techRow = function (x, side) {
    return h('div', { class: 'tech-row' },
      h('span', { class: 'tech-badge ' + side + (/허가/.test(x.badge || '') ? ' ok' : ''), text: x.badge || x.kind || '' }),
      x.company ? (x.company_id ? h('a', { class: 'tech-co', href: D.companyHref(x.company_id), text: x.company }) : h('b', { class: 'tech-co', text: x.company })) : null,
      (function () {
        var at = D.briefHref(x.item_id, x.url, x.company_id);
        if (!at) return h('span', { class: 'tech-desc', text: x.desc || '' });
        at.class = 'tech-desc'; at.text = x.desc || x.badge || '자세히';
        return h('a', at);
      })(),
      h('span', { class: 'when', text: x.date || '' }), x.is_first_seen ? newPill() : null);
  };
})();
