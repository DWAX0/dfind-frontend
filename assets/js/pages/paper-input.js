/* 관리자 › 논문 정리 입력 (2026-12-17, API 비용 없이 Claude 앱으로)
   ① 아직 정리 안 된 학술 논문(최근 것부터)을 담은 글 복사 → ② Claude 앱에 붙여넣기 → ③ 받은 답(JSON)을 붙여넣고 저장
   저장하면 제목 번역 · 배경/방법/결과 한글 요약 · 핵심 키워드 · 핵심시장 관련도가 연구·과제 화면에 보임 (model = claude-app)
   글 만들기·저장은 DB 함수(admin_paper_prompt · admin_save_paper_ai)가 함 */
(async function () {
  'use strict';
  var main = await D.boot('paper-input', { admin: true });
  if (!main) return;
  var h = D.h;
  var prompt = null;  // { text, count, pending }

  var msg = h('p', { class: 'notice', role: 'status', hidden: true });
  var size = h('select', { class: 'input', id: 'pp-size', 'aria-label': '한 번에 넣을 논문 수' },
    [['10', '10건'], ['15', '15건 (보통)'], ['20', '20건'], ['30', '30건']].map(function (x) { return h('option', { value: x[0], text: x[1], selected: x[0] === '15' }); }));
  var promptBox = h('textarea', { class: 'input', id: 'prompt', rows: '10', readonly: true, 'aria-label': 'Claude 에 붙여넣을 글' });
  var answer = h('textarea', { class: 'input', id: 'answer', rows: '9', placeholder: '{ "papers": [ { "id": 123, "title_ko": "…", "keywords": [ … ], "summary": { … }, "relevance": { … } } ] }' });
  var preview = h('div');
  var countNote = h('span', { class: 'note' });
  function say(text, kind) { msg.hidden = false; msg.className = 'notice ' + (kind || 'info'); msg.textContent = text; }
  size.addEventListener('change', load);

  D.set(main,
    D.header('논문 정리 입력', 'API 비용 없이, 회사에서 쓰는 Claude 앱으로 학술 논문 제목 번역·배경/방법/결과 요약·핵심 키워드·관련도를 정리해 저장합니다', { admin: true }),
    msg,
    h('p', { class: 'note', text: '정리하기 전에도 연구·과제 화면에는 핵심 키워드와 관련도가 규칙(제목·초록 낱말)으로 바로 보입니다. 여기서 Claude 정리를 저장하면 그 논문은 Claude 결과로 바뀝니다.' }),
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
      h('label', { class: 'field', for: 'answer' }, 'Claude 가 준 답 (JSON 그대로, ```json 표시가 있어도 됨)', answer),
      preview,
      h('div', { class: 'chips' }, h('button', { type: 'button', class: 'btn primary', text: '저장하기', onclick: save }))));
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
  var REL = { high: '높음', mid: '중간', low: '낮음' };
  async function drawPreview() {
    var a;
    try { a = parse(); } catch (e) { D.set(preview, h('p', { class: 'notice error', text: 'JSON 을 읽지 못했습니다: ' + e.message + ' (답이 중간에 잘렸다면 건수를 줄여 다시 하세요)' })); return; }
    if (!a) { D.set(preview, null); return; }
    try {
      var r = await D.rpc('admin_save_paper_ai', { p_answer: a, p_dry: true });
      D.set(preview,
        h('p', { class: 'note', text: '저장될 논문 ' + r.saved + '건' + (r.skipped ? ' · 빠지는 것 ' + r.skipped + '건 (id 가 없거나 번역 제목이 없음)' : '') }),
        h('ul', { class: 'paper-preview' }, r.items.map(function (x) {
          return h('li', null, D.relBadge(x.relevance), ' ', h('b', { text: x.title_ko }),
            h('span', { class: 'note', text: ' · ' + [x.topic || '주제 없음'].concat(x.keywords || []).join(' · ') + ' (관련도 ' + REL[x.relevance] + ')' }));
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
})();
