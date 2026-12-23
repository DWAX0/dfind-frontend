/* 시그널 상세 (2026-12-23): 핵심 키워드 하나 (?kw=연속혈당·당뇨&tab=papers&date=YYYY-MM-DD)
   [제목 · 연구 상태] [탭: 기사 N / 연구/과제 N]
   기사: 최근 7일 기사 묶음 (많이 실린 순)
   연구/과제: 12개월 학술 논문 (관련도 중간 이상) — 등급 보기는 paper-view.js (연구·과제 화면과 같음) */
(async function () {
  'use strict';
  var main = await D.boot('summary');
  if (!main) return;
  var h = D.h;
  var qs = new URLSearchParams(location.search);
  var kw = qs.get('kw') || '';
  var date = /^\d{4}-\d{2}-\d{2}$/.test(qs.get('date') || '') ? qs.get('date') : D.today();
  var tab = qs.get('tab') === 'papers' ? 'papers' : 'news';

  function back() { return h('a', { class: 'btn small', href: 'index.html' + (qs.get('date') ? '?date=' + date : '') }, D.svg('M15 5l-7 7 7 7', 20), 'SUMMARY'); }
  if (!kw) { D.set(main, back(), D.empty('시그널(핵심 키워드)을 고르지 않았습니다.')); return; }
  document.title = kw + ' · 시그널 · D*Find';
  D.set(main, back(), D.loading());
  var r;
  try { r = await D.rpc('dash_signal_detail', { p_keyword: kw, p_date: date, p_months: 12 }); } catch (e) { D.set(main, back(), D.fail(e)); return; }
  if (!r) { D.set(main, back(), D.empty('\'' + kw + '\' 은(는) 등록된 핵심 키워드가 아닙니다. 관리자 › 키워드 관리에서 확인하세요.')); return; }
  var st = r.stats || {}, papers = r.papers || [], news = r.news || [];
  var body = h('div', { class: 'sig-body' });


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

  var paperView = null;  // 등급 보기는 한 번 만들고 탭을 오가도 상태(등급 칩·펼침·언어) 유지
  function papersView() {
    if (!paperView) paperView = D.paperGradeView(papers, { emptyText: '최근 12개월 이 키워드와 관련도 중간 이상인 논문이 없습니다.' });
    return paperView;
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
