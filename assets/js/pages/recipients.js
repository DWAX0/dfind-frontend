/* 관리자 › 메일 수신자: 메일 상단 문구 · 받는 사람 추가(사용자 목록에서 선택)·수정·중지·삭제·순서 (mail_recipients, mail_settings, admin 만) */
(async function () {
  'use strict';
  var main = await D.boot('recipients', { admin: true });
  if (!main) return;
  var h = D.h;
  var rows = [];
  var users = [];
  var st = { edit: null, del: null, drag: null };
  var msg = h('p', { class: 'notice', role: 'status', hidden: true });
  var listBox = h('div');
  var DEFAULT_OPENING = '안녕하십니까 대표님,\n{날짜} 디지털 헬스케어 유망 기업 발굴과제 업데이트 결과 공유드립니다.';
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  function say(text, kind) { msg.hidden = false; msg.className = 'notice ' + (kind || 'info'); msg.textContent = text; }
  function input(id, type, ph) { return h('input', { class: 'input', id: id, type: type || 'text', placeholder: ph || '' }); }
  var fName = input('r-name', 'text', '홍길동'), fEmail = input('r-email', 'email', 'name@회사.com'), fDept = input('r-dept', 'text', '사업개발팀');
  var TYPE = { to: '받는 사람', cc: '참조' };
  function typeSelect(v, label) {
    return h('select', { class: 'input', 'aria-label': label || '구분' }, ['to', 'cc'].map(function (k) {
      return h('option', { value: k, selected: v === k, text: TYPE[k] + (k === 'to' ? ' (To)' : ' (Cc)') });
    }));
  }
  var fType = typeSelect('to'); fType.id = 'r-type';
  var fDaily = h('input', { type: 'checkbox', id: 'r-daily', checked: true }), fWeekly = h('input', { type: 'checkbox', id: 'r-weekly' });
  var fUser = h('select', { class: 'input', id: 'r-user', onchange: pickUser }, h('option', { value: '', text: '불러오는 중…' }));

  // ---- 메일 상단 문구 -------------------------------------------------------
  var opText = h('textarea', { class: 'input op-text', id: 'op-text', rows: 4, 'aria-describedby': 'op-help' });
  var opPrev = h('div', { class: 'op-prev', 'aria-live': 'polite' });
  var opMsg = h('span', { class: 'note', role: 'status' });
  function todayLabel() { var d = new Date(); return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WEEK[d.getDay()] + ')'; }
  function paintPreview() {
    var t = opText.value.split('{날짜}').join(todayLabel()).trim();
    D.set(opPrev, t ? [h('div', { class: 'op-hello', text: t }), h('hr', { class: 'op-line' }), h('div', { class: 'op-report', text: '▼ 리포트 (SUMMARY 화면 모양)' })]
      : h('div', { class: 'op-report', text: '인사 없이 리포트만 보냅니다' }));
  }
  opText.addEventListener('input', function () { opMsg.textContent = ''; paintPreview(); });
  async function loadOpening() {
    try {
      var r = await D.q(D.sb.from('mail_settings').select('setting_value').eq('setting_key', 'opening'));
      opText.value = r.length ? r[0].setting_value : DEFAULT_OPENING;
    } catch (e) { opText.value = DEFAULT_OPENING; opMsg.textContent = '문구를 불러오지 못했습니다: ' + ((e && e.message) || e); }
    paintPreview();
  }
  async function saveOpening() {
    try {
      var r = await D.q(D.sb.from('mail_settings').update({ setting_value: opText.value.replace(/\s+$/, '') }).eq('setting_key', 'opening').select('setting_key'));
      if (!r.length) throw new Error('저장할 설정이 없습니다 (SQL 파일을 먼저 실행해 주세요)');
      opMsg.textContent = '저장했습니다. 다음 메일부터 적용됩니다.';
    } catch (e) { opMsg.textContent = '저장하지 못했습니다: ' + ((e && e.message) || e); }
  }

  D.set(main,
    D.header('메일 수신자 관리', '요약 메일을 받을 사람과 메일 맨 위 인사 문구를 정합니다. 리포트는 한 통으로 가며 받는 사람(To)·참조(Cc)로 나뉩니다. 받는 사람 수 · 자동 발송 시각 · 마지막 발송은 메일 리포트 화면 위에서, 시험 발송은 위쪽 메일 아이콘에서', { admin: true }),
    msg,
    h('section', { class: 'card', 'aria-labelledby': 'op-h' }, h('h2', { id: 'op-h', text: '메일 상단 문구' }),
      h('div', { class: 'op-grid' },
        h('div', null,
          h('label', { class: 'field', for: 'op-text' }, '인사말', opText),
          h('p', { class: 'note', id: 'op-help', text: '{날짜} 는 보내는 날짜(예: ' + todayLabel() + ')로 바뀝니다. 비워 두면 인사 없이 리포트만 갑니다.' }),
          h('span', { class: 'chips' },
            h('button', { type: 'button', class: 'btn primary', text: '문구 저장', onclick: saveOpening }),
            h('button', { type: 'button', class: 'btn', text: '기본 문구로', onclick: function () { opText.value = DEFAULT_OPENING; paintPreview(); opMsg.textContent = '기본 문구를 넣었습니다. 저장을 눌러야 적용됩니다.'; } }),
            opMsg)),
        h('div', null, h('div', { class: 'field-label', text: '메일에서 보이는 모양' }), opPrev))),
    h('section', { class: 'card', 'aria-labelledby': 'add-h' }, h('h2', { id: 'add-h', text: '받는 사람 추가' }),
      h('label', { class: 'field', for: 'r-user' }, '사용자 목록에서 선택', fUser),
      h('div', { class: 'tiles' },
        h('label', { class: 'field', for: 'r-name' }, '이름', fName), h('label', { class: 'field', for: 'r-email' }, '이메일', fEmail),
        h('label', { class: 'field', for: 'r-dept' }, '부서', fDept),
        h('label', { class: 'field', for: 'r-type' }, '구분', fType),
        h('fieldset', { class: 'field' }, h('legend', { text: '받을 메일' }),
          h('label', { class: 'check', for: 'r-daily' }, fDaily, '매일 요약'), h('label', { class: 'check', for: 'r-weekly' }, fWeekly, '주간 요약'))),
      h('button', { type: 'button', class: 'btn primary', text: '추가', onclick: addOne })),
    h('section', { class: 'card', 'aria-labelledby': 'list-h' }, h('h2', { id: 'list-h', text: '받는 사람 목록' }),
      h('p', { class: 'note', text: '⠿ 를 끌어 놓거나 ↑ ↓ 버튼으로 순서를 바꿉니다. 메일의 받는 사람·참조 칸에 이 순서대로 적힙니다.' }),
      listBox,
      h('p', { class: 'note', text: '이메일 주소는 관리자에게만 보입니다. 추가·수정·중지·삭제·문구 변경은 로그 관리 › 변경 기록에 남습니다.' })));

  // ---- 사용자 목록에서 선택 ----------------------------------------------------
  function drawUsers() {
    var have = {};
    rows.forEach(function (r) { have[String(r.email).toLowerCase()] = true; });
    var opts = [h('option', { value: '', text: users.length ? '— 사용자를 고르면 이름·이메일이 채워집니다 (' + users.length + '명) —' : '— 등록된 사용자가 없습니다 —' })];
    users.forEach(function (u, i) {
      var on = have[String(u.email).toLowerCase()];
      opts.push(h('option', { value: String(i), disabled: on, text: (u.display_name || u.email.split('@')[0]) + ' · ' + u.email + (on ? ' (이미 등록됨)' : '') }));
    });
    D.set(fUser, opts);
  }
  function pickUser() {
    var u = users[Number(fUser.value)];
    if (!u || fUser.value === '') return;
    fName.value = u.display_name || u.email.split('@')[0];
    fEmail.value = u.email;
    fDept.focus();
  }

  // ---- 목록 ----------------------------------------------------------------
  function byOrder(a, b) {
    var x = a.sort_order == null ? 1e9 : a.sort_order, y = b.sort_order == null ? 1e9 : b.sort_order;
    return x - y || a.recipient_id - b.recipient_id;
  }
  async function load() {
    D.set(listBox, D.loading());
    var r = await Promise.all([
      D.q(D.sb.from('mail_recipients').select('*')).catch(function (e) { return e; }),
      D.rpc('admin_list_users').catch(function () { return []; })
    ]);
    if (!Array.isArray(r[0])) { D.set(listBox, D.fail(r[0])); return; }
    rows = r[0].sort(byOrder);
    users = (r[1] || []).filter(function (u) { return u.email; });
    drawUsers();
    draw();
  }

  function draw() {
    if (!rows.length) { D.set(listBox, D.empty('아직 받는 사람이 없습니다. 위에서 추가해 주세요.')); return; }
    var body = h('tbody', null, rows.map(function (r, i) { return st.edit === r.recipient_id ? editRow(r) : viewRow(r, i); }));
    D.set(listBox, h('div', { class: 'table-wrap' }, h('table', { class: 'grid rcpt-grid' },
      h('thead', null, h('tr', null, ['순서', '이름 · 부서', '이메일', '구분', '받을 메일', '받기', '관리'].map(function (t) { return h('th', { scope: 'col', text: t }); }))),
      body)));
  }
  function kinds(r) { return [r.receive_daily ? '매일' : null, r.receive_weekly ? '주간' : null].filter(Boolean).join(' · ') || '없음'; }
  function clearMarks() { listBox.querySelectorAll('.drop-before,.drop-after').forEach(function (x) { x.classList.remove('drop-before', 'drop-after'); }); }
  function viewRow(r, i) {
    var del = st.del === r.recipient_id;
    var tr = h('tr', { draggable: 'true', class: 'rcpt-row',
      ondragstart: function (e) { st.drag = i; tr.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); },
      ondragend: function () { tr.classList.remove('dragging'); clearMarks(); st.drag = null; },
      ondragover: function (e) {
        if (st.drag === null) return;
        e.preventDefault();
        var after = e.clientY > tr.getBoundingClientRect().top + tr.offsetHeight / 2;
        clearMarks(); tr.classList.add(after ? 'drop-after' : 'drop-before');
      },
      ondrop: function (e) {
        e.preventDefault();
        if (st.drag === null) return;
        var after = e.clientY > tr.getBoundingClientRect().top + tr.offsetHeight / 2;
        var to = i + (after ? 1 : 0);
        if (st.drag < to) to -= 1;
        move(st.drag, to);
      } },
      h('td', { class: 'rcpt-ord' },
        h('span', { class: 'drag-handle', title: '끌어서 순서 바꾸기', 'aria-hidden': 'true', text: '⠿' }),
        h('b', { class: 'rcpt-n', text: String(i + 1) }),
        h('button', { type: 'button', class: 'btn tiny', text: '↑', 'aria-label': r.name + ' 위로', disabled: i === 0, onclick: function () { move(i, i - 1); } }),
        h('button', { type: 'button', class: 'btn tiny', text: '↓', 'aria-label': r.name + ' 아래로', disabled: i === rows.length - 1, onclick: function () { move(i, i + 1); } })),
      h('td', null, h('b', { text: r.name }), r.department ? h('span', { class: 'list-meta', text: r.department }) : null),
      h('td', { text: r.email }),
      h('td', null, h('span', { class: 'badge ' + (r.recipient_type === 'cc' ? 'cat-disclosure' : 'cat-permit'), text: TYPE[r.recipient_type] || TYPE.to })),
      h('td', { text: kinds(r) }),
      h('td', null, h('button', { type: 'button', class: 'btn small' + (r.is_active ? ' on' : ''), 'aria-pressed': r.is_active ? 'true' : 'false',
        text: r.is_active ? '받는 중' : '중지됨', onclick: function () { save(r.recipient_id, { is_active: !r.is_active }, r.is_active ? '중지했습니다' : '다시 받도록 했습니다'); } })),
      h('td', null, h('span', { class: 'chips' },
        h('button', { type: 'button', class: 'btn small', text: '수정', onclick: function () { st.edit = r.recipient_id; st.del = null; draw(); } }),
        del ? h('button', { type: 'button', class: 'btn small danger', text: '정말 삭제', onclick: function () { remove(r); } })
          : h('button', { type: 'button', class: 'btn small danger', text: '삭제', onclick: function () { st.del = r.recipient_id; draw(); } }),
        del ? h('button', { type: 'button', class: 'btn small', text: '취소', onclick: function () { st.del = null; draw(); } }) : null)));
    return tr;
  }
  async function move(from, to) {
    if (to < 0 || to >= rows.length || from === to) return;
    var r = rows.splice(from, 1)[0];
    rows.splice(to, 0, r);
    rows.forEach(function (x, k) { x.sort_order = k + 1; });
    draw();
    try {
      await D.rpc('admin_reorder_recipients', { p_ids: rows.map(function (x) { return x.recipient_id; }) });
      say(r.name + ' 님을 ' + (to + 1) + '번째로 옮겼습니다');
    } catch (e) { say('순서를 저장하지 못했습니다: ' + ((e && e.message) || e), 'error'); await load(); }
  }
  function editRow(r) {
    var n = h('input', { class: 'input', value: r.name, 'aria-label': '이름' }), d = h('input', { class: 'input', value: r.department || '', 'aria-label': '부서' });
    var e = h('input', { class: 'input', type: 'email', value: r.email, 'aria-label': '이메일' });
    var ty = typeSelect(r.recipient_type || 'to');
    var cd = h('input', { type: 'checkbox', checked: r.receive_daily }), cw = h('input', { type: 'checkbox', checked: r.receive_weekly });
    return h('tr', null, h('td'), h('td', null, n, d), h('td', null, e), h('td', null, ty),
      h('td', null, h('label', { class: 'check' }, cd, '매일'), h('label', { class: 'check' }, cw, '주간')), h('td'),
      h('td', null, h('span', { class: 'chips' },
        h('button', { type: 'button', class: 'btn small primary', text: '저장', onclick: function () {
          save(r.recipient_id, { name: n.value.trim(), department: d.value.trim() || null, email: e.value.trim(), recipient_type: ty.value, receive_daily: cd.checked, receive_weekly: cw.checked }, '저장했습니다');
        } }),
        h('button', { type: 'button', class: 'btn small', text: '취소', onclick: function () { st.edit = null; draw(); } }))));
  }
  function errText(e) {
    var m = (e && e.message) || String(e);
    if (/mail_recipients_email_uk|duplicate/.test(m)) return '이미 등록된 이메일입니다.';
    if (/mail_recipients_email_chk/.test(m)) return '이메일 주소 형식이 맞지 않습니다.';
    return m;
  }
  async function save(id, patch, done) {
    try { await D.q(D.sb.from('mail_recipients').update(patch).eq('recipient_id', id)); st.edit = null; say(done); await load(); }
    catch (e) { say('저장하지 못했습니다: ' + errText(e), 'error'); }
  }
  async function remove(r) {
    try { await D.q(D.sb.from('mail_recipients').delete().eq('recipient_id', r.recipient_id)); st.del = null; say(r.name + ' 님을 삭제했습니다'); await load(); }
    catch (e) { say('삭제하지 못했습니다: ' + errText(e), 'error'); }
  }
  async function addOne() {
    var last = rows.reduce(function (m, x) { return Math.max(m, x.sort_order || 0); }, 0);
    var row = { name: fName.value.trim(), email: fEmail.value.trim(), department: fDept.value.trim() || null, recipient_type: fType.value,
      receive_daily: fDaily.checked, receive_weekly: fWeekly.checked, sort_order: last + 1 };
    if (!row.name || !row.email) { say('이름과 이메일을 입력해 주세요.', 'error'); return; }
    try {
      await D.q(D.sb.from('mail_recipients').insert(row));
      fName.value = ''; fEmail.value = ''; fDept.value = ''; fType.value = 'to'; fUser.value = '';
      say(row.name + ' 님을 추가했습니다 (목록 맨 아래)'); await load();
    } catch (e) { say('추가하지 못했습니다: ' + errText(e), 'error'); }
  }
  loadOpening();
  load();
})();
