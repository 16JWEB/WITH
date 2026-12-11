# 분신술 소환 런타임 — 인게임 연결 대기
- 설정 정책과 맵 이동 브랜치의 배치/충돌 모듈을 한 브랜치에 보존했다. 원본 feature/clone-world-continuity 브랜치는 수정하지 않았다.
- createCloneRuntime에 settings, placement(plan), loadModel(slot), replaceModels(next,previous), disposeModel을 주입한다. placement는 clone-world-continuity의 planClonePlacement 및 clone-world-adapter의 createWorldPlacementInputs를 사용하며 슬롯 id는 분신 번호이다.
- loadModel은 장면에 등록하지 않은 모델을 반환한다. replaceModels는 동기적이고 원자적이어야 하며 성공 시 true, 실패 시 기존 장면을 그대로 보존해야 한다. 재배치에서는 동일 모델을 제거/폐기하지 않는다.
- 모델 실패, 취소된 토큰, 소환 중 권한 변경, 소환 중 지형 변경을 방어한다. 소환 중 해제를 허용하되 군무 중 해제/재배치는 거부한다.
- reposition은 대형과 좌표를 다시 계산하면서 기존 모델 객체를 재사용한다. 현재 분신 수/캐릭터/코디가 바뀌면 재배치를 거부한다. 라이브 인원 및 코디 변경의 원자적 트랜잭션과 기존 저장 데이터 이전은 후속 단계이다.
- 실제 대형 ID 및 좌표, 월드 이동 handoff, Three.js 모델 생성/폐기, 인벤토리 UI, 스킬 UI, 브라우저 테스트는 아직 연결하지 않았다.
- 테스트 명령: node tools/test-clone-runtime.mjs (가짜 렌더러 기반).
