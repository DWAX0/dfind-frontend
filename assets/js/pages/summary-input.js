/* 관리자 › 오늘의 결론 입력 (API 비용 없이 Claude 앱으로, 프롬프트 v3 · 2026-11-30)
   탭: [한 번에 (결론 + 논문)] (2026-12-24, 기본) · [오늘의 결론] · [학술 논문 정리]
   ① 날짜를 고르고 "Claude 에 붙여넣을 글 복사" → ② Claude 앱에 붙여넣기 → ③ 받은 답(JSON)을 붙여넣고 저장
   글 만들기·답 풀기·저장은 DB 함수(admin_brief_prompt · admin_preview_brief · admin_save_brief)가 함
   저장하면 daily_summaries 에 model = 'claude-app' 으로 남고, 9시 자동 작업이 덮어쓰지 않음 */
(async function () {
  'use strict';
  var main = await D.boot('summary-input', { admin: true });
  if (!main) return;
  var h = D.h;
  var day = D.today();
  var prompt = null;  // {system, user, input_count, candidate_count} — DB 함수 brief_prompt_raw (Claude API 작업과 같은 글)

  var msg = h('p', { class: 'notice', role: 'status', hidden: true });
  var current = h('div');
  var promptBox = h('textarea', { class: 'input', id: 'prompt', rows: '10', readonly: true, 'aria-label': 'Claude 에 붙여넣을 글' });
  var answer = h('textarea', { class: 'input', id: 'answer', rows: '9', placeholder: '{ "headline": "…", "columns": [ … ], "tech_detection": { … }, "market_signals": [ … ], "today_keywords": [ … ] }' });
  var preview = h('div');
  var countNote = h('span', { class: 'note' });
  function say(text, kind) { msg.hidden = false; msg.className = 'notice ' + (kind || 'info'); msg.textContent = text; }

  var autoBox = h('div', { class: 'mail-over-tiles one' }, D.mailAutoStatus());
  var bar = D.periodBar({ dayOnly: true, onChange: function (r) { day = r.to; load(); combo.load(); } });
  var barBox = h('div', null, bar);
  // 탭: [한 번에 (결론 + 논문)] [오늘의 결론] [학술 논문 정리] (2026-12-24 한 번에 추가, 기본 탭 · ?tab=brief|paper)
  var tab = ({ paper: 'paper', brief: 'brief' })[new URLSearchParams(location.search).get('tab')] || 'combo';
  var comboPanel = h('div', { role: 'tabpanel', class: 'stack' });
  var tabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Claude 앱으로 정리할 것' });
  var briefPanel = h('div', { role: 'tabpanel', class: 'stack' });
  var paperPanel = h('div', { role: 'tabpanel', class: 'stack' });
  function drawTabs() {
    D.set(tabs, [['combo', '한 번에 (결론 + 논문)'], ['brief', '오늘의 결론'], ['paper', '학술 논문 정리']].map(function (t) {
      return h('button', { type: 'button', class: 'tab', role: 'tab', 'aria-selected': tab === t[0] ? 'true' : 'false', text: t[1],
        onclick: function () { tab = t[0]; var q = new URLSearchParams(location.search); q.set('tab', tab); history.replaceState(null, '', '?' + q); drawTabs(); } });
    }));
    briefPanel.hidden = tab !== 'brief';
    paperPanel.hidden = tab !== 'paper';
    comboPanel.hidden = tab !== 'combo';
    barBox.hidden = tab === 'paper';  // 날짜는 결론에만 (한 번에 · 오늘의 결론 같이 씀)
    if (tab === 'paper' && !paperPanel.firstChild) paperPanel.appendChild(D.paperInputView());
  }
  D.set(main,
    D.header('오늘의 결론 입력', 'API 비용 없이, 회사에서 쓰는 Claude 앱으로 오늘의 결론(프롬프트 v3)과 학술 논문 정리를 만들어 저장합니다', { admin: true }),
    tabs, barBox, comboPanel, briefPanel, paperPanel);
  drawTabs();
  D.set(briefPanel,
    msg,
    autoBox,
    h('p', { class: 'note', text: '메일 자동 발송 규칙: 예약 시각 전에 오늘의 결론을 저장하면 그 시각에 자동 발송 · 저장하지 않으면 자동 발송은 보류되고 메일 리포트에서 직접 보냅니다.' }),
    h('section', { class: 'card' }, h('h2', { text: '지금 저장된 결론' }), current),
    h('section', { class: 'card' },
      h('div', { class: 'card-head' }, h('h2', { text: '① Claude 에 붙여넣을 글 복사' }), countNote),
      h('p', { class: 'note', text: '요청문(시스템 프롬프트 v3)과 최근 7일 소식 · 신기술 확보 후보(4주) · 핵심 키워드 집계 · 주목 기업이 함께 들어 있습니다. 네이버 검색 기사는 이용 약관(인공지능 사용 금지)에 따라 빠지고, 칼럼·주가·인사 기사도 뺐습니다.' }),
      h('div', { class: 'chips' },
        h('button', { type: 'button', class: 'btn primary', text: '글 복사하기 (PC)', onclick: copy }),
        h('button', { type: 'button', class: 'btn primary', text: '모바일: md 파일로 보내기', onclick: shareFile }),
        h('a', { class: 'btn', href: 'https://claude.ai/new', target: '_blank', rel: 'noopener noreferrer', text: 'Claude 앱 열기 (새 창)' })),
      h('p', { class: 'note', text: '모바일에서는 "md 파일로 보내기" → 공유 창에서 Claude 를 고르면 PC 처럼 md 파일로 첨부됩니다. 공유 창이 안 뜨는 폰은 md 파일을 내려받으니, Claude 앱에서 + → 파일로 첨부해 보내세요.' }),
      promptBox),
    h('section', { class: 'card' },
      h('h2', { text: '② Claude 앱에 붙여넣고 보내기 → ③ 받은 답(JSON)을 아래에 붙여넣기' }),
      h('label', { class: 'field', for: 'answer' }, 'Claude 가 준 답 (JSON 그대로, ```json 표시가 있어도 됨)', answer),
      preview,
      h('div', { class: 'chips' }, h('button', { type: 'button', class: 'btn primary', text: '이 날짜의 결론으로 저장', onclick: save }))));
  var combo = comboView();
  D.set(comboPanel, combo.el);
  var timer = null;
  answer.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(drawPreview, 400); });
  bar.start();

  async function load() {
    current.replaceChildren(D.loading());
    promptBox.value = '불러오는 중…';
    try {
      prompt = await D.rpc('admin_brief_prompt', { p_date: day });
      countNote.textContent = '최근 7일 소식 ' + prompt.input_count + '건 · 신기술 후보 ' + prompt.candidate_count + '건';
      promptBox.value = prompt.input_count || prompt.candidate_count
        ? '[시스템 프롬프트]\n' + prompt.system + '\n\n---\n\n[입력]\n' + prompt.user
        : '이 날짜에는 넘길 정보가 없습니다.';
      var s = await D.q(D.sb.from('daily_summaries').select('*').eq('kind', 'daily').eq('summary_date', day).maybeSingle());
      var HOW = { 'rule-based': '규칙 방식 (자동)', 'claude-app': '담당자가 Claude 앱으로 입력' };
      D.set(current, s
        ? [h('p', { class: 'note', text: (HOW[s.model] || 'Claude API') + ' · ' + D.fmtTime(s.updated_at) + (s.brief ? '' : ' · 예전 방식(문장 목록)') }),
          h('div', { class: 'brief' }, D.briefView(D.briefOf(s)))]
        : D.empty('이 날짜에 저장된 결론이 없습니다.'));
    } catch (e) { D.set(current, D.fail(e)); promptBox.value = ''; }
    drawPreview();
  }

  async function copy() {
    if (!prompt || !(prompt.input_count || prompt.candidate_count)) { say('이 날짜에는 넘길 정보가 없습니다.', 'error'); return; }
    try { await navigator.clipboard.writeText(promptBox.value); say('복사했습니다. Claude 앱에 붙여넣고 보내세요.'); }
    catch (e) { promptBox.focus(); promptBox.select(); say('자동 복사가 막혀 있습니다. 글이 선택되었으니 Ctrl+C 로 복사해 주세요.', 'error'); }
  }

  // 모바일: 글을 md 파일로 만들어 공유 창(Claude 앱 선택) → 안 되면 내려받기. 붙여넣으면 txt 로 바뀌는 것 대신 PC 와 같은 md 첨부
  async function shareFile() {
    if (!prompt || !(prompt.input_count || prompt.candidate_count)) { say('이 날짜에는 넘길 정보가 없습니다.', 'error'); return; }
    var name = 'DFind_결론요청_' + day + '.md';
    var blob = new Blob([promptBox.value], { type: 'text/markdown' });
    var file = null;
    try { file = new File([blob], name, { type: 'text/markdown' }); } catch (e) { file = null; }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'D*Find 오늘의 결론 요청 (' + day + ')' });
        say('공유 창에서 Claude 를 골랐다면 md 파일이 첨부됩니다. 그대로 보내고, 받은 답(JSON)을 아래 ③에 붙여넣으세요.');
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') { say('공유를 취소했습니다.'); return; }
      }
    }
    var url = URL.createObjectURL(blob);
    var a = h('a', { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    say('md 파일(' + name + ')을 내려받았습니다. Claude 앱에서 + → 파일로 첨부해 보내세요.');
  }

  // 답에서 JSON 객체 하나 꺼내기 (```json 블록, 앞뒤 설명이 있어도)
  function parse() {
    var t = answer.value.trim();
    if (!t) return null;
    var i = t.indexOf('{'), j = t.lastIndexOf('}');
    if (i < 0 || j < i) throw new Error('답에서 { … } 를 찾지 못했습니다');
    return JSON.parse(t.slice(i, j + 1));
  }
  async function drawPreview() {
    var a;
    try { a = parse(); } catch (e) { D.set(preview, h('p', { class: 'notice error', text: 'JSON 을 읽지 못했습니다: ' + e.message })); return; }
    if (!a) { D.set(preview, null); return; }
    try {
      var r = await D.rpc('admin_preview_brief', { p_date: day, p_answer: a });
      var b = r.brief, td = b.tech_detection || {};
      var n = b.columns.reduce(function (s, c) { return s + c.issues.length; }, 0);
      D.set(preview, h('p', { class: 'note', text: '저장될 내용 미리보기 · 이슈 ' + n + '개 (근거 id 가 목록에 없는 이슈는 빠짐) · 신기술 확보 ' + (td.secured || []).length +
          ' · 확보 기대 ' + (td.expected || []).length + ' · 시장 시그널 ' + (b.market_signals || []).length + '개' }),
        h('div', { class: 'brief' }, D.briefView(b)));
    } catch (e) { D.set(preview, h('p', { class: 'notice error', text: '미리 보기 실패: ' + ((e && e.message) || e) })); }
  }

  async function save() {
    var a;
    try { a = parse(); } catch (e) { say('JSON 을 읽지 못했습니다: ' + e.message, 'error'); return; }
    if (!a) { say('Claude 가 준 답을 붙여넣어 주세요.', 'error'); return; }
    try {
      await D.rpc('admin_save_brief', { p_date: day, p_answer: a, p_input_count: prompt ? prompt.input_count : 0 });
      say(D.fmtLong(day) + ' 결론을 저장했습니다. SUMMARY 화면에 바로 보입니다.' + (day === D.today() ? ' 예약 시각이 지났다면 위 [지금 바로 발송]으로 보내세요.' : ''));
      D.set(autoBox, D.mailAutoStatus());
      answer.value = '';
      load();
    } catch (e) { say('저장하지 못했습니다: ' + ((e && e.message) || e), 'error'); }
  }

  /* ===== 한 번에 (결론 + 논문) — 2026-12-24 =====
     ① 날짜·논문 수 → 글 하나 복사 (작업 1 학술 논문 정리 + 작업 2 오늘의 결론, 답은 JSON 하나)
     ② Claude 앱 → ③ 답 붙여넣기 → 미리보기 (논문 · 결론) → 저장: 논문 먼저(새 등급), 그다음 결론 */
  function balanced(t, i) {
    var depth = 0, inStr = false, esc = false;
    for (var k = i; k < t.length; k++) {
      var c = t.charAt(k);
      if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === '{' || c === '[') depth++;
      else if (c === '}' || c === ']') { depth--; if (depth === 0) return k; }
    }
    return -1;
  }
  function parseCombo(text) {
    var t = String(text || '').trim().replace(/```(?:json)?/gi, '');
    if (!t) return null;
    var i = t.indexOf('{');
    if (i < 0) throw new Error('답에서 { … } 를 찾지 못했습니다');
    var j = balanced(t, i);
    if (j < 0) throw new Error('답이 중간에 잘린 것 같습니다 (논문 수를 줄여 다시 해 보세요)');
    var raw = t.slice(i, j + 1), o;
    try { o = JSON.parse(raw); } catch (e) { o = JSON.parse(raw.replace(/[\u201C\u201D]/g, '"').replace(/,\s*([}\]])/g, '$1')); }
    // 모양 맞추기: {papers, conclusion} 이 기본. 결론만 / 논문만 와도 받음
    if (o.conclusion || o.papers) return { papers: Array.isArray(o.papers) ? o.papers : [], conclusion: o.conclusion || null };
    if (o.headline || o.columns) return { papers: [], conclusion: o };
    throw new Error('papers · conclusion 이 없습니다');
  }
  function comboText(bp, pp) {
    var hasB = bp && (bp.input_count || bp.candidate_count), nP = (pp && pp.count) || 0;
    if (!hasB && !nP) return '';
    var head = [
      '# D*Find 한 번에 정리 요청 (' + day + ')',
      '',
      '이 요청에는 작업이 ' + ((hasB && nP) ? '2개' : '1개') + ' 있습니다. ' + ((hasB && nP) ? '작업 1 → 작업 2 순서로 하세요.' : ''),
      nP ? '- 작업 1. 학술 논문 정리 (' + nP + '편): 아래 [작업 1] 규칙대로 논문마다 정리합니다.' : '- 작업 1. 학술 논문 정리: 이번에는 정리할 논문이 없습니다. papers 는 [] 로 두세요.',
      hasB ? '- 작업 2. 오늘의 결론: 아래 [작업 2] 시스템 프롬프트와 입력으로 결론을 만듭니다.' : '- 작업 2. 오늘의 결론: 이 날짜에는 넘길 정보가 없습니다. conclusion 은 null 로 두세요.',
      '',
      '공통 규칙',
      '- 각 작업 안의 "JSON 하나만 출력하세요" 문구는 그 작업의 답 모양을 말합니다. 최종 출력은 아래 하나뿐입니다.',
      (hasB && nP) ? '- 작업 2 입력 [5]의 논문이 작업 1에도 있으면(같은 PMID), 작업 1에서 정한 grade·design·한 줄 요약을 따르세요. 저장할 때 작업 1 결과가 먼저 반영됩니다.' : null,
      '- 초록·입력에 없는 사실이나 수치는 만들지 마세요.',
      '',
      '최종 출력 (다른 말 없이 JSON 하나):',
      '{"papers": [작업 1의 논문 객체들, 없으면 []], "conclusion": {작업 2의 결론 JSON, 없으면 null}}',
      ''
    ].filter(function (x) { return x !== null; });
    var body = [];
    if (nP) body.push('====================\n[작업 1] 학술 논문 정리\n====================\n' + pp.text.replace('{"papers": [{', '(작업 1 답 모양 — 최종 출력의 papers 배열에 넣으세요)\n{"papers": [{'));
    if (hasB) body.push('====================\n[작업 2] 오늘의 결론\n====================\n[시스템 프롬프트]\n' + bp.system + '\n\n---\n\n[입력]\n' + bp.user);
    return head.join('\n') + '\n' + body.join('\n\n');
  }
  function comboView() {
    var bp = null, pp = null;
    var cmsg = h('p', { class: 'notice', role: 'status', hidden: true });
    var size = h('select', { class: 'input', 'aria-label': '이번에 정리할 논문 수', onchange: function () { loadC(); } },
      [['0', '논문 없이 (결론만)'], ['5', '논문 5편'], ['10', '논문 10편 (보통)'], ['15', '논문 15편']].map(function (x) { return h('option', { value: x[0], text: x[1], selected: x[0] === '10' }); }));
    var countC = h('span', { class: 'note' });
    var box = h('textarea', { class: 'input', rows: '10', readonly: true, 'aria-label': 'Claude 에 붙여넣을 글 (결론 + 논문)' });
    var ans = h('textarea', { class: 'input', id: 'combo-answer', rows: '9', placeholder: '{ "papers": [ … ], "conclusion": { "headline": "…", "columns": [ … ], … } }' });
    var prev = h('div');
    var saveBtn = h('button', { type: 'button', class: 'btn primary', text: '논문 정리 + 결론 저장' });
    var near = h('p', { class: 'notice', role: 'status', hidden: true });
    function sayC(text, kind) { [cmsg, near].forEach(function (m) { m.hidden = false; m.className = 'notice ' + (kind || 'info'); m.textContent = text; }); }
    async function loadC() {
      box.value = '불러오는 중…';
      try {
        var lim = Number(size.value);
        var r = await Promise.all([D.rpc('admin_brief_prompt', { p_date: day }), lim ? D.rpc('admin_paper_prompt', { p_limit: lim }) : Promise.resolve({ count: 0, pending: null })]);
        bp = r[0]; pp = r[1];
        countC.textContent = '최근 7일 소식 ' + bp.input_count + '건 · 신기술 후보 ' + bp.candidate_count + '건 · 논문 ' + (pp.count || 0) + '편'
          + (pp.pending !== null && pp.pending !== undefined ? ' (정리 남은 논문 ' + pp.pending + '편)' : '');
        box.value = comboText(bp, pp) || '이 날짜에는 넘길 소식도, 정리할 논문도 없습니다.';
      } catch (e) { box.value = ''; sayC('글을 만들지 못했습니다: ' + ((e && e.message) || e), 'error'); }
    }
    async function copyC() {
      if (!comboText(bp, pp)) { sayC('넘길 내용이 없습니다.', 'error'); return; }
      try { await navigator.clipboard.writeText(box.value); sayC('복사했습니다. Claude 앱에 붙여넣고 보내세요. 글이 길면 "md 파일로 보내기"가 더 안정적입니다.'); }
      catch (e) { box.focus(); box.select(); sayC('자동 복사가 막혀 있습니다. 글이 선택되었으니 Ctrl+C 로 복사해 주세요.', 'error'); }
    }
    async function fileC() {
      if (!comboText(bp, pp)) { sayC('넘길 내용이 없습니다.', 'error'); return; }
      var name = 'DFind_한번에_' + day + '.md';
      var blob = new Blob([box.value], { type: 'text/markdown' }), file = null;
      try { file = new File([blob], name, { type: 'text/markdown' }); } catch (e) { file = null; }
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'D*Find 한 번에 정리 (' + day + ')' }); sayC('Claude 를 골랐다면 md 파일이 첨부됩니다. 받은 답(JSON)을 ③에 붙여넣으세요.'); return; }
        catch (e) { if (e && e.name === 'AbortError') { sayC('공유를 취소했습니다.'); return; } }
      }
      var url = URL.createObjectURL(blob), a = h('a', { href: url, download: name });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      sayC('md 파일(' + name + ')을 내려받았습니다. Claude 앱에서 + → 파일로 첨부해 보내세요.');
    }
    async function drawPrev() {
      var a;
      try { a = parseCombo(ans.value); } catch (e) { D.set(prev, h('p', { class: 'notice error', text: 'JSON 을 읽지 못했습니다: ' + e.message })); return; }
      if (!a) { D.set(prev, null); return; }
      var parts = [];
      try {
        if (a.papers.length) {
          var r = await D.rpc('admin_save_paper_ai', { p_answer: { papers: a.papers }, p_dry: true });
          parts.push(h('h3', { text: '학술 논문 ' + r.saved + '편 저장 예정' + (r.skipped ? ' · 빠짐 ' + r.skipped + '편' : '') }),
            h('ul', { class: 'paper-preview' }, (r.items || []).map(function (x) {
              return h('li', null, D.gradeBadge(x.grade, x.design), ' ', h('b', { text: x.title_ko }), x.summary ? D.paperLine({ summary_line: x.summary, highlight: x.highlight }) : null);
            })));
        } else parts.push(h('p', { class: 'note', text: '학술 논문: 이번 답에는 없음' }));
        if (a.conclusion) {
          var b = (await D.rpc('admin_preview_brief', { p_date: day, p_answer: a.conclusion })).brief;
          var n = b.columns.reduce(function (s, c) { return s + c.issues.length; }, 0);
          parts.push(h('h3', { text: '오늘의 결론 · 이슈 ' + n + '개 · 시장 시그널 ' + (b.market_signals || []).length + '개' }),
            h('p', { class: 'note', text: '논문 등급은 저장할 때 위 논문 정리가 먼저 반영된 뒤 다시 확인됩니다 (A·B 만 학술 근거로).' }),
            h('div', { class: 'brief' }, D.briefView(b)));
        } else parts.push(h('p', { class: 'note', text: '오늘의 결론: 이번 답에는 없음' }));
        D.set(prev, parts);
      } catch (e) { D.set(prev, h('p', { class: 'notice error', text: '미리 보기 실패: ' + ((e && e.message) || e) })); }
    }
    async function saveC() {
      var a;
      try { a = parseCombo(ans.value); } catch (e) { sayC('JSON 을 읽지 못했습니다: ' + e.message, 'error'); return; }
      if (!a || (!a.papers.length && !a.conclusion)) { sayC('Claude 가 준 답을 붙여넣어 주세요.', 'error'); return; }
      saveBtn.disabled = true; saveBtn.textContent = '저장하는 중…';
      var done = [];
      try {
        if (a.papers.length) {
          var r = await D.rpc('admin_save_paper_ai', { p_answer: { papers: a.papers }, p_dry: false });
          done.push('논문 ' + r.saved + '편' + (r.skipped ? ' (빠짐 ' + r.skipped + ')' : ''));
        }
        if (a.conclusion) {
          await D.rpc('admin_save_brief', { p_date: day, p_answer: a.conclusion, p_input_count: bp ? bp.input_count : 0 });
          done.push(D.fmtLong(day) + ' 결론');
        }
        D.set(paperPanel, null);  // 학술 논문 정리 탭은 다음에 열 때 새로 불러옴 (남은 논문 수가 바로 맞게)
        var left = null;
        try { left = (await D.rpc('admin_paper_prompt', { p_limit: 1 })).pending; } catch (e2) { left = null; }
        if (left !== null && left !== undefined) done.push(left ? '정리 남은 논문 ' + left + '편 (① 글을 다시 복사해 이어서)' : '정리 남은 논문 없음');
        sayC('저장했습니다: ' + done.join(' · ') + '. SUMMARY · 연구·과제 화면에 바로 보입니다.' + (a.conclusion && day === D.today() ? ' 예약 시각이 지났다면 메일 리포트에서 직접 보내세요.' : ''));
        ans.value = ''; D.set(prev, null);
        D.set(autoBox, D.mailAutoStatus());
        loadC(); load();
      } catch (e) {
        sayC((done.length ? '저장됨: ' + done.join(' · ') + ' / 그다음 단계에서 ' : '') + '저장하지 못했습니다: ' + ((e && e.message) || e), 'error');
      } finally { saveBtn.disabled = false; saveBtn.textContent = '논문 정리 + 결론 저장'; }
    }
    saveBtn.addEventListener('click', saveC);
    var t2 = null;
    ans.addEventListener('input', function () { clearTimeout(t2); t2 = setTimeout(drawPrev, 500); });
    var el = h('div', { class: 'stack' }, cmsg,
      h('section', { class: 'card' },
        h('div', { class: 'card-head' }, h('h2', { text: '① 결론 + 논문 정리 글 하나로 복사' }), countC),
        h('p', { class: 'note', text: '오늘의 결론과 아직 정리 안 된 학술 논문(관련도 높은 것부터)을 한 번에 요청합니다. Claude 가 논문을 먼저 정리하고, 그 등급으로 결론의 학술 근거를 씁니다.' }),
        h('div', { class: 'chips' }, size,
          h('button', { type: 'button', class: 'btn primary', text: '글 복사하기 (PC)', onclick: copyC }),
          h('button', { type: 'button', class: 'btn primary', text: '모바일: md 파일로 보내기', onclick: fileC }),
          h('a', { class: 'btn', href: 'https://claude.ai/new', target: '_blank', rel: 'noopener noreferrer', text: 'Claude 앱 열기 (새 창)' })),
        box),
      h('section', { class: 'card' },
        h('h2', { text: '② Claude 앱에 붙여넣고 보내기 → ③ 받은 답(JSON)을 아래에 붙여넣기' }),
        h('label', { class: 'field', for: 'combo-answer' }, 'Claude 가 준 답 (JSON 그대로, ```json 표시가 있어도 됨)', ans),
        prev,
        h('div', { class: 'chips' }, saveBtn), near));
    return { el: el, load: loadC };
  }
})();
