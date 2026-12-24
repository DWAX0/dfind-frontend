/* 학술 논문 등급 보기 (2026-12-23, 목업 2 · 연구/과제 탭) — 연구·과제 화면과 시그널 상세가 같이 씀
   ① 한국어/원문 (기본 한국어, 한국어일 때 원제는 제목 아래 회색 작은 글씨)
   ② 근거 등급 정사각형 배지(등급 + 연구 설계), 마우스를 올리면 A~D 기준 (core.js D.gradeBadge)
   ③ 한 줄 요약(핵심 구절 노란 강조) ④ 메타 한 줄(표본·기간·국가·저널·일자·관련도) ⑤ 오른쪽 활용·보완·기업(국내 표시)
   ⑥ 등급 칩(전체/A/B/C/D + 편수, 누르면 그 등급만) ⑦ A 인과 입증 / B 실사용 근거 구간(구간 안 관련도순, 2편 + 더 보기),
      C·D '초기·참고 근거'는 접어 두고 관련도 높은 1편 제목 미리보기
   papers: [{ item_key, title, title_ko, grade, design, summary_line, highlight, n, period, country, journal, item_date,
              relevance, terms, keywords, url, use_note, gap_note, companies }] */
(function () {
  'use strict';
  var h = D.h;
  var SECTIONS = [
    ['A', '인과 입증', '메타분석 · RCT'],
    ['B', '실사용 근거', '코호트 · RWE · 비무작위'],
    ['CD', '초기·참고 근거', '파일럿 · 단면 · 질적 연구 · 리뷰 · 의견']
  ];
  var REL_RANK = { high: 0, mid: 1, low: 2 };
  function relRank(p) { return REL_RANK[p.relevance] === undefined ? 3 : REL_RANK[p.relevance]; }
  function gradeOf(p) { return /^[ABCD]$/.test(p.grade || '') ? p.grade : 'D'; }
  // 등급 → 관련도 → 최신
  function sortPapers(list) {
    return list.slice().sort(function (a, b) {
      return gradeOf(a).localeCompare(gradeOf(b)) || relRank(a) - relRank(b) || String(b.item_date || '').localeCompare(String(a.item_date || ''));
    });
  }
  function sm(g) { return h('span', { class: 'grade-sm g' + g, text: g }); }

  D.paperGradeView = function (papers, opts) {
    var o = opts || {};
    var root = h('div', { class: 'pgv' });
    var st = { lang: 'ko', grade: 'all', open: {} };
    var all = sortPapers(papers || []);
    var cnt = { all: all.length, A: 0, B: 0, C: 0, D: 0 };
    all.forEach(function (p) { cnt[gradeOf(p)] += 1; });

    function row(p) {
      var ko = st.lang === 'ko' && p.title_ko;
      var terms = (p.terms || []).slice(0, 4), kws = (p.keywords || []).slice(0, 3);
      var rel = { high: '관련도 높음', mid: '관련도 중간' }[p.relevance];
      var meta = [p.n ? h('b', { text: p.n }) : null, p.period, p.country, p.journal, p.item_date ? D.fmt(p.item_date) : null].filter(Boolean);
      return h('article', { class: 'sp-row' },
        D.gradeBadge(p.grade, p.design, { box: true }),
        h('div', { class: 'sp-main' },
          h('a', { class: 'sp-title', href: D.itemHref(p.item_key), lang: ko ? 'ko' : 'en', text: ko ? p.title_ko : D.clean(p.title || p.title_ko || '') }),
          ko ? h('span', { class: 'paper-en', lang: 'en', text: D.clean(p.title || '') }) : null,
          D.paperLine(p),
          h('p', { class: 'paper-meta' }, meta.map(function (x, i) { return [i ? h('span', { class: 'sep', text: '·' }) : null, x]; }),
            rel ? [meta.length ? h('span', { class: 'sep', text: '·' }) : null, h('span', { class: 'rel-' + p.relevance, text: rel })] : null),
          h('p', { class: 'sp-rel' }, h('span', { 'aria-hidden': 'true', text: '🔗' }),
            terms.length ? h('span', { text: '연관: ' + terms.join(', ') }) : null,
            kws.length ? h('span', { class: 'kw-tags', text: kws.map(function (k) { return '#' + k.replace(/\s+/g, ''); }).join(' ') }) : null,
            p.url ? h('a', { href: p.url, target: '_blank', rel: 'noopener noreferrer', text: '원본 보기 (PubMed)' }) : null)),
        useCol(p));
    }
    function useCol(p) {
      var cos = (p.companies || []).filter(function (c) { return c && c.name; });
      if (!p.use_note && !p.gap_note && !cos.length) return h('div', { class: 'sp-use empty' });
      return h('dl', { class: 'sp-use' },
        p.use_note ? [h('dt', { class: 'u-use', text: '활용' }), h('dd', { text: p.use_note })] : null,
        p.gap_note ? [h('dt', { class: 'u-gap', text: '보완' }), h('dd', { text: p.gap_note })] : null,
        h('dt', { class: 'u-co', text: '기업' }),
        h('dd', null, cos.length ? cos.map(function (c, i) {
          return [i ? ', ' : null, h('b', { text: c.name }), c.domestic ? h('span', { class: 'dom-tag', text: '국내' }) : null, c.role ? ' (' + c.role + ')' : ''];
        }) : h('span', { class: 'none', text: '특정 기업 없음' })));
    }
    function sectionHead(key, n, extra) {
      return h('div', { class: 'sp-head' },
        key === 'CD' ? [sm('C'), sm('D')] : sm(key),
        h('b', { text: SECTIONS.filter(function (s) { return s[0] === key; })[0][1] }),
        h('span', { class: 'sp-sub', text: SECTIONS.filter(function (s) { return s[0] === key; })[0][2] }),
        h('span', { class: 'sp-count', text: n + '편' }), extra || null);
    }
    function section(sec) {
      var key = sec[0];
      var list = all.filter(function (p) { return key === 'CD' ? /[CD]/.test(gradeOf(p)) : gradeOf(p) === key; });
      if (st.grade !== 'all') list = list.filter(function (p) { return gradeOf(p) === st.grade; });
      if (!list.length) return null;
      var only = st.grade !== 'all';
      if (key === 'CD' && !only && !st.open.CD) {
        // 접힌 상태: 관련도 가장 높은 1편 제목 미리보기
        var best = list.slice().sort(function (a, b) { return relRank(a) - relRank(b); })[0];
        var toggle = h('button', { type: 'button', class: 'sp-fold', 'aria-expanded': 'false', onclick: function () { st.open.CD = true; draw(); } }, '펼치기 ▾');
        return h('section', { class: 'sp-sec sp-cd folded' }, sectionHead('CD', list.length, toggle),
          h('p', { class: 'sp-peek' }, h('span', { 'aria-hidden': 'true', text: '⭐ ' }),
            (best.relevance === 'high' ? '관련도 높음' : best.relevance === 'mid' ? '관련도 중간' : '관련도 순') + ' 미리보기 · ',
            h('a', { href: D.itemHref(best.item_key), text: (st.lang === 'ko' && best.title_ko) || D.clean(best.title || '') }),
            h('span', { class: 'note', text: ' (' + [gradeOf(best), best.design, best.n, best.country].filter(Boolean).join(' · ') + ')' })));
      }
      var show = only || st.open[key] ? list : list.slice(0, 2);
      var more = list.length > show.length
        ? h('button', { type: 'button', class: 'sp-more', onclick: function () { st.open[key] = true; draw(); } }, key + '등급 ' + (list.length - show.length) + '편 더 보기 ▾')
        : null;
      var fold = key === 'CD' && !only ? h('button', { type: 'button', class: 'sp-fold', 'aria-expanded': 'true', onclick: function () { st.open.CD = false; draw(); } }, '접기 ▴') : null;
      return h('section', { class: 'sp-sec' + (key === 'CD' ? ' sp-cd' : '') }, sectionHead(key, list.length, fold), show.map(row), more);
    }
    function draw() {
      var chips = h('div', { class: 'pgv-chips', role: 'group', 'aria-label': '근거 등급' }, ['all', 'A', 'B', 'C', 'D'].map(function (g) {
        var on = st.grade === g;
        return h('button', { type: 'button', class: 'pgv-chip' + (on ? ' on' : ''), 'aria-pressed': String(on), disabled: g !== 'all' && !cnt[g],
          onclick: function () { st.grade = g; draw(); } },
          g === 'all' ? '전체' : [h('span', { class: 'dot g' + g, 'aria-hidden': 'true' }), g], h('b', { text: ' ' + cnt[g] }));
      }));
      var toggle = h('div', { class: 'seg', role: 'group', 'aria-label': '제목 언어' }, [['ko', '한국어'], ['en', '원문']].map(function (x) {
        return h('button', { type: 'button', class: st.lang === x[0] ? 'on' : '', 'aria-pressed': String(st.lang === x[0]), onclick: function () { st.lang = x[0]; draw(); }, text: x[1] });
      }));
      D.set(root, h('div', { class: 'pgv-tools' }, chips, h('span', { class: 'note pgv-sort', text: '등급 구간 안에서 관련도순' }), toggle),
        all.length ? SECTIONS.map(section) : D.empty(o.emptyText || '논문이 없습니다.'));
    }
    draw();
    return root;
  };
})();
