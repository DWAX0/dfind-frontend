/* 06 연구·과제 (2026-12-14 다시 엶): 임상시험 승인(이머디) · 학술 논문(PubMed, 한국 소속 저자)
   R&D 과제(NTIS)는 인증키가 등록 IP 에서만 되어 보류 — 고정 IP 실행 환경이 생기면 같은 화면에 나옴
   [주차별 건수] [조회: 기간·검색어·종류] [종류별 칸] [목록] — 뉴스 속 연구 소식은 뉴스 화면에서 */
D.categoryPage({
  page: 'research', category: 'research', dot: 'research', title: '연구·과제', defaultPer: '30',
  news: 'exclude',
  extra: function () { return D.paperAiCard(); },  // 논문 정리 현황 · 관리자 [Claude 앱으로 정리하기]
  only: function (f) { return !/^news:/.test(f.item_key); },
  sub: '임상시험 승인과 학술 논문으로 기업의 기술 단계를 봅니다 (임상: 이머디 · 논문: PubMed)',
  kinds: ['임상시험 승인', '임상시험 승인 정보공개', '학술 논문', '국가R&D 과제'],
  kindNotes: { '임상시험 승인': '출처: 이머디 (식약처 임상시험 승인)', '임상시험 승인 정보공개': '출처: 이머디 (정보공개 목록)', '학술 논문': '출처: PubMed (한국 소속 저자)', '국가R&D 과제': '준비 중' },
  searchHint: '기업·제목·초록·저자 소속', emptyText: '이 기간에 임상시험 승인·학술 논문이 없습니다.'
});
