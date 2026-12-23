/* 시그널 상세 (2026-12-23): 핵심 키워드 하나 (?kw=연속혈당·당뇨&tab=papers&date=YYYY-MM-DD)
   [제목 · 연구 상태] [탭: 기사 N / 연구/과제 N]
   기사: 최근 7일 기사 묶음 (많이 실린 순)
   연구/과제: 12개월 학술 논문 (관련도 중간 이상) — 한국어/원문, 등급 칩, A·B 2편씩 + 더 보기, C·D 접어 두고 1편 미리보기
   정렬: 등급 → 관련도 → 최신 (DB 에서 정렬해 옴) */
(async function () {
  'use strict';
  var main = await D.boot('summary');
  if (!main) return;
  var h = D.h;
  var qs = new URLSearchParams(location.search);
  var kw = qs.get('kw') || '';
  var date = /^\d{4}-\d{2}-\d{2}$/.test(qs.get('date') || '') ? qs.get('date') : D.today();
  var tab = qs.get('tab') === 'papers' ? 'papers' : 'news';
  var lang = 'ko', gradeOn = 'all';
  var SECTIONS = [
    ['A', 'A 인과 입증', '메타분석 · RCT', 2],
    ['B', 'B 실사용 근거', '코호트 · RWE · 비무작위', 2],
    ['CD', 'C·D 초기·참고 근거', '단면 · 파일럿 · 리뷰 · 프로토콜', 0]
  ];
  var opened = {};  // 'A' → 더 보기 펼침

  function back() { return h('a', { class: 'btn small', href: 'index.html' + (qs.get('date') ? '?date=' + date : '') }, D.svg('M15 5l-7 7 7 7', 20), 'SUMMARY'); }
  if (!kw) { D.set(main, back(), D.empty('시그널(핵심 키워드)을 고르지 않았습니다.')); return; }
  document.title = kw + ' · 시그널 · D*Find';
  D.set(main, back(), D.loading());
  var r;
  try { r = await D.rpc('dash_signal_detail', { p_keyword: kw, p_date: date, p_months: 12 }); } catch (e) { D.set(main, back(), D.fail(e)); return; }
  if (!r) { D.set(main, back(), D.empty('\'' + kw + '\' 은(는) 등록된 핵심 키워드가 아닙니다. 관리자 › 키워드 관리에서 확인하세요.')); return; }
  var st = r.stats || {}, papers = r.papers || [], news = r.news || [];
  var body = h('div', { class: 'sig-body' });

  var cnt = { all: papers.length, A: 0, B: 0, C: 0, D: 0 };
  papers.forEach(function (p) { if (cnt[p.grade] !== undefined) cnt[p.grade] += 1; });

  function tabBtn(id, label, n) {
    return h('button', { type: 'button', role: 'tab', class: 'tab' + (tab === id ? ' on' : ''), 'aria-selected': String(tab === id),
      onclick: function () { tab = id; qs.set('tab', id); history.replaceState(null, '', '?' + qs.toString()); draw(); } },
      label, h('b', { text: ' ' + D.num(n) }));
  }

  function newsView() {
    if (!news.length) return D.empty('최근 7일 이 키워드 기사가 없습니다.');
    return h('div', { class: 'list' }, news.map(function (n) {
      return h('div', { class: 'list-item' },
        h('div', { class: 'list-meta' }, n.kind ? D.badge(n.kind, 'gray') : null, D.companyLink(n.company_id, n.company_name),
          h('span', { text: [D.fmt(n.item_date), n.source_label].filter(Boolean).join(' · ') }),
          n.cluster_size > 1 ? h('span', { class: 'note', text: '비슷한 기사 ' + n.cluster_size + '건' }) : null),
        h('a', { class: 'list-title', href: D.itemHref(n.item_key), text: D.clean(n.title) || '(제목 없음)' }),
        n.url ? h('span', { class: 'list-links' }, h('a', { href: n.url, target: '_blank', rel: 'noopener noreferrer', text: '원문 보기' })) : null);
    }));
  }

  function paperRow(p) {
    var ko = lang === 'ko' && p.title_ko;
    var terms = (p.terms || []).slice(0, 4), kws = (p.keywords || []).slice(0, 3);
    return h('article', { class: 'sp-row' },
      D.gradeBadge(p.grade, p.design, { box: true }),
      h('div', { class: 'sp-main' },
        h('a', { class: 'sp-title', href: D.itemHref(p.item_key), lang: ko ? 'ko' : 'en', text: ko ? p.title_ko : D.clean(p.title) }),
        ko ? h('span', { class: 'paper-en', lang: 'en', text: D.clean(p.title) }) : null,
        D.paperLine(p) || (p.summary_line ? null : h('p', { class: 'paper-line none', text: '한 줄 요약 전 · 관리자 › 오늘의 결론 입력 › 학술 논문 정리' })),
        D.paperMeta(p),
        h('p', { class: 'sp-rel' }, h('span', { 'aria-hidden': 'true', text: '🔗 ' }),
          terms.length ? '연관: ' + terms.join(', ') : null,
          kws.map(function (k) { return h('span', { class: 'kw-tag', text: '#' + k }); }),
          p.url ? h('a', { href: p.url, target: '_blank', rel: 'noopener noreferrer', text: '원본 보기 (PubMed)' }) : null)),
      D.paperUse(p) || h('div', { class: 'paper-use empty' }));
  }

  function section(sec) {
    var list = papers.filter(function (p) { return sec[0] === 'CD' ? (p.grade === 'C' || p.grade === 'D' || !p.grade) : p.grade === sec[0]; });
    if (gradeOn !== 'all') list = list.filter(function (p) { return p.grade === gradeOn; });
    if (!list.length) return null;
    var key = sec[0], show = gradeOn !== 'all' || opened[key] ? list : list.slice(0, sec[3]);
    var head = h('h3', { class: 'sp-h sp-h-' + key }, sec[1], h('small', { text: ' ' + sec[2] + ' · ' + list.length + '편' }));
    if (key === 'CD' && gradeOn === 'all' && !opened.CD) {
      // 접힌 상태: 관련도 가장 높은 1편 미리보기 (DB 정렬이 등급 → 관련도라 C 다음 D, 관련도 높음이 먼저)
      var best = list.slice().sort(function (a, b) { return (b.relevance === 'high') - (a.relevance === 'high'); })[0];
      return h('section', { class: 'sp-sec folded' }, head, h('div', { class: 'sp-preview' }, paperRow(best)),
        h('button', { type: 'button', class: 'btn small sp-more', onclick: function () { opened.CD = true; draw(); } }, 'C·D ' + list.length + '편 펼치기'));
    }
    return h('section', { class: 'sp-sec' }, head, show.map(paperRow),
      list.length > show.length ? h('button', { type: 'button', class: 'btn small sp-more', onclick: function () { opened[key] = true; draw(); } },
        key + '등급 ' + (list.length - show.length) + '편 더 보기') : null);
  }

  function papersView() {
    if (!papers.length) return D.empty('최근 12개월 이 키워드와 관련도 중간 이상인 논문이 없습니다.');
    var chips = h('div', { class: 'grade-chips', role: 'group', 'aria-label': '근거 등급' }, ['all', 'A', 'B', 'C', 'D'].map(function (g) {
      return h('button', { type: 'button', class: 'chip' + (gradeOn === g ? ' on' : '') + (g !== 'all' ? ' g' + g : ''), 'aria-pressed': String(gradeOn === g),
        disabled: g !== 'all' && !cnt[g] ? '' : null, onclick: function () { gradeOn = g; draw(); } },
        g === 'all' ? '전체' : g, h('b', { text: ' ' + cnt[g] }));
    }));
    var toggle = h('div', { class: 'seg', role: 'group', 'aria-label': '제목 언어' }, [['ko', '한국어'], ['en', '원문']].map(function (x) {
      return h('button', { type: 'button', class: lang === x[0] ? 'on' : '', 'aria-pressed': String(lang === x[0]), onclick: function () { lang = x[0]; draw(); }, text: x[1] });
    }));
    return [h('div', { class: 'sp-tools' }, chips, h('span', { class: 'note grow', text: '정렬: 등급 → 관련도 → 최신' }), toggle),
      SECTIONS.map(section)];
  }

  function draw() {
    D.set(body, h('div', { class: 'tabs', role: 'tablist' }, tabBtn('news', '기사', r.news_articles || news.length), tabBtn('papers', '연구/과제', papers.length)),
      tab === 'papers' ? papersView() : newsView());
  }

  var g = { A: st.a || 0, B: st.b || 0, C: st.c || 0, D: st.d || 0 };
  D.set(main, back(),
    h('header', { class: 'top' }, h('div', { class: 'grow' },
      h('h1', { text: kw }),
      h('p', { class: 'sub' },
        st.status ? h('span', { class: 'rs-status st-' + String(st.status).replace(/[^가-힣]/g, ''), text: st.status }) : null,
        ' 기사 최근 7일 ' + D.num(st.articles_now || 0) + '건 (직전 7일 ' + D.num(st.articles_prev || 0) + ')',
        ' · 논문 12개월 ' + D.num(st.papers_12m || 0) + '편',
        st.papers_12m ? ' (A ' + g.A + ' · B ' + g.B + ' · C ' + g.C + ' · D ' + g.D + ')' : '',
        h('span', { class: 'note', text: ' · 기준일 ' + D.fmt(date) })))),
    body);
  draw();
})();
