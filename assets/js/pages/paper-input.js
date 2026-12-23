/* 관리자 › 오늘의 결론 입력 › [학술 논문 정리] 탭 (2026-12-17, API 비용 없이 Claude 앱으로)
   ① 아직 정리 안 된 학술 논문(최근 것부터)을 담은 글 복사 → ② Claude 앱에 붙여넣기 → ③ 받은 답(JSON)을 붙여넣고 저장
   저장하면 제목 번역 · 한 줄 결론(강조 구절) · 연구 설계·근거 등급 · 표본/기간/국가 · 활용·보완·기업이 연구·과제와 시그널 상세 화면에 보임 (model = claude-app, 프롬프트 2-1)
   글 만들기·저장은 DB 함수(admin_paper_prompt · admin_save_paper_ai)가 함 */
D.paperInputView = function () {
  'use strict';
  var h = D.h;
  var root = h('div', { class: 'paper-input' });
  var prompt = null;  // { text, count, pending }

  var msg = h('p', { class: 'notice', role: 'status', hidden: true });
  var size = h('select', { class: 'input', id: 'pp-size', 'aria-label': '한 번에 넣을 논문 수' },
    [['5', '5건'], ['10', '10건 (보통)'], ['15', '15건']].map(function (x) { return h('option', { value: x[0], text: x[1], selected: x[0] === '10' }); }));
  var promptBox = h('textarea', { class: 'input', id: 'pp-prompt', rows: '10', readonly: true, 'aria-label': 'Claude 에 붙여넣을 글' });
  var answer = h('textarea', { class: 'input', id: 'pp-answer', rows: '9', placeholder: '{ "papers": [ { "id": 123, "title_ko": "…", "summary": "…했어요", "highlight": "…", "design": "RCT", "grade": "A", "meta": { … }, "use": "…", "gap": "…", "companies": [ … ] } ] }' });
  var preview = h('div');
  var countNote = h('span', { class: 'note' });
  function say(text, kind) { msg.hidden = false; msg.className = 'notice ' + (kind || 'info'); msg.textContent = text; }
  size.addEventListener('change', load);

  D.set(root,
    msg,
    h('p', { class: 'note', text: '학술 논문을 한 줄 결론 · 근거 등급(A~D) · 활용·보완 · 관련 기업으로 Claude 앱에서 정리해 저장합니다. 정리하기 전에도 근거 등급과 관련도는 규칙(PubMed 논문 유형·제목·초록)으로 바로 보이고, 관련도는 저장해도 규칙 값 그대로입니다.' }),
    h('section', { class: 'card' },
      h('div', { class: 'card-head' }, h('h2', { text: '① Claude 에 붙여넣을 글 복사' }), countNote),
      h('div', { class: 'crawl-run-row' }, h('label', { class: 'field', for: 'pp-size' }, '한 번에 넣을 논문', size)),
      h('p', { class: 'note', text: '아직 정리 안 된 논문을 최근 것부터 담습니다 (제목·초록과 핵심시장 주제 목록, 저자·소속은 넣지 않음). 답이 길어 잘리면 건수를 줄이세요.' }),
      h('div', { class: 'chips' },
        h('button', { type: 'button', class: 'btn primary', text: '글 복사하기 (PC)', onclick: copy }),
        h('button', { type: 'button', class: 'btn primary', text: '모바일: md 파일로 보내기', onclick: shareFile }),
        h('a', { class: 'btn', href: 'https://claude.ai/new', target: '_blank', rel: 'noopener noreferrer', text: 'Claude 앱 열기 (새 창)' })),
      promptBox),
    h('section', { class: 'card' },
      h('h2', { text: '② Claude 앱에 붙여넣고 보내기 → ③ 받은 답(JSON)을 아래에 붙여넣기' }),
      h('label', { class: 'field', for: 'pp-answer' }, 'Claude 가 준 답 (JSON 그대로, ```json 표시가 있어도 됨)', answer),
      preview,
      h('div', { class: 'chips' }, h('button', { type: 'button', class: 'btn primary', text: '논문 정리 저장', onclick: save }))));
  var timer = null;
  answer.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(drawPreview, 400); });
  load();

  async function load() {
    promptBox.value = '불러오는 중…';
    try {
      prompt = await D.rpc('admin_paper_prompt', { p_limit: Number(size.value) });
      countNote.textContent = '이번 글에 ' + prompt.count + '건 · 정리 안 된 논문 모두 ' + prompt.pending + '건';
      promptBox.value = prompt.count ? prompt.text : '정리할 논문이 없습니다. (모두 정리됨)';
    } catch (e) { promptBox.value = ''; say('글을 만들지 못했습니다: ' + ((e && e.message) || e), 'error'); }
  }

  async function copy() {
    if (!prompt || !prompt.count) { say('정리할 논문이 없습니다.', 'error'); return; }
    try { await navigator.clipboard.writeText(promptBox.value); say('복사했습니다. Claude 앱에 붙여넣고 보내세요.'); }
    catch (e) { promptBox.focus(); promptBox.select(); say('자동 복사가 막혀 있습니다. 글이 선택되었으니 Ctrl+C 로 복사해 주세요.', 'error'); }
  }

  // 모바일: md 파일로 공유 창(Claude 앱 선택) → 안 되면 내려받기 (오늘의 결론 입력과 같은 방식)
  async function shareFile() {
    if (!prompt || !prompt.count) { say('정리할 논문이 없습니다.', 'error'); return; }
    var name = 'DFind_논문정리요청_' + D.today() + '.md';
    var blob = new Blob([promptBox.value], { type: 'text/markdown' });
    var file = null;
    try { file = new File([blob], name, { type: 'text/markdown' }); } catch (e) { file = null; }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'D*Find 논문 정리 요청' });
        say('공유 창에서 Claude 를 골랐다면 md 파일이 첨부됩니다. 그대로 보내고, 받은 답(JSON)을 아래 ③에 붙여넣으세요.');
        return;
      } catch (e) { if (e && e.name === 'AbortError') { say('공유를 취소했습니다.'); return; } }
    }
    var url = URL.createObjectURL(blob);
    var a = h('a', { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    say('md 파일(' + name + ')을 내려받았습니다. Claude 앱에서 + → 파일로 첨부해 보내세요.');
  }

  function parse() {
    var t = answer.value.trim();
    if (!t) return null;
    var i = t.indexOf('{'), j = t.lastIndexOf('}');
    if (i < 0 || j < i) throw new Error('답에서 { … } 를 찾지 못했습니다');
    return JSON.parse(t.slice(i, j + 1));
  }
  async function drawPreview() {
    var a;
    try { a = parse(); } catch (e) { D.set(preview, h('p', { class: 'notice error', text: 'JSON 을 읽지 못했습니다: ' + e.message + ' (답이 중간에 잘렸다면 건수를 줄여 다시 하세요)' })); return; }
    if (!a) { D.set(preview, null); return; }
    try {
      var r = await D.rpc('admin_save_paper_ai', { p_answer: a, p_dry: true });
      D.set(preview,
        h('p', { class: 'note', text: '저장될 논문 ' + r.saved + '건' + (r.skipped ? ' · 빠지는 것 ' + r.skipped + '건 (id 가 없거나 번역 제목이 없음)' : '') }),
        h('ul', { class: 'paper-preview' }, r.items.map(function (x) {
          var m = x.meta || {};
          return h('li', null, D.gradeBadge(x.grade, x.design), ' ', h('b', { text: x.title_ko }),
            x.design ? h('span', { class: 'note', text: ' · ' + x.design }) : null,
            x.summary ? D.paperLine({ summary_line: x.summary, highlight: x.highlight }) : h('p', { class: 'note', text: '(한 줄 요약 없음 · 예전 양식이면 정리 대기로 남아요)' }),
            [m.n, m.period, m.country].filter(Boolean).length ? h('p', { class: 'paper-meta', text: [m.n, m.period, m.country].filter(Boolean).join(' · ') }) : null);
        })));
    } catch (e) { D.set(preview, h('p', { class: 'notice error', text: '미리 보기 실패: ' + ((e && e.message) || e) })); }
  }

  async function save() {
    var a;
    try { a = parse(); } catch (e) { say('JSON 을 읽지 못했습니다: ' + e.message, 'error'); return; }
    if (!a) { say('Claude 가 준 답을 붙여넣어 주세요.', 'error'); return; }
    try {
      var r = await D.rpc('admin_save_paper_ai', { p_answer: a, p_dry: false });
      say('논문 ' + r.saved + '건을 저장했습니다' + (r.skipped ? ' (' + r.skipped + '건은 빠짐)' : '') + '. 연구·과제 화면에 바로 보입니다. 남은 논문이 있으면 ① 글을 다시 복사해 이어서 하세요.');
      answer.value = ''; D.set(preview, null);
      load();
    } catch (e) { say('저장하지 못했습니다: ' + ((e && e.message) || e), 'error'); }
  }
  return root;
};
