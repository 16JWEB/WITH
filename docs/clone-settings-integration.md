# 분신술 설정 안정화 — 통합 대기
이 브랜치는 기존 분신술 구현이 원격 main에 아직 없는 상태에서 작성한 독립 정책 모듈이다. world/index.html 또는 실제 소환 렌더러는 변경하지 않았다.
- 실제 폴리모프 권한: santaQuest.learned, reagentReady, reagentStates (learned만 허용).
- getLimit은 기존 분신술 습득 등급의 허용 분신 수(본체 제외), formations는 기존 대형 ID 목록을 연결한다. 기본 최대 4는 5인 대형을 가정하며 실제 구현에 맞춰 전달한다.
- ownsItem과 itemFits는 기존 인벤토리의 보유 및 체형 호환 정책을 연결한다. 레니/펠릭스 미지원 아이템은 기본 거부하며 호환 확정 아이템만 true를 반환한다. 슬롯/아이템 매핑 역시 기존 UI에서 검증한다.
- 저장 키는 관리자/정식 및 계정별 기존 저장 영역과 분리해 전달한다. 기존 대형별 저장 데이터는 실제 형식 확인 후 명시적으로 이전한다. 기존 코디를 임의 덮어쓰지 않는다.
- 대형/인원 변경은 설정만 변경하므로 실제 소환 중에는 렌더러가 새 plan을 적용하거나 실패 시 기존 상태를 유지하도록 트랜잭션을 연결해야 한다.
- beginSummon의 token을 모델 로더와 연결하고 모든 모델이 성공한 뒤 finishSummon(token,true), 하나라도 실패하면 생성된 모델을 정리하고 finishSummon(token,false). dismiss 및 stale 결과도 모델 정리 책임은 렌더러에 있다.
- 군무 시작 전에 setDancing(true) 성공 확인, 종료/중단 후 false. 등급/시약 변경 및 인벤토리 열기에서 refresh()를 호출한다.
- 테스트: node tools/test-clone-settings.mjs
- 아직 인게임 UI, 대형 좌표, 실제 소환/해제, 기존 데이터 마이그레이션, 브라우저 테스트 및 배포는 미완료.
