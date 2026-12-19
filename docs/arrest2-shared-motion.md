# 체포2 테스트 월드 검수

체포2는 관리자 모션 아카데미의 2,000 위드코인 상품이다. 기존 구매 내역과 별도 영수증을 사용한다. 공개 판매는 비활성이다. 인벤토리의 모션 → 춤에서 보유한 체포2를 실행하면 선택한 캐릭터에 맞는 경로를 사용한다. 원본 41.2초 음원을 기존 저장소의 같은 자산에서 재사용한다.

- 우사기는 짧은 팔·다리와 전용 손 모션 채널을 사용한다.
- 레니는 모델 복제 없이 원본 PMX에 모션 채널을 바인드한다.
- 다른 사람형 캐릭터는 공용 관절 데이터를 대상의 골격에 리타게팅한다. 일반 휴머노이드 이름과 PMX의 관례적인 본 이름을 사용할 수 있다. 별도 이름이면 모델의 `userData.motionBones`에 `pelvis`, `chest`, `upperArmL` 같은 공통 이름을 본 이름으로 매핑한다. 필수 몸통·팔다리 계층을 확인하고, 손가락 본을 찾을 수 있으면 함께 움직인다. 새 체형은 접지·관통 및 손목 방향을 개별 검수한다.

새 캐릭터를 상점에서 산 뒤 장착하는 기능은 캐릭터 등록 및 보유 서비스에서 처리한다. 춤 재생은 해당 서비스가 선택한 캐릭터 ID와 실제 골격을 사용해야 한다. 이 브랜치에서는 기존 관리자 캐릭터 선택기의 장착 상태를 사용한다. 캐릭터 상품, 가격, 보유 서비스는 별도로 연결해야 한다.

60 FPS 동작 데이터는 두 녹화본을 기존 편집 타임라인에 맞춰 만들었다. 영상에서 가려진 손모양이 있는 구간은 사용자가 준 참고 프레임을 기준으로 보정했다. 두 번째 녹화본이 끝난 마지막 10프레임은 이전 자세를 유지한다.

웹 테스트에서는 이 검수 브랜치를 테스트 빌드의 소스로 사용한다. 관리자 모션 아카데미에서 체포2를 구매한 뒤 인벤토리에서 실행하고 이동·점프·대시 중단 및 1초 후 반복을 확인한다. 공개 판매 정책을 변경하기 전에 관리자 테스트에서 다른 캐릭터와 이전 구매 내역도 확인한다.


## 원본 기반 횡전개

업로드된 안정화 `arrest2-source-motion.npz`의 좌표를 WDC2로 양자화한 Git blob SHA-1은 `91bcd216dd0d5a3177c22da8397f0ae23fdc6ade`이며 저장소 공용 모션과 일치한다. 60Hz 접지 및 수제 손동작 출처 구간은 `arrest2-source-metadata.mjs`에 보존한다. `pmx-arrest2-source.mjs`는 레니의 변환 모션이나 모델을 로드하지 않고 실제 대상 PMX 골격에서 직접 재생한다. 추가 수제 타이밍은 `arrest2-quick-fix.mjs`를 단일 원천으로 유지한다. 레니·우사기 검수된 기존 재생 경로는 이번 변경에서 유지한다. 새 PMX는 필수 뼈와 양손 매핑이 확인되어야 하며 별도 시각 검수 대상이다. 접지 및 깊이는 단안 추정이다.


## 공통 안무 시간 보정 v1
`arrest2-motion-polish.mjs` is the single timeline edit policy: final horizontal translation (39.25s onward), head (36.85s onward), wrist orientation (all frames). Centered smoothing and bidirectional angular limiting avoid playback lag and do not cross the source cut. Direct master positions rotate each complete hand rigidly, preserving joint distances; baked Leni and Usagi channels use the same policy on wrist rotations and existing root/head channels, not digit channels. The original binaries and taught cue timings remain unchanged. Live Usagi still intentionally has no horizontal root travel or separate preview neck channels; full raw rebaking is not performed. Actual visual fidelity and contact are separate checks.

## 공용 엔진 이전 이후

2026-12-19 공용 구조에서는 레니의 기존 전용 채널을 검증된 공용 WDC2에서 런타임으로 생성한다. 자세한 기준, 프로필 등록 및 회귀검사는 [공용 안무 엔진](common-dance-engine.md)을 참조한다. 위의 전용 재생 경로 설명은 이전 기준 버전의 기록이다.
