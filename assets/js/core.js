/* D*Find 공통: 로그인 확인, 왼쪽 메뉴, 글자 크기, 조회 막대, 화면 조각 만들기
   - 수집 데이터는 항상 textContent 로 넣음 (innerHTML 금지)
   - 실제 권한은 DB(RLS·함수)가 막음. 화면 숨김은 편의 */
(function () {
  'use strict';
  var C = window.DFIND_CONFIG || {};
  var D = (window.D = {});
  D.root = ''; // 화면(html)은 모두 pages/ 한 폴더에 있어 서로 같은 폴더 주소로 연결
  D.sb = C.SUPABASE_URL && C.SUPABASE_ANON_KEY && window.supabase
    ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, { auth: { persistSession: true, detectSessionInUrl: true } })
    : null;

  // ---- 화면 조각 ----------------------------------------------------------
  D.h = function (tag, attrs) {
    var el = document.createElement(tag);
    var a = attrs || {};
    Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = String(v);
      else if (k.indexOf('on') === 0 && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = !!v;
      else el.setAttribute(k, v === true ? '' : String(v));
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  };
  /* 내용 바꾸기 (배열도 펼쳐서) */
  D.set = function (el) {
    el.replaceChildren();
    for (var i = 1; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  };
  function add(el, kid) {
    if (kid === null || kid === undefined || kid === false) return;
    if (Array.isArray(kid)) { kid.forEach(function (k) { add(el, k); }); return; }
    el.appendChild(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  D.svg = function (d, size) {
    var ns = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(ns, 'svg');
    s.setAttribute('width', size || 24); s.setAttribute('height', size || 24); s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(ns, 'path'); p.setAttribute('d', d); s.appendChild(p);
    return s;
  };
  D.width = function (el, pct) { el.style.width = Math.max(0, Math.min(100, pct)) + '%'; return el; };
  /* 요일별 인사 (한국 시간) */
  D.greeting = function () {
    var G = ['안녕하세요, 행복한 일요일입니다.', '안녕하세요, 즐거운 월요일입니다!', '안녕하세요, 활기찬 화요일입니다!', '안녕하세요, 힘찬 수요일입니다!',
      '안녕하세요, 여유로운 목요일입니다!', '안녕하세요, 기분 좋은 금요일입니다!', '안녕하세요, 편안한 토요일 보내고 계신가요?'];
    return G[new Date(D.today() + 'T12:00:00+09:00').getUTCDay()];
  };
  /* 결론 문장: **핵심 낱말** 만 강조 (글자는 textContent 로만 넣음) */
  D.rich = function (text) {
    var parts = String(text || '').split(/\*\*(.+?)\*\*/);
    return parts.map(function (p, i) { return i % 2 ? D.h('strong', { class: 'kp', text: p }) : document.createTextNode(p); });
  };
  D.plain = function (text) { return String(text || '').replace(/\*\*(.+?)\*\*/g, '$1'); };
  D.clean = function (s) { // 네이버 제목의 <b>·&quot; 같은 표시를 글자로 (스크립트는 실행되지 않음)
    if (!s) return '';
    return new DOMParser().parseFromString(String(s), 'text/html').body.textContent || '';
  };
  D.empty = function (msg) { return D.h('p', { class: 'empty', text: msg || '해당 기간에 정보가 없습니다.' }); };
  D.loading = function () { return D.h('p', { class: 'loading', text: '불러오는 중…' }); };
  D.fail = function (err) {
    var msg = (err && (err.message || err.error_description)) || String(err);
    if (/function .* does not exist|Could not find the function/i.test(msg)) {
      msg = 'DB 업데이트가 필요합니다. Supabase SQL Editor 에서 migrations/20261125_dashboard_v2.sql 을 실행해 주세요.';
    }
    console.error(err);
    return D.h('p', { class: 'notice error', role: 'alert', text: '불러오지 못했습니다: ' + msg });
  };

  // ---- 날짜 (모두 한국 시간 기준 YYYY-MM-DD 문자열) ------------------------
  var WD = '일월화수목금토';
  D.today = function () { return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); };
  D.addDays = function (s, n) { var d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  D.fmt = function (s) {
    if (!s) return '';
    var d = new Date(String(s).slice(0, 10) + 'T00:00:00Z');
    return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + '(' + WD[d.getUTCDay()] + ')';
  };
  D.fmtLong = function (s) {
    var d = new Date(s + 'T00:00:00Z');
    return d.getUTCFullYear() + '년 ' + (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일 (' + WD[d.getUTCDay()] + ')';
  };
  D.fmtTime = function (ts) {
    if (!ts) return '';
    var d = new Date(new Date(ts).getTime() + 9 * 3600e3);
    return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + ' ' + String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
  };
  /* NEW = 그 출처의 마지막 수집(한 번 돌 때 묶음)이 시작된 뒤 처음 저장된 정보.
     수집 기록이 없으면 어제 0시(한국 시간) 이후. D.newSince 는 D.boot 에서 dash_new_since 로 채움 */
  var NEW_SRC = { naver: 'news', rss: 'news' };
  D.newSince = {};
  D.newSinceOf = function (origin) {
    var t = D.newSince[NEW_SRC[origin] || origin];
    return t ? new Date(t).getTime() : new Date(D.addDays(D.today(), -1) + 'T00:00:00+09:00').getTime();
  };
  D.isNew = function (ts, origin) { return !!ts && new Date(ts).getTime() >= D.newSinceOf(origin); };
  // 같은 기사 묶음은 묶음에서 가장 먼저 들어온 때(first_seen) 기준: 이미 본 사건의 후속 보도는 NEW 아님
  D.isNewItem = function (f) { return !!f && D.isNew(f.first_seen || f.collected_at, f.origin); };
  D.newDot = function (label) { return D.h('span', { class: 'new-dot', title: label || '새로 들어온 정보가 있습니다', text: 'N' }); };
  D.num = function (n) { return Number(n || 0).toLocaleString('ko-KR'); };

  // ---- 분류 --------------------------------------------------------------
  D.CAT = {
    permit: { label: '인허가·제도', page: 'regulatory.html' },
    market: { label: '뉴스', page: 'market.html' },
    research: { label: '연구·과제', page: 'research.html' },
    disclosure: { label: '공시·조달', page: 'disclosure.html' }
  };
  D.badge = function (text, cls) { return D.h('span', { class: 'badge ' + (cls || 'gray'), text: text }); };
  var HOSP = { '병원 협력': 1, '병원·임상': 1, '전시·해외': 1 };   // 병원·해외 신호는 초록
  D.catBadge = function (cat, text) { return D.badge(text || (D.CAT[cat] || {}).label || cat, HOSP[text] ? 'kind-hosp' : 'cat-' + cat); };
  D.companyHref = function (id) { return D.root + 'company.html?id=' + encodeURIComponent(id); };
  D.companyLink = function (id, name) {
    if (!name) return null;
    return id ? D.h('a', { class: 'company-link', href: D.companyHref(id), text: name }) : D.h('b', { text: name });
  };
  /* 정보 한 줄 (dash_feed 행) */
  /* 뉴스 제목 강조: 대웅·대웅제약 = 주황 굵게, 뉴스 분류 키워드 = 검정 굵게 (제목 자체는 보통 굵기)
     분류 키워드는 띄어쓰기 무시 (서버 분류와 같게) */
  var DW = '대웅제약|대웅';
  function looseRe(term) {
    return term.replace(/\s+/g, '').split('').map(function (c) { return c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('\\s*');
  }
  D.newsTitle = function (title, topicTerm) {
    var t = D.clean(title) || '(제목 없음)';
    var parts = [DW];
    if (topicTerm && topicTerm.trim()) parts.push(looseRe(topicTerm.trim()));
    var re = new RegExp('(' + parts.join('|') + ')', 'gi'), out = [], last = 0, m;
    var dw = new RegExp('^(' + DW + ')$');
    while ((m = re.exec(t))) {
      if (!m[0]) { re.lastIndex++; continue; }
      if (m.index > last) out.push(t.slice(last, m.index));
      out.push(D.h('b', { class: dw.test(m[0]) ? 'hl-dw' : 'hl-topic', text: m[0] }));
      last = m.index + m[0].length;
    }
    if (last < t.length) out.push(t.slice(last));
    return out;
  };
  /* 뉴스 매체명: 주요 언론사 13곳만 이름, 나머지는 '기타' (마우스를 올리면 실제 이름) */
  var MAJOR_PUB = { '데일리팜': '데일리팜', '메디파나뉴스': '메디파나', '메디파나': '메디파나', '의학신문': '의학신문', '약업신문': '약업신문',
    '약사공론': '약사공론', '조선일보': '조선일보', '중앙일보': '중앙일보', '동아일보': '동아일보', '매일경제': '매일경제',
    '한국경제': '한국경제', '연합뉴스': '연합뉴스', '뉴시스': '뉴시스', '뉴스1': '뉴스1' };
  D.pubName = function (label) {
    var l = String(label || '').trim();
    return MAJOR_PUB[l] ? D.h('span', { text: MAJOR_PUB[l] }) : D.h('span', { class: 'pub-etc', title: l || '언론사 이름 없음', text: '기타' });
  };

  /* 제목 링크: 원문 주소가 있으면 바로 (새 창), 없을 때만 대시보드 정보 보기 */
  /* 허가 제품(디지털의료기기 정보방 대장 엑셀에서 뽑은 줄, emedi_reg:N): 원본 페이지 대신 그 기업의 '허가 제품' 탭으로 (그 제품을 펼쳐 보여 줌)
     기업이 없으면 대시보드 정보 보기 */
  D.isRegKey = function (key) { return /^emedi_reg:\d+$/.test(key || ''); };
  D.regHref = function (key, companyId) {
    var id = String(key || '').split(':')[1];
    return companyId ? D.companyHref(companyId) + '&tab=' + encodeURIComponent('허가 제품') + '&reg=' + encodeURIComponent(id) : D.itemHref(key);
  };
  D.titleLink = function (f, cls) {
    var t = D.clean(f.title) || '(제목 없음)';
    if (D.isRegKey(f.item_key)) return D.h('a', { class: cls || 'list-title', href: D.regHref(f.item_key, f.company_id), title: '기업 정보 › 허가 제품', text: t });
    return f.url ? D.h('a', { class: cls || 'list-title', href: f.url, target: '_blank', rel: 'noopener noreferrer', title: '원문 (새 창)', text: t })
                 : D.h('a', { class: cls || 'list-title', href: D.itemHref(f.item_key), text: t });
  };
  /* Storage 그림 (로그인한 사람만 받을 수 있어 받아서 blob 주소로 보여 줌). 기업 정보·인허가·제도·전체 보기가 같이 씀 */
  var imgCache = {};
  D.storageImg = function (path, alt) {
    var img = D.h('img', { alt: alt || '', class: 'thumb', loading: 'lazy' });
    if (!path) return img;
    (imgCache[path] = imgCache[path] || D.sb.storage.from('attachments').download(path).then(function (r) {
      if (r.error) throw r.error;
      return URL.createObjectURL(r.data);
    })).then(function (u) { img.src = u; }, function (e) { console.error(e); img.classList.add('broken'); });
    return img;
  };

  /* 혁신의료기기 지정 카드 (기업 정보 › 혁신의료기기 · 인허가·제도 › 혁신의료기기 지정 탭이 같이 씀)
     대표 그림 · 지정번호 · 지정일 · NEW · 품목명 · 품목 코드 · 요약 · 원문 보기 (+ o.company 이면 기업명 → 기업 정보) */
  D.innovationCards = function (list, o) {
    o = o || {};
    var h = D.h;
    if (!list.length) return D.empty(o.emptyText || '혁신의료기기 지정 정보가 없습니다.');
    return h('div', { class: 'innov-grid' }, list.map(function (r) {
      return h('div', { class: 'innov-card' },
        h('div', { class: 'innov-img' }, r.image_path ? D.storageImg(r.image_path, (r.item_name || r.product_code || '') + ' 대표 그림') : h('span', { class: 'innov-noimg', text: '그림 준비 중' })),
        h('div', { class: 'innov-body' },
          h('div', { class: 'innov-meta' }, D.badge(r.designation_number || '지정', 'star'), h('span', { text: r.designation_date || '' }),
            D.isNew(r.collected_at, 'emedi') ? D.badge('NEW', 'new') : null),
          o.company && r.company_name ? h('div', { class: 'innov-co' }, r.company_id ? D.companyLink(r.company_id, r.company_name) : h('b', { text: r.company_name })) : null,
          h('b', { class: 'innov-name', text: r.item_name || r.product_code || '(품목명 없음)' }),
          r.item_name && r.product_code ? h('span', { class: 'note', text: '품목 코드 ' + r.product_code }) : null,
          r.product_summary ? h('p', { class: 'innov-sum', text: r.product_summary }) : null,
          r.source_url ? h('a', { class: 'innov-go', href: r.source_url, target: '_blank', rel: 'noopener noreferrer', text: '원문 보기 ↗' })
            : r.source_label ? h('span', { class: 'note', text: '출처: ' + r.source_label }) : null));
    }));
  };

  /* 목록 펼쳐 보기에 쓰는 그리기(item-detail.js)를 처음 필요할 때 불러옴 (core.js 와 같은 버전) */
  var itemViewLoading = null;
  D.needItemView = function () {
    if (D.itemView) return Promise.resolve();
    if (itemViewLoading) return itemViewLoading;
    var me = document.querySelector('script[src*="assets/js/core.js"]');
    var src = me ? me.getAttribute('src').replace('core.js', 'item-detail.js') : '../assets/js/item-detail.js';
    itemViewLoading = new Promise(function (ok, bad) {
      var sc = document.createElement('script');
      sc.src = src; sc.onload = function () { ok(); }; sc.onerror = function () { itemViewLoading = null; bad(new Error('화면 파일을 불러오지 못했습니다')); };
      document.head.appendChild(sc);
    });
    return itemViewLoading;
  };
  /* 목록 줄 펼치기 (디지털의료기기 대장처럼): 제목을 누르면 상세 화면으로 가지 않고 그 줄 아래에 내용·항목·첨부를 펼침
     뉴스는 지금처럼 언론사 원문(새 창) */
  /* 표 줄 펼치기: 제목을 누르면 그 줄 바로 아래에 한 줄(칸 전체)을 끼워 내용을 펼침 (인허가·전체 보기 표) */
  D.accordionRow = function (f, titleEl, tr, cols) {
    if (/^news:/.test(f.item_key || '')) return;
    var holder = D.h('tr', { class: 'acc-row', hidden: true });
    var td = D.h('td', { colspan: String(cols) });
    holder.appendChild(td);
    var panel = accordion(f, titleEl, tr, function (open) {
      if (!holder.parentNode && tr.parentNode) tr.parentNode.insertBefore(holder, tr.nextSibling);
      holder.hidden = !open;
    });
    td.appendChild(panel);
    panel.hidden = false;
  };
  D.accTitle = function (f, cls) {
    return D.h('a', { class: cls || 'list-title', href: D.itemHref(f.item_key), text: D.clean(f.title) || '(제목 없음)' });
  };
  function accordion(f, titleEl, row, onToggle) {
    var panel = D.h('div', { class: 'acc-panel', hidden: true });
    var loaded = false;
    var open = false;
    var arrow = D.h('span', { class: 'acc-arrow', 'aria-hidden': 'true', text: '▸' });
    titleEl.insertBefore(arrow, titleEl.firstChild);
    titleEl.setAttribute('role', 'button');
    titleEl.setAttribute('aria-expanded', 'false');
    titleEl.title = '눌러서 내용 펼치기';
    titleEl.addEventListener('click', async function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) return;  // 새 탭으로 열기는 그대로 (상세 화면)
      e.preventDefault();
      open = !open;
      if (onToggle) onToggle(open); else panel.hidden = !open;
      row.classList.toggle('open', open);
      titleEl.setAttribute('aria-expanded', open ? 'true' : 'false');
      arrow.textContent = open ? '▾' : '▸';
      if (!open || loaded) return;
      loaded = true;
      D.set(panel, D.loading());
      try {
        var res = await Promise.all([D.rpc('dash_item', { p_key: f.item_key }), D.needItemView()]);
        D.set(panel, res[0] ? D.itemView(f.item_key, res[0], { inline: true }) : D.empty('정보를 찾을 수 없습니다.'));
      } catch (err) { loaded = false; D.set(panel, D.fail(err)); }
    });
    return panel;
  }
  D.feedItem = function (f, opts) {
    var o = opts || {};
    var isNewsKey = /^news:/.test(f.item_key || '');
    if (o.paper && !o.href) return paperItem(f, o.paper, o);  // 학술 논문: Claude 정리 또는 규칙 판정 (간단히 보기에서도)
    // compact (분야별 최신 정보): 새 소식이 있다는 것만 한 줄로, 제목은 원문으로 바로. 자세한 내용은 기업 정보에서
    if (o.compact) {
      var ct = o.href ? D.h('a', { class: 'list-title', href: o.href, text: D.clean(f.title) || '(제목 없음)' })
        : isNewsKey ? D.titleLink(f) : D.h('a', { class: 'list-title', href: D.itemHref(f.item_key), text: D.clean(f.title) || '(제목 없음)' });
      var crow = D.h('div', { class: 'list-item compact' },
        D.h('div', { class: 'list-meta' }, D.catBadge(f.category, f.kind), D.isNewItem(f) ? D.badge('NEW', 'new') : null,
          ct, D.companyLink(f.company_id, f.company_name),
          D.h('span', { class: 'note', text: [D.fmt(f.item_date), f.source_label].filter(Boolean).join(' · ') }),
          o.noStar ? null : D.favButton('item', f.item_key, D.clean(f.title), { small: true, right: true })));
      if (!o.href && !isNewsKey && !o.noAccordion) crow.appendChild(accordion(f, ct, crow));
      return crow;
    }
    // 제목 → 대시보드 안 자세히 보기 (뉴스는 언론사 원문으로 바로, 새 창), 옆에 원본 보기 · 첨부는 원본 사이트에서 바로 받기
    var isNews = /^news:/.test(f.item_key || '') && f.url;
    var isReg = D.isRegKey(f.item_key);
    var title = isNews ? D.h('a', { class: 'list-title', href: f.url, target: '_blank', rel: 'noopener noreferrer', title: '언론사 원문 (새 창)', text: D.clean(f.title) || '(제목 없음)' })
      : D.h('a', { class: 'list-title', href: D.itemHref(f.item_key), text: D.clean(f.title) || '(제목 없음)' });
    var files = (o.files || []).filter(function (x) { return x.download_url; });
    var row = D.h('div', { class: 'list-item' },
      D.h('div', { class: 'list-meta' },
        D.catBadge(f.category, f.kind),
        D.isNewItem(f) ? D.badge('NEW', 'new') : null,
        D.companyLink(f.company_id, f.company_name),
        D.h('span', { text: [D.fmt(f.item_date), f.source_label].filter(Boolean).join(' · ') }),
        o.noStar ? null : D.favButton('item', f.item_key, D.clean(f.title), { small: true, right: true })),
      title,
      f.detail && !o.noDetail ? D.h('span', { class: 'list-detail', text: D.clean(f.detail).slice(0, 220) }) : null,
      files.length ? D.h('span', { class: 'list-files' }, files.map(function (x) { return D.fileLink(x); })) : null,
      isNews ? null : isReg ? D.h('span', { class: 'list-links' }, D.h('a', { href: D.regHref(f.item_key, f.company_id), text: '허가 제품 보기' }))
      : f.url ? D.h('span', { class: 'list-links' }, D.h('a', { href: f.url, target: '_blank', rel: 'noopener noreferrer', text: '원본 보기' })) : null);
    if (!isNewsKey && !o.noAccordion) row.appendChild(accordion(f, title, row));
    return row;
  };
  /* 2026-12-17 학술 논문 한 줄: 원제 → 한글 제목 → 핵심 키워드 → 관련도 근거 1줄 → 관련도·주제·연관 키워드 (Claude 정리) */
  var REL = { high: ['높음', 'rel-high'], mid: ['중간', 'rel-mid'], low: ['낮음', 'rel-low'] };
  D.relBadge = function (level) { var r = REL[level] || REL.low; return D.h('span', { class: 'badge rel ' + r[1], text: '관련도 ' + r[0] }); };
  /* 2026-12-23 근거 등급 (프롬프트 2-1 · 결론 v2): A 인과 입증 / B 실사용 근거 / C·D 초기·참고 */
  D.GRADES = {
    A: ['인과 입증', '메타분석·체계적 문헌고찰(RCT 대상), RCT', '효과를 인과적으로 입증'],
    B: ['실사용 근거', '코호트, 실사용(RWE), 비무작위 대조, 환자-대조군, 관찰연구 메타분석', ''],
    C: ['초기 근거', '단면, 질적 연구, 파일럿·타당성, 단일군, 증례', ''],
    D: ['참고', '서술·스코핑 리뷰, 사설·의견, 프로토콜', '']
  };
  var DESIGN_NAME = { 'RCT': '무작위 대조시험(RCT)', '메타분석': '메타분석', '체계적 문헌고찰': '체계적 문헌고찰' };
  /* 등급 배지: 작게(sm) 또는 정사각형(box, 등급 + 연구 설계). 마우스를 올리거나 누르면 A~D 기준 설명 */
  D.gradeBadge = function (grade, design, o) {
    o = o || {};
    var g = /^[ABCD]$/.test(grade || '') ? grade : null;
    if (!g) return o.box ? D.h('span', { class: 'grade-box gx', text: '–', title: '연구 설계를 아직 모릅니다' }) : null;
    var tip = D.h('span', { class: 'grade-tip', role: 'tooltip' },
      D.h('b', { text: '근거 등급 ' + g + (design ? ' · ' + (DESIGN_NAME[design] || design) : '') }),
      D.h('ul', null, ['A', 'B', 'C', 'D'].map(function (k) {
        return D.h('li', { class: k === g ? 'on' : '' }, D.h('span', { class: 'grade-sm g' + k, text: k }),
          D.h('span', { text: D.GRADES[k][1] + (k === g && D.GRADES[k][2] ? ' → ' + D.GRADES[k][2] : '') }));
      })),
      D.h('small', { text: '연구 설계만으로 판정 · 근거: PubMed Publication Type · 표본 수·기간·펀딩은 등급에 반영하지 않아요' }));
    var at = { class: (o.box ? 'grade-box' : 'grade-sm') + ' g' + g, tabindex: '0', 'aria-label': '근거 등급 ' + g + (design ? ', ' + design : '') };
    return D.h('span', at, o.box ? [D.h('b', { text: g }), design ? D.h('small', { text: design.replace('(RWE)', '') }) : null] : g, tip);
  };
  /* 한 줄 결론 + 노란 강조 구절 */
  D.paperLine = function (p) {
    if (!p.summary_line) return null;
    var t = p.summary_line, hl = p.highlight, i = hl ? t.indexOf(hl) : -1;
    return D.h('p', { class: 'paper-line' }, i < 0 ? t : [t.slice(0, i), D.h('mark', { text: hl }), t.slice(i + hl.length)]);
  };
  /* 메타 한 줄: 표본 · 기간 · 국가 · 저널 · 날짜 · 관련도 */
  D.paperMeta = function (p, f) {
    var rel = { high: '관련도 높음', mid: '관련도 중간', low: '' }[p.relevance] || '';
    var parts = [p.n, p.period, p.country, p.journal || (f && f.journal), f ? D.fmt(f.item_date) : (p.item_date ? D.fmt(p.item_date) : '')].filter(Boolean);
    return D.h('p', { class: 'paper-meta' }, parts.map(function (x, i) { return [i ? D.h('span', { class: 'sep', text: '·' }) : null, i === 0 && p.n ? D.h('b', { text: x }) : x]; }),
      rel ? [D.h('span', { class: 'sep', text: '·' }), D.h('span', { class: 'rel-' + p.relevance, text: rel })] : null);
  };
  /* 활용 · 보완 · 기업 */
  D.paperUse = function (p) {
    var cos = (p.companies || []).filter(function (c) { return c && c.name; });
    if (!p.use_note && !p.gap_note && !cos.length) return null;
    return D.h('dl', { class: 'paper-use' },
      p.use_note ? [D.h('dt', { class: 'u-use', text: '활용' }), D.h('dd', { text: p.use_note })] : null,
      p.gap_note ? [D.h('dt', { class: 'u-gap', text: '보완' }), D.h('dd', { text: p.gap_note })] : null,
      [D.h('dt', { class: 'u-co', text: '기업' }), D.h('dd', null, cos.length ? cos.map(function (c, i) {
        return [i ? ', ' : null, D.h('b', { text: c.name }), c.domestic ? D.h('span', { class: 'dom-tag', text: '국내' }) : null, c.role ? ' (' + c.role + ')' : ''];
      }) : D.h('span', { class: 'note', text: '특정 기업 없음' }))]);
  };
  function paperItem(f, p, o) {
    var ko = p.title_ko || null;
    var strong = p.relevance === 'high' || p.relevance === 'mid';
    var title = D.h('a', { class: 'list-title', href: D.itemHref(f.item_key), text: ko || D.clean(f.title) || '(제목 없음)' });
    var row = D.h('div', { class: 'list-item paper-item' },
      D.h('div', { class: 'list-meta' },
        D.catBadge(f.category, f.kind),
        D.gradeBadge(p.grade, p.design),
        p.design ? D.h('span', { class: 'note', text: p.design }) : null,
        D.isNewItem(f) ? D.badge('NEW', 'new') : null,
        D.companyLink(f.company_id, f.company_name),
        D.h('span', { text: [D.fmt(f.item_date), f.source_label].filter(Boolean).join(' · ') }),
        o.noStar ? null : D.favButton('item', f.item_key, ko || D.clean(f.title), { small: true, right: true })),
      title,
      ko ? D.h('span', { class: 'paper-en', lang: 'en', text: D.clean(f.title) }) : null,
      D.paperLine(p),
      (p.n || p.period || p.country) ? D.paperMeta({ n: p.n, period: p.period, country: p.country }) : null,
      (p.keywords || []).length ? D.h('span', { class: 'paper-kw', 'aria-label': '핵심 키워드' }, p.keywords.map(function (k) { return D.h('span', { class: 'kw-chip', text: k }); })) : null,
      // 관련도 높음·중간만 근거·주제·연관 키워드 (낮음은 배지만)
      strong ? D.h('span', { class: 'paper-why', text: p.relevance_reason || '' }) : null,
      D.h('span', { class: 'paper-rel' }, D.relBadge(p.relevance),
        strong && p.relevance_topic ? D.h('a', { href: D.root + 'signal.html?kw=' + encodeURIComponent(p.relevance_topic) + '&tab=papers', text: p.relevance_topic }) : null,
        strong && (p.relevance_terms || []).length ? D.h('span', { class: 'note', text: '연관: ' + p.relevance_terms.join(', ') }) : null),
      D.paperUse(p),
      f.url ? D.h('span', { class: 'list-links' }, D.h('a', { href: f.url, target: '_blank', rel: 'noopener noreferrer', text: '원본 보기 (PubMed)' })) : null);
    if (!o.noAccordion) row.appendChild(accordion(f, title, row));
    return row;
  }
  /* 목록에 보이는 학술 논문의 AI 정리 한 번에: { 'pubmed:1': {...} } */
  D.loadPaperAi = async function (rows) {
    var keys = rows.map(function (f) { return f.item_key; }).filter(function (k) { return /^pubmed:/.test(k); });
    var by = {};
    if (!keys.length) return by;
    try { (await D.rpc('dash_paper_ai', { p_keys: keys })).forEach(function (x) { by[x.item_key] = x; }); }
    catch (e) { console.error(e); }  // SQL(20261217a) 전이면 예전 모양 그대로
    return by;
  };
  /* 영어 초록을 BACKGROUND/METHODS/RESULTS 칸으로 나눔 (머리말이 없으면 null) */
  var ABS_HEADS = [[/^(background|introduction|context|rationale)$/, '배경'], [/^(objectives?|purpose|aims?|goal)$/, '목적'],
    [/^(methods?|materials and methods|design|setting|participants|patients and methods|study design)$/, '방법'],
    [/^(results?|findings)$/, '결과'], [/^(conclusions?|interpretation|discussion|significance|implications)$/, '결론']];
  D.splitAbstract = function (text) {
    var t = D.clean(text || '').replace(/\s+/g, ' ').trim();
    var re = /(?:^|\s)([A-Z][A-Z &/-]{2,40}):\s/g, m, marks = [];
    while ((m = re.exec(t))) marks.push({ at: m.index + (m[0].charAt(0) === ' ' ? 1 : 0), head: m[1], end: re.lastIndex });
    if (marks.length < 2) return null;
    var out = [];
    if (marks[0].at > 0) out.push({ label: '요약', text: t.slice(0, marks[0].at).trim() });
    marks.forEach(function (k, i) {
      var body = t.slice(k.end, i + 1 < marks.length ? marks[i + 1].at : t.length).trim();
      var low = k.head.toLowerCase(), label = k.head;
      ABS_HEADS.some(function (x) { if (x[0].test(low)) { label = x[1]; return true; } return false; });
      if (body) out.push({ label: label, head: k.head, text: body });
    });
    return out.length ? out : null;
  };
  /* 학술 논문 펼친 내용: 한글 요약(배경/방법/결과/결론) + 초록 원문(칸으로 나눔) */
  D.paperBody = function (ai, abstract) {
    var parts = [], h = D.h, sum = ai && ai.summary;
    var NAMES = [['background', '배경'], ['methods', '방법'], ['results', '결과'], ['conclusion', '결론']];
    if (sum && NAMES.some(function (n) { return sum[n[0]]; })) {
      parts.push(h('div', { class: 'paper-sum' },
        h('h3', null, '한글 요약', ai.summary_basis === 'title' ? h('span', { class: 'note', text: ' (초록이 없어 제목 기준)' }) : null),
        h('dl', { class: 'info paper-dl' }, NAMES.filter(function (n) { return sum[n[0]]; }).map(function (n) {
          return [h('dt', { text: n[1] }), h('dd', { text: sum[n[0]] })];
        }))));
    }
    if (abstract) {
      var secs = D.splitAbstract(abstract);
      var orig = secs ? h('dl', { class: 'info paper-dl paper-orig', lang: 'en' }, secs.map(function (x) {
        return [h('dt', { text: x.label, title: x.head || '' }), h('dd', { text: x.text })];
      })) : h('div', { class: 'doc-body', lang: 'en', text: abstract });
      if (parts.length) parts.push(h('details', { class: 'paper-orig-wrap' }, h('summary', { text: '초록 원문 보기 (PubMed, 영어)' }), orig));
      else parts.push(h('div', null, h('h3', { text: '초록' }), orig));
    }
    return parts.length ? h('div', { class: 'paper-body' }, parts) : null;
  };
  /* 2026-12-17 나라장터 한 건: 공고 → 입찰 마감 → 개찰 → 낙찰(유찰) → 계약 (공시·조달 화면 · 기업 정보 › 조달 탭) */
  (function () {
    var h = D.h;
  var STAGE = {
    notice: ['공고', 'gray'], open: ['입찰 진행 중', 'info'], closed: ['마감 · 개찰 대기', 'warn'], opened: ['개찰 · 결과 대기', 'warn'],
    awarded: ['낙찰', 'ok'], contract: ['계약', 'ok'], failed: ['유찰', 'bad'], rebid: ['재입찰', 'warn']
  };
  function won(n) {
    if (n === null || n === undefined || n === '') return '';
    n = Number(n);
    if (n >= 1e8) return (Math.round(n / 1e7) / 10).toLocaleString('ko-KR') + '억원';
    if (n >= 1e4) return Math.round(n / 1e4).toLocaleString('ko-KR') + '만원';
    return n.toLocaleString('ko-KR') + '원';
  }
  // 시각 → 한국 날짜 (YYYY-MM-DD). 날짜만 온 값은 그대로
  D.kstDay = function (t) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(t))) return String(t);
    var d = new Date(new Date(t).getTime() + 9 * 3600e3);
    return d.toISOString().slice(0, 10);
  };
  var kstDay = D.kstDay;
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

  D.g2bRow = function (x) {
    var st = STAGE[x.stage] || STAGE.notice;
    return h('div', { class: 'gp-row' },
      h('div', { class: 'gp-top' },
        D.badge(x.hospital ? '병원 발주' : '공공 발주', x.hospital ? 'hosp' : 'gray'),
        h('a', { class: 'list-title', href: D.itemHref(x.item_key), text: x.title }),
        D.badge(st[0], st[1]),
        x.url ? h('a', { class: 'gp-link', href: x.url, target: '_blank', rel: 'noopener noreferrer', text: '나라장터 원문' }) : null),
      h('p', { class: 'note gp-meta', text: [x.org, x.biz, x.budget ? '배정예산 ' + won(x.budget) : '', x.changes ? '정정 ' + x.changes + '회' : '', '공고번호 ' + x.bid_no].filter(Boolean).join(' · ') }),
      steps(x));
  };

  })();

  /* 첨부 '원본 내려받기' (원본 사이트 주소) */
  D.fileLink = function (x) {
    var ext = ((x.file_name || '').split('.').pop() || '').toUpperCase();
    return D.h('a', { class: 'file-link', href: x.download_url, target: '_blank', rel: 'noopener noreferrer', title: '원본 내려받기: ' + x.file_name },
      D.svg('M12 4v11M7 10l5 5 5-5M5 20h14', 18), D.h('span', { class: 'file-ext', text: ext.slice(0, 4) }), D.h('span', { class: 'file-name', text: x.file_name }));
  };
  /* 목록에 보이는 정보들의 첨부파일 한 번에 (게시글·혁신 지정 공고만 있음) */
  D.loadFiles = async function (rows) {
    var keys = rows.map(function (f) { return f.item_key; }).filter(function (k) { return /^(emedi_post|mfds_post|neca_post|mfds_innov):/.test(k); });
    var by = {};
    if (!keys.length) return by;
    try {
      (await D.rpc('dash_files', { p_keys: keys })).forEach(function (x) { (by[x.item_key] = by[x.item_key] || []).push(x); });
    } catch (e) { console.error(e); }
    return by;
  };

  // ---- 뉴스 키워드 (어떤 키워드로 수집·매칭됐는지) ----------------------------
  D.loadNewsKeywords = async function (rows) {
    var keys = rows.map(function (f) { return f.item_key; }).filter(function (k) { return /^news:/.test(k); });
    var by = {};
    if (!keys.length) return by;
    try {
      (await D.rpc('dash_news_keywords', { p_keys: keys })).forEach(function (x) { (by[x.item_key] = by[x.item_key] || []).push(x); });
    } catch (e) { console.error(e); }
    return by;
  };
  // 뉴스 분류를 정한 키워드·AI 태그 (dash_news_tags): { 'news:1': { kind, term, ai } }
  D.loadNewsTags = async function (rows) {
    var keys = rows.map(function (f) { return f.item_key; }).filter(function (k) { return /^news:/.test(k); });
    var by = {};
    for (var i = 0; i < keys.length; i += 1000) {
      try { (await D.rpc('dash_news_tags', { p_keys: keys.slice(i, i + 1000) })).forEach(function (x) { by[x.item_key] = x; }); }
      catch (e) { console.error(e); break; }
    }
    return by;
  };
  /* 키워드 표시: 네이버 검색어로 들어온 것(진하게) 먼저, 제목·본문에서 발견된 것은 옅게. 신호어(투자 등)는 다른 게 없을 때만 */
  D.keywordChips = function (list, max) {
    list = (list || []).slice();
    var main = list.filter(function (k) { return k.keyword_category !== 'signal'; });
    if (main.length) list = main;
    list.sort(function (a, b) { return (a.how === 'search' ? 0 : 1) - (b.how === 'search' ? 0 : 1); });
    var n = max || 4;
    if (!list.length) return D.h('span', { class: 'note', text: '–' });
    return D.h('span', { class: 'kw-chips' }, list.slice(0, n).map(function (k) {
      return D.h('span', { class: 'kw' + (k.how === 'search' ? ' kw-search' : ''), title: k.how === 'search' ? '이 키워드로 네이버 검색해서 수집' : '제목·요약·본문에서 발견', text: k.keyword });
    }), list.length > n ? D.h('span', { class: 'note', text: '+' + (list.length - n) }) : null);
  };

  // ---- 내 스크랩 (관심 기업·관심 정보, 계정별. 관리자는 DB 에서 남의 것도 읽을 수 있어 항상 내 것만 고름) ----
  var favs = null, favWait = null;
  D.favs = function () {
    if (favs) return Promise.resolve(favs);
    if (!favWait) {
      favWait = D.q(D.sb.from('user_favorites').select('favorite_id,target_type,target_key,title,note,created_at').eq('user_id', D.user.id).order('created_at', { ascending: false }))
        .then(function (rows) { favs = rows; return rows; }, function (e) { console.error(e); favs = []; return favs; });
    }
    return favWait;
  };
  D.isFav = function (type, key) {
    return !!(favs || []).some(function (x) { return x.target_type === type && x.target_key === String(key); });
  };
  D.toggleFav = async function (type, key, title) {
    key = String(key);
    await D.favs();
    var cur = favs.filter(function (x) { return x.target_type === type && x.target_key === key; })[0];
    if (cur) {
      await D.q(D.sb.from('user_favorites').delete().eq('favorite_id', cur.favorite_id));
      favs = favs.filter(function (x) { return x !== cur; });
      return false;
    }
    var row = await D.q(D.sb.from('user_favorites').insert({ target_type: type, target_key: key, title: (title || '').slice(0, 300) }).select().single());
    favs.unshift(row);
    return true;
  };
  /* ☆ 버튼: 누르면 관심 등록/해제 (화면 어디서나 같은 모양) */
  D.favButton = function (type, key, title, opts) {
    var o = opts || {};
    var label = type === 'company' ? '관심 기업' : '스크랩';
    var b = D.h('button', { type: 'button', class: 'fav' + (o.small ? ' small' : '') + (o.right ? ' right' : '') + (o.text ? ' with-text' : '') });
    function paint() {
      var on = D.isFav(type, key);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', label + (on ? ' 해제' : ' 등록') + ': ' + (title || ''));
      b.title = on ? label + ' 해제' : label + ' 등록';
      D.set(b, D.h('span', { class: 'fav-star', 'aria-hidden': 'true', text: on ? '★' : '☆' }), o.text ? (on ? label + ' 등록됨' : label + ' 등록') : null);
    }
    b.addEventListener('click', async function (e) {
      e.preventDefault(); e.stopPropagation();
      b.disabled = true;
      try { await D.toggleFav(type, key, title); } catch (err) { console.error(err); b.title = '저장하지 못했습니다'; }
      b.disabled = false;
      document.querySelectorAll('.fav').forEach(function (x) { if (x.repaint) x.repaint(); });
      if (o.onChange) o.onChange();
    });
    b.repaint = paint;
    paint();
    if (!favs) D.favs().then(paint);
    return b;
  };
  D.itemHref = function (key) { return D.root + 'item.html?key=' + encodeURIComponent(key); };

  // ---- 데이터 ------------------------------------------------------------
  /* 2026-12-14 속도: 화면을 옮겨도 5분 안에 같은 조회는 다시 받지 않음 (이 탭 안에서만, 브라우저 sessionStorage)
     - 새로고침(F5)하면 새로 받음 · 무엇이든 바꾸면(admin_*·저장·삭제) 모두 비움 · 같은 조회가 동시에 두 번 나가지 않게 묶음 */
  var CACHE_MS = 5 * 60e3, CK = 'dfind-c:';
  var CACHEABLE = /^dash_(feed|feed_counts|feed_weeks|market_signals|keyword_news|summary_news|company_scores|company_updates|company|company_list|company_activity|list|list_kinds|innovations|news_groups|news_tags|news_keywords|files|digital_products|digital_licenses|schedules|search|search_companies|search_terms|paper_ai|research_signals|g2b_process|signal_detail|paper_highlights)$/;
  var reloaded = (function () {
    try { var n = performance.getEntriesByType('navigation')[0]; return !!n && n.type === 'reload'; } catch (e) { return false; }
  })();
  var inflight = {};
  function cacheKey(name, args) { return CK + ((D.user && D.user.id) || '-') + ':' + name + ':' + JSON.stringify(args || {}); }
  function cacheGet(k) {
    if (reloaded) return undefined;
    try {
      var v = sessionStorage.getItem(k);
      if (!v) return undefined;
      var o = JSON.parse(v);
      if (Date.now() - o.t > CACHE_MS) { sessionStorage.removeItem(k); return undefined; }
      return o.d;
    } catch (e) { return undefined; }
  }
  function cacheSet(k, data) {
    var v; try { v = JSON.stringify({ t: Date.now(), d: data }); } catch (e) { return; }
    if (v.length > 2e6) return;  // 너무 큰 것은 보관하지 않음
    try { sessionStorage.setItem(k, v); }
    catch (e) { D.clearCache(); try { sessionStorage.setItem(k, v); } catch (e2) { /* 자리가 없으면 보관 안 함 */ } }
  }
  D.clearCache = function () {
    inflight = {};
    try {
      for (var i = sessionStorage.length - 1; i >= 0; i--) {
        var k = sessionStorage.key(i);
        if (k && (k.indexOf(CK) === 0 || k === BOOT_KEY)) sessionStorage.removeItem(k);
      }
    } catch (e) { /* 저장소를 못 쓰면 그냥 넘어감 */ }
  };
  D.rpc = async function (name, args, opts) {
    var o = opts || {};
    if (!CACHEABLE.test(name)) {
      var r0 = await D.sb.rpc(name, args || {});
      if (!/^dash_/.test(name)) D.clearCache();  // admin_*·change_* = 무엇인가 바뀜
      if (r0.error) throw r0.error;
      return r0.data;
    }
    var k = cacheKey(name, args);
    if (!o.fresh) {
      var hit = cacheGet(k);
      if (hit !== undefined) return hit;
      if (inflight[k]) return inflight[k];
    }
    var p = D.sb.rpc(name, args || {}).then(function (r) {
      if (inflight[k] === p) delete inflight[k];
      if (r.error) throw r.error;
      cacheSet(k, r.data);
      return r.data;
    }, function (e) { if (inflight[k] === p) delete inflight[k]; throw e; });
    inflight[k] = p;
    return p;
  };
  D.q = async function (builder) {
    var write = builder && builder.method && builder.method !== 'GET' && builder.method !== 'HEAD';
    var r = await builder;
    if (write) D.clearCache();
    if (r.error) throw r.error;
    return r.data;
  };

  // ---- 왼쪽 메뉴 ----------------------------------------------------------
  var I = {
    sum: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', radar: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l6-6',
    comp: 'M4 21V5l8-2v18M12 9h8v12M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2', permit: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
    market: 'M3 17l6-6 4 4 8-8M15 7h6v6', research: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3',
    disc: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7', mail: 'M3 6h18v12H3zM3 6l9 7 9-7', status: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',
    users: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M22 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8',
    pen: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z', gear: 'M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1M15 4v4M9 10v4M17 16v4', log: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
    list: 'M4 4h16v16H4zM4 9h16M4 14h16M10 9v11',
    font: 'M4 19 9 5l5 14M6 14h6M15 19l3-8 3 8M16 17h4'
  };
  var MENU = [
    { label: '요약', items: [['summary', 'SUMMARY', 'index.html', I.sum], ['scrap', '내 스크랩', 'scrap.html', I.star]] },
    { label: '기업', items: [['radar', '기업 레이더', 'radar.html', I.radar], ['company', '기업 정보', 'company.html', I.comp]] },
    // 분야별 최신 정보: 최근 소식 확인 (기본 최근 7일). 처음부터 모두 보는 전체 리스트(list.html)는 각 화면의 '전체 리스트 보기'·검색에서
    { label: '분야별 최신 정보', items: [['regulatory', '인허가·제도', 'regulatory.html', I.permit],
      ['research', '연구·과제', 'research.html', I.research], ['disclosure', '공시·조달', 'disclosure.html', I.disc], ['market', '뉴스', 'market.html', I.market],
      ['list', '전체 보기', 'list.html', I.list]] },
    // [5] = 'admin' 이면 관리자에게만 보이는 메뉴
    { label: '메일 관리', items: [['mail', '메일 리포트', 'mail.html', I.mail], ['summary-input', '오늘의 결론 입력', 'admin-summary.html', I.pen, null, 'admin'],
      ['recipients', '메일 수신자', 'admin-recipients.html', I.users, null, 'admin']] },
    { label: '수집 관리', items: [['status', '수집 현황', 'status.html', I.status], ['settings', '기준 정보', 'admin-settings.html', I.gear, null, 'admin'],
      ['logs', '로그 관리', 'admin-logs.html', I.log, null, 'admin']] },
    { label: '관리자', admin: true, items: [['users', '사용자 관리', 'admin-users.html', I.users]] }
  ];

  function renderNav(active, role) {
    var nav = document.getElementById('side');
    if (!nav) return;
    var brand = D.h('a', { class: 'brand', href: D.root + 'index.html' },
      D.h('span', { class: 'brand-mark', text: 'D*' }), D.h('span', null, D.h('b', { text: 'D*Find' }), D.h('small', { text: '디지털헬스 기업 발굴' })));
    // 좁은 화면에서는 메뉴를 접어 두고 '메뉴' 버튼으로 펼침
    var toggle = D.h('button', { type: 'button', class: 'menu-toggle', 'aria-expanded': 'false', 'aria-controls': 'side-body',
      onclick: function (e) {
        var open = nav.classList.toggle('open');
        e.currentTarget.setAttribute('aria-expanded', open ? 'true' : 'false');
        e.currentTarget.lastChild.textContent = open ? '닫기' : '메뉴';
      } }, D.svg('M4 7h16M4 12h16M4 17h16', 20), D.h('span', { text: '메뉴' }));
    var kids = [];
    MENU.forEach(function (g) {
      if (g.admin && role !== 'admin') return;
      kids.push(D.h('div', { class: 'menu-group' }, D.h('span', { class: 'menu-label', text: g.label }),
        g.items.filter(function (m) { return m[5] !== 'admin' || role === 'admin'; }).map(function (m) {
          return D.h('a', { class: 'menu-item', href: D.root + m[2], 'aria-current': m[0] === active ? 'page' : null },
            D.svg(m[3]), m[1], m[4] && m[0] !== active ? D.h('span', { class: 'menu-tag', text: m[4] }) : null);
        })));
    });
    // 메뉴 아래: 다음 자동 실행 (진한 칸) · 수집 상태
    if (D.user) kids.push(D.h('div', { class: 'side-card dday', id: 'side-next' }, D.h('small', { text: '다음 일정' }), D.h('b', { text: '확인 중…' })),
      D.h('a', { class: 'side-card stat', id: 'side-stat', href: D.root + 'status.html' }, D.h('b', { text: '수집 상태' }), D.h('span', { text: '확인 중…' })),
      // 글자 크기 (왼쪽 메뉴 맨 아래)
      D.h('button', { type: 'button', class: 'btn small side-font', id: 'font-toggle', onclick: toggleFont }, D.svg(I.font, 18), D.h('span')));
    D.set(nav, D.h('div', { class: 'side-top' }, brand, toggle), D.h('div', { class: 'side-body', id: 'side-body' }, kids));
    if (D.user) loadNextSchedule();
    renderGnb(role);
  }

  // ---- 위쪽 막대 (GNB): 사이트 이름 · 마지막 수집 · 메일 리포트 전송(관리자) · 글자 크기 · 로그인 정보 ----
  function renderGnb(role) {
    var main = document.getElementById('main');
    if (!main) return;
    var gnb = document.getElementById('gnb');
    if (!gnb) {
      var wrap = D.h('div', { class: 'content' });
      main.parentNode.insertBefore(wrap, main);
      gnb = D.h('header', { class: 'gnb', id: 'gnb' });
      wrap.append(gnb, main);
    }
    var ROLE = { admin: '관리자', viewer: '조회' };
    // 한 줄: 통합 검색 (왼쪽, 예전 시스템명 자리) · 로그인 정보 (오른쪽). 시스템명·마지막 수집·글자 크기는 왼쪽 메뉴에
    var search = gnbSearch();
    var name = D.userName || (D.user && D.user.email ? D.user.email.split('@')[0] : '');
    D.set(gnb, D.h('div', { class: 'gnb-top' }, search,
      D.h('div', { class: 'gnb-right' },
        role === 'admin' ? D.h('button', { type: 'button', class: 'btn small icon-btn', title: '메일 리포트 전송', 'aria-label': '메일 리포트 전송', onclick: openMailDialog },
          D.svg('M3 6h18v12H3zM3 6l9 7 9-7', 20)) : null,
        D.user ? D.h('span', { class: 'gnb-user', title: D.user.email }, D.svg('M20 21v-1a6 6 0 0 0-6-6h-4a6 6 0 0 0-6 6v1M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8', 18),
          D.h('b', { class: 'gnb-name', text: name }), role === 'admin' ? D.badge(ROLE.admin, 'bad') : null) : null,
        D.user ? D.h('button', { type: 'button', class: 'btn small', text: '로그아웃', onclick: logout }) : null)));
    setFontLabel();
  }

  /* ---- 통합 검색 (위쪽 막대): 검색어 + [최근 검색] → search.html (최근 검색어는 이 브라우저에만) ---- */
  var RECENT_KEY = 'dfind.recentSearch';
  D.recentSearches = function () { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').slice(0, 8); } catch (e) { return []; } };
  D.rememberSearch = function (q) {
    if (!q) return;
    try { localStorage.setItem(RECENT_KEY, JSON.stringify([q].concat(D.recentSearches().filter(function (x) { return x !== q; })).slice(0, 8))); } catch (e) { /* 저장 안 되는 환경 */ }
  };
  D.goSearch = function (q, extra) {
    q = (q || '').trim();
    if (!q) return;
    D.rememberSearch(q);
    var u = new URLSearchParams(extra || {}); u.set('q', q);
    location.href = D.root + 'search.html?' + u.toString();
  };
  // 최근 검색어만 (이 브라우저에 저장, 8개)
  D.keywordPicker = function (onPick) {
    var recent = D.recentSearches();
    return D.h('div', { class: 'kw-picker', role: 'dialog', 'aria-label': '최근 검색어' },
      D.h('h4', { text: '최근 검색어' }),
      recent.length ? D.h('div', { class: 'kw-pick-chips' }, recent.map(function (t) { return D.h('button', { type: 'button', class: 'chip small', text: t, onclick: function () { onPick(t); } }); }))
        : D.h('p', { class: 'note', text: '아직 검색한 말이 없습니다.' }),
      recent.length ? D.h('button', { type: 'button', class: 'link-btn', text: '최근 검색어 지우기', onclick: function (e) {
        try { localStorage.removeItem(RECENT_KEY); } catch (er) { /* 저장 안 되는 환경 */ }
        e.currentTarget.parentNode.replaceWith(D.keywordPicker(onPick));
      } }) : null);
  };
  function gnbSearch() {
    if (!D.role) return null;
    var input = D.h('input', { type: 'search', class: 'input', id: 'gnb-q', placeholder: '기업 · 제품 · 키워드 통합 검색', 'aria-label': '통합 검색',
      value: /search\.html/.test(location.pathname) ? (new URLSearchParams(location.search).get('q') || '') : '' });
    var pop = D.h('div', { class: 'gnb-pop', hidden: true });
    var kwBtn = D.h('button', { type: 'button', class: 'btn small', 'aria-expanded': 'false', 'aria-haspopup': 'dialog', text: '최근 검색 ▾', onclick: function (e) {
      e.stopPropagation();
      var open = pop.hidden;
      if (open) D.set(pop, D.keywordPicker(function (t) { input.value = t; D.goSearch(t); }));  // 열 때마다 새로
      pop.hidden = !open; kwBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    } });
    document.addEventListener('click', function (e) { if (!pop.hidden && !pop.contains(e.target)) { pop.hidden = true; kwBtn.setAttribute('aria-expanded', 'false'); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { pop.hidden = true; kwBtn.setAttribute('aria-expanded', 'false'); kwBtn.focus(); } });
    return D.h('form', { class: 'gnb-search', role: 'search', onsubmit: function (e) { e.preventDefault(); D.goSearch(input.value); } },
      D.svg('M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M20 20l-4-4', 18), input, kwBtn,
      D.h('button', { type: 'submit', class: 'btn small primary', text: '검색' }), pop);
  }

  /* 관리자: 메일 리포트 전송 — 내용 확인 → [나에게 시험 발송] / [수신자 전체에게 보내기]
     요청은 mail_requests 에 남고 GitHub 작업 mail-send 가 보냄 (Supabase Vault 설정 시 바로, 아니면 다음 실행 때) */
  var REQ_ST = { requested: ['대기', 'warn'], dispatched: ['보내는 중', 'warn'], sent: ['보냄', 'ok'], failed: ['실패', 'bad'], skipped: ['건너뜀', 'gray'] };
  /* 오늘 메일 자동 발송 상태 (관리자): 예약 시각까지 '오늘의 결론 입력'이 있어야 자동 발송, 없으면 보류 → 직접 보내기 */
  D.openMailDialog = function () { return openMailDialog(); };
  D.mailAutoStatus = function () {
    var box = D.h('div', { class: 'mail-over-tile mail-auto' }, D.h('span', { class: 'note', text: '오늘 자동 발송' }), D.h('b', { text: '확인 중…' }));
    var today = D.today();
    function kstHM(ts) { return ts ? new Date(new Date(ts).getTime() + 9 * 3600e3).toISOString().slice(11, 16) : ''; }
    function addMin(hm, n) { var m = Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5)) + n; return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); }
    // 결론을 예약 시각 뒤에 입력했을 때: 자동 발송은 이미 보류됐으므로 여기서 바로 보냄 (수신자 전체, 오늘 날짜)
    async function sendNow(btn) {
      if (!window.confirm('오늘(' + D.fmtLong(today) + ') 메일을 수신자 전체에게 지금 보낼까요?')) return;
      btn.disabled = true; btn.textContent = '요청하는 중…';
      try {
        var r = await D.rpc('admin_request_mail', { p_date: today, p_test_to: null });
        D.set(box, D.h('span', { class: 'note', text: '오늘 자동 발송' }), D.h('b', { text: '바로 발송 요청함' }),
          D.h('span', { class: 'note', text: r && r.dispatched ? '보내는 중입니다. 1~2분 뒤 메일 리포트 › 최근 보내기 기록에서 결과를 확인하세요.'
            : '요청을 남겼습니다. 바로 보내려면 GitHub › Actions › mail-send › Run workflow 를 누르세요.' }));
        box.className = 'mail-over-tile mail-auto ok' + (box.classList.contains('wide') ? ' wide' : '');
      } catch (e) { btn.disabled = false; btn.textContent = '지금 바로 발송'; window.alert('요청하지 못했습니다: ' + ((e && e.message) || e)); }
    }
    Promise.all([
      D.rpc('dash_schedules').catch(function () { return {}; }),
      D.q(D.sb.from('daily_summaries').select('model,status,created_at,updated_at').eq('kind', 'daily').eq('summary_date', today)).catch(function () { return []; }),
      D.q(D.sb.from('mail_send_logs').select('status,sent_at').eq('mail_kind', 'daily').eq('mail_date', today).in('status', ['success', 'partial']).limit(1)).catch(function () { return []; }),
      D.q(D.sb.from('mail_requests').select('status,requested_at').eq('mail_kind', 'daily').eq('mail_date', today).in('status', ['requested', 'dispatched']).limit(1)).catch(function () { return []; })
    ]).then(function (r) {
      var it = ((r[0] || {}).items || []).filter(function (x) { return x.name === 'mail_daily'; })[0] || {};
      var row = (r[1] || []).filter(function (x) { return x.model === 'claude-app' && x.status !== 'failed'; })[0];
      var entered = !!row;
      var sent = (r[2] || [])[0], pending = (r[3] || [])[0];
      var tm = it.run_time || '';
      var now = new Date(Date.now() + 9 * 3600e3), hm = now.toISOString().slice(11, 16), wd = now.getUTCDay();
      var off = it.weekdays_only && (wd === 0 || wd === 6);
      var past = tm && hm >= tm;
      // 예약 시각 이전에 입력했는지 (마지막 저장 시각 기준. 9시 규칙 결론이 먼저 만든 줄을 덮어쓰므로 created_at 은 못 씀)
      var enteredAt = row ? kstHM(row.updated_at) : '';
      var enteredToday = row && new Date(new Date(row.updated_at).getTime() + 9 * 3600e3).toISOString().slice(0, 10) === today;
      var beforeTime = entered && (!enteredToday || !tm || enteredAt < tm);
      var sendBtn = D.h('button', { type: 'button', class: 'btn small primary', text: '지금 직접 보내기', onclick: openMailDialog });
      var nowBtn = D.h('button', { type: 'button', class: 'btn small primary', text: '지금 바로 발송' });
      nowBtn.onclick = function () { sendNow(nowBtn); };
      var viewBtn = D.h('a', { class: 'btn small', href: D.root + 'index.html?send=1', text: '메일 내용 보기' });
      var inputLink = /admin-summary\.html/.test(location.pathname) ? null : D.h('a', { class: 'btn small', href: 'admin-summary.html', text: '오늘의 결론 입력 →' });
      var st, cls = '', note, acts = null;
      if (sent) { st = '발송 완료'; note = D.fmtTime(sent.sent_at) + ' 에 보냄'; }
      else if (pending) { st = '발송 요청 처리 중'; cls = ' ok'; note = D.fmtTime(pending.requested_at) + ' 에 요청함 · 1~2분 뒤 결과 확인'; }
      else if (it.enabled === false) { st = '자동 발송 꺼짐'; note = '메일 수신자 화면에서 켤 수 있음 · 필요하면 직접 보내기'; acts = sendBtn; }
      else if (off) { st = '오늘은 쉼 (주말)'; note = '평일에만 자동 발송'; }
      else if (entered && !past) { st = tm + ' 자동 발송 예정'; cls = ' ok'; note = '오늘의 결론이 입력되어 있어 예약 시각에 보냅니다'; }
      else if (entered && beforeTime && hm < addMin(tm, 20)) { st = '자동 발송 진행 중'; cls = ' ok'; note = '예약 시각에 보내는 중입니다 · 잠시 뒤 다시 확인하세요'; }
      else if (entered) {
        // 예약 시각이 지난 뒤 결론을 입력했거나, 자동 발송 기록이 없음 → 바로 보내기
        st = beforeTime ? '자동 발송 기록 없음' : '결론 입력 완료 · 아직 안 보냄';
        cls = ' warn';
        note = beforeTime ? '예약 시각이 지났는데 보낸 기록이 없습니다. 내용을 확인하고 바로 보내세요'
          : tm + ' 자동 발송은 결론이 없어 보류됐습니다 (' + enteredAt + ' 입력). 바로 보내세요';
        acts = [viewBtn, nowBtn];
      }
      else if (tm && hm < tm) { st = '결론 미입력 · ' + tm + ' 전까지 입력'; cls = ' warn'; note = '입력하지 않으면 자동 발송은 보류되고, 직접 보내야 합니다'; acts = inputLink; }
      else { st = '보류됨 (결론 미입력)'; cls = ' warn'; note = '오늘의 결론을 입력하면 여기에 [지금 바로 발송] 버튼이 나옵니다'; acts = [inputLink, sendBtn]; }
      box.className = 'mail-over-tile mail-auto' + cls + (box.classList.contains('wide') ? ' wide' : '');
      D.set(box, D.h('span', { class: 'note', text: '오늘 자동 발송' }), D.h('b', { text: st }), D.h('span', { class: 'note', text: note }),
        acts ? D.h('span', { class: 'chips' }, acts) : null);
    });
    return box;
  };

  /* 관리자: 출처를 골라 지금 수집 실행 (수집 현황 · 기준 정보에서 키워드를 바꾼 뒤)
     GitHub 작업을 깨움 (admin_run_crawl). '전체 출처' = 출처마다 하나씩 요청 · '매일 수집' = 평소 매일 수집과 같음
     o: { title, note, source: 기본 출처, back: 기본 다시 볼 기간(0=자동, 7, 30), compact } */
  var CRAWL_SRC = [['all', '전체 출처 (출처마다 하나씩)'], ['daily', '매일 수집 전부 (식약처·이머디·NECA·DART·나라장터·PubMed·KHIDI)'],
    ['mfds_api', '식약처 API (품목 허가)'], ['mfds', '식약처 사이트 (보도자료·공지)'], ['emedi', '이머디 (혁신·디지털·임상)'],
    ['neca', 'NECA (신의료기술·평가 유예)'], ['news', '뉴스'], ['dart', 'DART 공시'], ['g2b', '나라장터 (입찰·낙찰)'], ['pubmed', 'PubMed (학술 논문)'], ['khidi', 'KHIDI (혁신형 의료기기기업)']];
  var CRAWL_ALL = ['mfds_api', 'mfds', 'emedi', 'neca', 'dart', 'g2b', 'pubmed', 'khidi', 'news'];
  D.crawlRunCard = function (o) {
    o = o || {};
    var h = D.h;
    var src = h('select', { class: 'input', id: 'cr-src', 'aria-label': '수집할 출처' },
      CRAWL_SRC.map(function (x) { return h('option', { value: x[0], text: x[1], selected: x[0] === (o.source || 'daily') }); }));
    var back = h('select', { class: 'input', id: 'cr-back', 'aria-label': '다시 볼 기간' },
      [['0', '마지막 수집 이후만 (보통)'], ['7', '최근 7일 다시 보기'], ['30', '최근 30일 다시 보기']].map(function (x) {
        return h('option', { value: x[0], text: x[1], selected: String(o.back || 0) === x[0] });
      }));
    var msg = h('p', { class: 'note', role: 'status' });
    var btn = h('button', { type: 'button', class: 'btn primary', text: '지금 수집 실행' });
    function sync() { back.disabled = src.value === 'daily'; if (back.disabled) back.value = '0'; }
    src.addEventListener('change', sync); sync();
    btn.onclick = async function () {
      var list = src.value === 'all' ? CRAWL_ALL : [src.value];
      var days = Number(back.value), from = days ? D.addDays(D.today(), -days) : null;
      var label = src.options[src.selectedIndex].text;
      if (!window.confirm(label + ' 수집을 지금 실행할까요?' + (from ? '\n(' + D.fmtLong(from) + '부터 다시 봄)' : '') +
          '\n\nGitHub Actions 시간을 출처마다 2~5분 씁니다.')) return;
      btn.disabled = true; msg.textContent = '요청하는 중…';
      var ok = 0, sent = 0, fails = [];
      for (var i = 0; i < list.length; i++) {
        try {
          var r = await D.rpc('admin_run_crawl', { p_source: list[i], p_date_from: from, p_full_scan: false });
          ok++; if (r && r.dispatched) sent++;
        } catch (e) { fails.push(list[i] + ': ' + ((e && e.message) || e)); }
      }
      btn.disabled = false;
      msg.textContent = (sent ? '수집을 요청했습니다 (' + sent + '개). 2~5분 뒤 수집 현황에 회차가 생깁니다.'
          : ok ? 'GitHub 연결(Supabase Vault 의 github_dispatch_token · github_repo)이 없어 요청을 보내지 못했습니다. GitHub › Actions › crawl-manual 에서 직접 실행하세요.'
          : '') + (fails.length ? ' 실패: ' + fails.join(' / ') : '');
      if (o.onDone) o.onDone();
    };
    return h('section', { class: 'card crawl-run' + (o.compact ? ' compact' : ''), 'aria-labelledby': 'cr-h' },
      h('div', { class: 'card-head' }, h('h2', { id: 'cr-h', text: o.title || '지금 수집 실행' }),
        h('span', { class: 'note', text: o.note || '예약 시각을 기다리지 않고 바로 모읍니다 (관리자)' })),
      h('div', { class: 'crawl-run-row' },
        h('label', { class: 'field', for: 'cr-src' }, '출처', src),
        h('label', { class: 'field', for: 'cr-back' }, '다시 볼 기간', back), btn),
      h('p', { class: 'note', text: '보통은 "마지막 수집 이후만"이면 됩니다. 키워드를 새로 넣었거나 바꿨다면 "최근 30일 다시 보기"로 지난 글에도 새 키워드를 적용하세요. 같은 출처는 3분에 한 번만 요청됩니다.' }),
      msg);
  };

  /* 2026-12-17 연구·과제 '학술 논문 정리' 칸: Claude 정리된 건수 · 관리자는 [Claude 앱으로 정리하기] (API 없이, 오늘의 결론 입력 › 학술 논문 정리 탭) */
  D.paperAiCard = function () {
    var h = D.h;
    var el = h('section', { class: 'card paper-ai-card', 'aria-labelledby': 'pai-h' });
    var isAdmin = D.role === 'admin';
    if (!isAdmin) { el.hidden = true; return el; }  // 정리 현황은 관리자에게만
    (async function () {
      var s;
      try { s = await D.rpc('dash_paper_ai_status'); } catch (e) { el.hidden = true; return; }  // SQL 전이면 숨김
      if (!s) { el.hidden = true; return; }
      D.set(el,
        h('div', { class: 'card-head' }, h('h2', { id: 'pai-h', text: '학술 논문 정리' })),
        h('div', { class: 'pai-row' },
          h('span', { class: 'pai-stat' }, h('b', { text: D.num(s.done) }), ' / ' + D.num(s.total) + '건 번역·요약됨'),
          s.pending ? h('span', { class: 'badge warn', text: '번역 전 ' + D.num(s.pending) }) : h('span', { class: 'badge rel rel-high', text: '모두 정리됨' }),
          isAdmin ? h('a', { class: 'btn primary', href: D.root + 'admin-summary.html?tab=paper', text: s.pending ? 'Claude 앱으로 정리하기 (' + D.num(s.pending) + '건)' : '논문 정리 화면' }) : null));
    })();
    return el;
  };

  /* 메일 리포트 전송 = SUMMARY 화면 그대로 (메일에 들어가는 결론·주목 기업·소식을 화면 그대로 확인) + 위에 보내기 막대 */
  function openMailDialog() { location.href = D.root + 'index.html?send=1'; }
  /* 메일 보내기 칸. o.inline = 메일 리포트 화면 안(닫기 없이, SUMMARY 미리보기 링크), 기본 = SUMMARY 위 (?send=1) */
  D.mailSendBar = function (o) {
    o = o || {};
    var day = D.today();
    var dayEl = D.h('b'), nEl = D.h('b', { text: '…' });
    var msg = D.h('span', { role: 'status', class: 'note' });
    var hist = D.h('div');
    var all = D.h('button', { type: 'button', class: 'btn primary', disabled: true, onclick: function () { request(null); } }, '수신자 전체에게 보내기');
    async function drawHistory() {
      try {
        var rows = await D.q(D.sb.from('mail_requests').select('request_id,mail_date,mail_kind,status,message,requested_at,processed_at').order('requested_at', { ascending: false }).limit(5));
        D.set(hist, rows.length ? D.h('table', { class: 'grid' },
          D.h('thead', null, D.h('tr', null, ['요청 시각', '날짜', '종류', '상태', '결과'].map(function (x) { return D.h('th', { text: x }); }))),
          D.h('tbody', null, rows.map(function (r) {
            var st = REQ_ST[r.status] || [r.status, 'gray'];
            return D.h('tr', null, D.h('td', { class: 'nowrap', text: D.fmtTime(r.requested_at) }), D.h('td', { class: 'nowrap', text: D.fmt(r.mail_date) }),
              D.h('td', { text: r.mail_kind === 'test' ? '시험(나에게)' : '수신자 전체' }), D.h('td', null, D.badge(st[0], st[1])), D.h('td', { text: r.message || '' }));
          }))) : D.h('p', { class: 'note', text: '아직 보낸 기록이 없습니다.' }));
      } catch (e) { D.set(hist, D.fail(e)); }
    }
    async function request(testTo) {
      if (!testTo && !window.confirm('수신자 전체에게 ' + D.fmtLong(day) + ' 메일을 보낼까요?')) return;
      msg.textContent = '요청하는 중…';
      try {
        var r = await D.rpc('admin_request_mail', { p_date: day, p_test_to: testTo || null });
        msg.textContent = r && r.dispatched
          ? '보내는 중입니다. 1~2분 뒤 아래 기록에서 결과를 확인하세요.'
          : '요청을 남겼습니다. 바로 보내려면 GitHub › Actions › mail-send › Run workflow 를 누르세요 (값은 비워 두면 요청을 처리).';
      } catch (e) { msg.textContent = '요청하지 못했습니다: ' + (e.message || e); }
      drawHistory();
      if (o.onSent) setTimeout(o.onSent, 90000);  // 1~2분 뒤 결과(마지막 발송·목록) 다시 읽기
    }
    D.q(D.sb.from('mail_recipients').select('recipient_id').eq('is_active', true).eq('receive_daily', true))
      .then(function (rows) { nEl.textContent = rows.length + '명'; all.disabled = !rows.length; }, function () { nEl.textContent = '–'; });
    drawHistory();
    var el = D.h('section', { class: 'card mail-send', 'aria-labelledby': 'mail-send-h' },
      D.h('div', { class: 'card-head' }, D.h('h2', { id: 'mail-send-h', text: o.inline ? '메일 보내기' : '메일 리포트 전송' }),
        o.inline
          ? D.h('span', { class: 'note' }, '메일 내용 = 오늘 SUMMARY 화면 · ',
              D.h('a', { href: D.root + 'index.html?send=1', text: '메일 내용 미리보기 →' }))
          : D.h('span', { class: 'note', text: '아래 SUMMARY 화면이 그대로 메일 내용입니다' }),
        o.inline ? null : D.h('a', { class: 'btn small right', href: D.root + 'index.html', text: '닫기' })),
      D.h('div', { class: 'mail-send-row' },
        D.h('div', { class: 'mail-fact' }, D.h('span', { class: 'note', text: '보내는 날' }), dayEl),
        D.h('div', { class: 'mail-fact' }, D.h('span', { class: 'note', text: '받는 사람' }), nEl, D.h('a', { href: D.root + 'admin-recipients.html', text: '수신자 관리' })),
        D.h('div', { class: 'chips mail-actions' },
          D.h('button', { type: 'button', class: 'btn', onclick: function () { request(D.user.email); } }, '나에게 시험 발송'), all)),
      msg,
      D.h('details', { class: 'mail-hist' }, D.h('summary', { text: '최근 보내기 기록' }), hist));
    el.setDay = function (d) { day = d; dayEl.textContent = D.fmtLong(d); };
    el.setDay(day);
    return el;
  };
  async function loadCrawlHealth() {
    try { drawCrawlHealth(await D.q(D.sb.from('v_crawl_latest').select('source_system,status,completed_at'))); }
    catch (e) { var st2 = document.getElementById('side-stat'); if (st2) D.set(st2, D.h('b', { text: '수집 상태' }), D.h('span', { text: '확인 못 함' })); }
  }
  function drawCrawlHealth(rows) {
    var last = rows.map(function (r) { return r.completed_at; }).filter(Boolean).sort().pop();
    var bad = {};
    var all = {};
    rows.forEach(function (r) { all[r.source_system] = 1; if (['failed', 'structure_error', 'auth_error'].indexOf(r.status) >= 0) bad[r.source_system] = 1; });
    var nAll = Object.keys(all).length, nBad = Object.keys(bad).length;
    var st = document.getElementById('side-stat');
    if (st) D.set(st, D.h('b', { text: '수집 상태' }), D.h('span', { text: nAll ? '정상 ' + (nAll - nBad) + ' · 점검 필요 ' + nBad : '기록 없음' }),
      D.h('span', { text: '마지막 ' + (last ? D.fmtTime(last) : '–') }));
  }
  /* 다음 자동 실행 (수집·메일 중 가장 가까운 것) */
  async function loadNextSchedule() {
    var box = document.getElementById('side-next');
    if (!box) return;
    try {
      var s = await D.rpc('dash_schedules');
      var now = new Date(), best = null;
      ((s && s.items) || []).filter(function (x) { return x.enabled; }).forEach(function (x) {
        for (var i = 0; i < 8; i++) {   // 오늘부터 8일 안에서 다음 실행 시각 (한국 시간)
          var day = D.addDays(D.today(), i);
          var wd = new Date(day + 'T12:00:00+09:00').getUTCDay();
          if (x.weekdays_only && (wd === 0 || wd === 6)) continue;
          var t = new Date(day + 'T' + x.run_time + ':00+09:00');
          if (t > now) { if (!best || t < best.t) best = { t: t, x: x, day: day }; break; }
        }
      });
      if (!best) { D.set(box, D.h('small', { text: '다음 일정' }), D.h('b', { text: '자동 실행 꺼짐' }), D.h('small', { text: '수집 현황에서 시각을 정합니다' })); return; }
      var mins = Math.round((best.t - now) / 60000);
      D.set(box, D.h('small', { text: '다음 일정 · ' + (best.x.name === 'mail_daily' ? '요약 메일' : '매일 수집') }), D.h('b', { text: best.x.label }),
        D.h('small', { text: D.fmt(best.day) + ' ' + best.x.run_time }),
        D.h('span', { class: 'd', text: mins < 60 ? mins + '분 뒤' : mins < 1440 ? Math.floor(mins / 60) + '시간 뒤' : 'D-' + Math.ceil(mins / 1440) }));
    } catch (e) { D.set(box, D.h('small', { text: '다음 일정' }), D.h('b', { text: '확인 못 함' })); }
  }

  // ---- 글자 크기 ----------------------------------------------------------
  function bigOn() { try { return localStorage.getItem('dfind-big') === '1'; } catch (e) { return false; } }
  function applyFont() { document.documentElement.classList.toggle('big', bigOn()); }
  function setFontLabel() { var b = document.getElementById('font-toggle'); if (b && b.lastChild) b.lastChild.textContent = bigOn() ? '글자 보통으로' : '글자 크게'; }
  function toggleFont() { try { localStorage.setItem('dfind-big', bigOn() ? '0' : '1'); } catch (e) { /* 저장 안 돼도 이번 화면만 */ } applyFont(); setFontLabel(); }
  applyFont();

  async function logout() { D.clearCache(); await D.sb.auth.signOut(); location.href = D.root + 'login.html'; }

  // ---- 시작: 로그인·권한 확인 ---------------------------------------------
  D.boot = async function (page, opts) {
    var o = opts || {};
    var main = document.getElementById('main');
    if (!D.sb) {
      renderNav(page, null);
      D.set(main, D.h('p', { class: 'notice error', text: '설정이 비어 있습니다. assets/js/config.js 에 Supabase 주소와 anon 키를 넣어 주세요.' }));
      return null;
    }
    var s = (await D.sb.auth.getSession()).data.session;
    if (!s) { location.replace(D.root + 'login.html'); return null; }
    D.user = s.user;
    // 2026-12-14 속도: 권한·이름·NEW 기준·수집 상태를 한 번에 (dash_boot), 5분 동안 이 탭에 보관
    var b = await bootInfo(s.user.id);
    if (b.must_change_password) { location.replace(D.root + 'login.html?change=1'); return null; }
    D.role = b.role || null;
    D.userName = b.name || null;
    Object.keys(b.new_since || {}).forEach(function (k) { D.newSince[k] = b.new_since[k]; });
    renderNav(page, D.role);
    if (!D.role) {
      D.set(main, D.h('p', { class: 'notice error', text: '이 계정에는 아직 권한이 없습니다. 관리자에게 권한을 요청해 주세요. (' + s.user.email + ')' }));
      return null;
    }
    if (o.admin && D.role !== 'admin') {
      D.set(main, D.h('p', { class: 'notice error', text: '관리자만 쓸 수 있는 화면입니다.' }));
      return null;
    }
    if (b.crawl) drawCrawlHealth(b.crawl); else loadCrawlHealth();
    return main;
  };
  var BOOT_KEY = 'dfind-boot';
  async function bootInfo(uid) {
    if (!reloaded) {
      try {
        var c = JSON.parse(sessionStorage.getItem(BOOT_KEY) || 'null');
        if (c && c.uid === uid && Date.now() - c.t < CACHE_MS) return c.d;
      } catch (e) { /* 보관된 것 없음 */ }
    }
    var d = null;
    try { d = await D.rpc('dash_boot'); }
    catch (e) {
      // SQL(20261214e)을 아직 안 돌렸으면 예전 방식 (네 번 물어봄)
      d = { role: null, name: null, must_change_password: false, new_since: {}, crawl: null };
      try { var rr = await D.q(D.sb.from('user_roles').select('role').eq('user_id', uid).maybeSingle()); d.role = rr && rr.role; } catch (e2) { /* 권한 없음 */ }
      try {
        var pr = await D.q(D.sb.from('user_profiles').select('display_name,must_change_password').eq('user_id', uid).maybeSingle());
        if (pr) { d.name = pr.display_name; d.must_change_password = !!pr.must_change_password; }
      } catch (e3) { /* 이름 없음 */ }
      if (d.role) { try { (await D.rpc('dash_new_since')).forEach(function (r) { d.new_since[r.source_system] = r.since; }); } catch (e4) { console.error(e4); } }
      return d;
    }
    d = d || {};
    if (d.role && !d.must_change_password) { try { sessionStorage.setItem(BOOT_KEY, JSON.stringify({ uid: uid, t: Date.now(), d: d })); } catch (e) { /* 보관 못 해도 됨 */ } }
    return d;
  }

  // ---- 조회 막대: 오늘 · 최근 7일 · 최근 30일 · 날짜 지정 · 기간 지정 --------
  // 고른 값은 주소(?per=7, ?day=…, ?from=…&to=…)에 남아 새로고침·공유해도 유지됨
  D.periodBar = function (opts) {
    var o = opts || {};
    var p = new URLSearchParams(location.search);
    var TODAY = D.today();
    var st = { per: p.get('per') || o.defaultPer || '7', day: p.get('day') || TODAY, from: p.get('from') || D.addDays(TODAY, -6), to: p.get('to') || TODAY };
    if (o.dayOnly) st.per = 'day'; // SUMMARY: 날짜 하나만 고름 (기간 없음)
    if (st.day > TODAY) st.day = TODAY;
    var el = D.h('section', { class: 'period', 'aria-label': '날짜·기간 선택' });
    function range() {
      if (st.per === 'day') return { from: st.day, to: st.day };
      if (st.per === 'range') return st.from <= st.to ? { from: st.from, to: st.to } : { from: st.to, to: st.from };
      return { from: D.addDays(TODAY, -(Number(st.per) - 1)), to: TODAY };
    }
    function save() {
      var q = new URLSearchParams(location.search);
      ['per', 'day', 'from', 'to'].forEach(function (k) { q.delete(k); });
      if (o.dayOnly) { q.set('day', st.day); history.replaceState(null, '', '?' + q.toString()); return; }
      q.set('per', st.per);
      if (st.per === 'day') q.set('day', st.day);
      if (st.per === 'range') { q.set('from', st.from); q.set('to', st.to); }
      history.replaceState(null, '', '?' + q.toString());
    }
    function fire() { save(); draw(); var r = range(); r.per = st.per; o.onChange(r); }
    function draw() {
      var r = range();
      var presets = [['1', '오늘'], ['7', '최근 7일'], ['30', '최근 30일'], ['day', '날짜 지정'], ['range', '기간 지정']];
      var kids = [D.h('b', { text: o.dayOnly ? '날짜' : (o.label || '조회') })];
      if (o.dayOnly) {
        kids.push(D.h('button', { type: 'button', class: 'btn', 'aria-pressed': st.day === TODAY ? 'true' : 'false', text: '오늘',
          onclick: function () { st.day = TODAY; fire(); } }));
      } else {
        kids.push(D.h('div', { class: 'group', role: 'group', 'aria-label': '빠른 선택' }, presets.map(function (x) {
          return D.h('button', { type: 'button', class: 'btn', 'aria-pressed': st.per === x[0] ? 'true' : 'false', text: x[1],
            onclick: function () { st.per = x[0]; fire(); } });
        })));
      }
      if (st.per === 'day') {
        kids.push(D.h('div', { class: 'group' },
          D.h('button', { type: 'button', class: 'icon-btn', 'aria-label': '하루 전', onclick: function () { st.day = D.addDays(st.day, -1); fire(); } }, D.svg('M15 5l-7 7 7 7')),
          D.h('label', { class: 'field inline' }, o.dayOnly ? '날짜 선택' : '날짜', D.h('input', { type: 'date', value: st.day, max: TODAY,
            onchange: function (e) { if (e.target.value) { st.day = e.target.value > TODAY ? TODAY : e.target.value; fire(); } } })),
          D.h('button', { type: 'button', class: 'icon-btn', 'aria-label': '하루 뒤', disabled: st.day >= TODAY,
            onclick: function () { if (st.day < TODAY) { st.day = D.addDays(st.day, 1); fire(); } } }, D.svg('M9 5l7 7-7 7'))));
      }
      if (st.per === 'range') {
        kids.push(D.h('div', { class: 'group' },
          D.h('label', { class: 'field inline' }, '시작일', D.h('input', { type: 'date', value: st.from, max: TODAY,
            onchange: function (e) { if (e.target.value) { st.from = e.target.value; fire(); } } })),
          D.h('span', { 'aria-hidden': 'true', text: '~' }),
          D.h('label', { class: 'field inline' }, '종료일', D.h('input', { type: 'date', value: st.to, max: TODAY,
            onchange: function (e) { if (e.target.value) { st.to = e.target.value > TODAY ? TODAY : e.target.value; fire(); } } }))));
      }
      kids.push(D.h('span', { class: 'range', text: r.from === r.to ? D.fmt(r.to) : D.fmt(r.from) + ' ~ ' + D.fmt(r.to) }));
      D.set(el, kids);
    }
    el.start = function () { fire(); };
    el.range = range;
    el.setRange = function (from, to) { st.per = 'range'; st.from = from; st.to = to > TODAY ? TODAY : to; fire(); };  // 주차 고르기 등
    draw();
    return el;
  };

  // ---- 화면 위쪽 제목 ------------------------------------------------------
  D.header = function (title, sub, opts) {
    var o = opts || {};
    return D.h('header', { class: 'top' },
      D.h('div', { class: 'grow' },
        D.h('h1', { class: 'title' }, o.dot ? D.h('span', { class: 'dot ' + o.dot }) : null, title, o.admin ? D.h('span', { class: 'admin-tag', text: '관리자 전용' }) : null),
        sub ? D.h('p', { class: 'sub', text: sub }) : null),
      o.right || null);
  };
})();
