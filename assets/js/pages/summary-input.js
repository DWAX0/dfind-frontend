/* 관리자 › 오늘의 결론 입력 (API 비용 없이 Claude 앱으로, 프롬프트 v3 · 2026-11-30)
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
  var bar = D.periodBar({ dayOnly: true, onChange: function (r) { day = r.to; load(); } });
  // 탭: [오늘의 결론] [학술 논문 정리] (2026-12-17, 논문 정리도 같은 메뉴에서 · ?tab=paper)
  var tab = new URLSearchParams(location.search).get('tab') === 'paper' ? 'paper' : 'brief';
  var tabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Claude 앱으로 정리할 것' });
  var briefPanel = h('div', { role: 'tabpanel', class: 'stack' });
  var paperPanel = h('div', { role: 'tabpanel', class: 'stack' });
  function drawTabs() {
    D.set(tabs, [['brief', '오늘의 결론'], ['paper', '학술 논문 정리']].map(function (t) {
      return h('button', { type: 'button', class: 'tab', role: 'tab', 'aria-selected': tab === t[0] ? 'true' : 'false', text: t[1],
        onclick: function () { tab = t[0]; var q = new URLSearchParams(location.search); q.set('tab', tab); history.replaceState(null, '', '?' + q); drawTabs(); } });
    }));
    briefPanel.hidden = tab !== 'brief';
    paperPanel.hidden = tab !== 'paper';
    if (tab === 'paper' && !paperPanel.firstChild) paperPanel.appendChild(D.paperInputView());
  }
  D.set(main,
    D.header('오늘의 결론 입력', 'API 비용 없이, 회사에서 쓰는 Claude 앱으로 오늘의 결론(프롬프트 v3)과 학술 논문 정리를 만들어 저장합니다', { admin: true }),
    tabs, briefPanel, paperPanel);
  drawTabs();
  D.set(briefPanel,
    bar, msg,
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
})();
