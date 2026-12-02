/* 정보 한 건 자세히 (?key=emedi_post:12 …). 그리는 부분은 item-detail.js (목록 펼쳐 보기와 같이 씀) */
(async function () {
  'use strict';
  var main = await D.boot('item');
  if (!main) return;
  var h = D.h;
  var key = new URLSearchParams(location.search).get('key');
  function back() { return h('button', { type: 'button', class: 'btn small', onclick: function () { if (history.length > 1) history.back(); else location.href = 'index.html'; } }, D.svg('M15 5l-7 7 7 7', 20), '목록으로'); }
  if (!key) { D.set(main, back(), D.empty('보여줄 정보를 고르지 않았습니다.')); return; }
  D.set(main, D.loading());
  var it;
  try { it = await D.rpc('dash_item', { p_key: key }); } catch (e) { D.set(main, back(), D.fail(e)); return; }
  if (!it) { D.set(main, back(), D.empty('정보를 찾을 수 없습니다. (네이버 기사는 20일이 지나면 지워집니다)')); return; }
  // 허가 제품(대장 엑셀에서 뽑은 줄)은 따로 볼 페이지가 없어 그 기업의 '허가 제품' 탭으로 (메일 링크 등)
  if (D.isRegKey(key) && it.company && it.company.id) { location.replace(D.regHref(key, it.company.id)); return; }
  await D.needItemView();
  D.set(main, D.itemView(key, it, { back: back }));
  document.title = (D.clean(it.title) || '정보') + ' · D*Find';
})();
