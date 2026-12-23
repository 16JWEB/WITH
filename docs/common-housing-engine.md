# WITH 공용 하우징: 운하 집 1차
- 테섭/정식의 별빛운하 주택(겨울 east-south)은 동일한 빈집과 관리봇을 연다. 모션 아카데미는 독립 출입구를 유지한다.
- '집안 관리 → 확장'은 150% 1,000코인 / 200% 2,000코인 / 300% 3,000코인으로 순서대로 구입한다. 구매 완료 행과 기존 가격은 그대로 유지한다. 방을 다시 열 때 구매 영수증에서 면적을 복원한다.
- 운하 주택의 기본 벽에는 장식 창문이 없다. '하우징 상점'에서 전망 유리창을 500 위드코인에 한 번만 살 수 있다. 실제 배치/전망 모듈은 별개다.
- 확장과 창문은 기존 지갑의 잔액 차감과 불변 소유 영수증을 동일 IndexedDB 트랜잭션으로 저장한다. 정식과 테스트 지갑은 분리한다.
- 다음 단계: '집안 관리 → 배치 편집'에서 관리봇을 선택해 바닥에서 움직이고, 실내 출입문은 우선 기존 벽 위에서 좌우로 옮긴다. 실외 문과 외부 귀환 위치는 그대로 둔다.
- 배치값은 집 로컬 좌표로 관리한다. 봇과 가구는 바닥 좌표/회전, 문은 벽 ID/벽 기준 오프셋이다. 변경안은 미리보기 후 적용하고 취소 시 이전 상태로 복귀한다.
- 적용 전 벽·가구 겹침, 입구/출구 앞 통행 폭, 방 안에서 출구에 도달 가능한지 확인한다. 문 시각 요소·클릭 영역·상호작용 지점·실내 입장 위치를 한 데이터로 동시에 갱신한다.
- 향후 계정/집 단위 서버 저장에는 schemaVersion, 권한, revision을 둔다. 정식/테섭 저장을 분리하고, 확장 후에도 기존 좌표를 유지한다. PC/모바일은 조작만 다르게 한다.

## Shared UI selection and preview checks
- Use semantic aria-selected tabs and aria-pressed options with the common high-contrast selection theme. Verify the selected state against inactive neighbors at desktop and mobile sizes.
- A preview is an exclusive toggle: the same button stops it, selecting another clears the first, and leaving the category or closing the panel clears it. Buy, sell, save, close and momentary action buttons are not selection toggles.

## Full exterior glass wall
- Separate 5,000-coin glass-wall SKU, one owned unit per existing SKU lifecycle; reclaim before resale or moving floors.
- Placement stores only the wall, offset zero and floor. Mesh spans current shell width and height; hide/restore only the selected wall surfaces and beams, retaining door interaction, other walls, floor and ceiling. Reject overlap with any other window on that same wall. Preview and installed mesh share the builder, without a centre mullion.
