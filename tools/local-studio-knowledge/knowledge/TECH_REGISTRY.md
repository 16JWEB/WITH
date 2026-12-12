# WITH-Local-Studio 재사용 기술 요약

기술별 로컬 진입점과 검증 범위를 복구할 때 사용한다. 새로운 설치나 릴리스는 실제 작업 환경과 프로젝트 지침에 따라 확인한다. 사용법은 [공통 개발 지식](WORKFLOW.md)에 있다.

## 등록 기술

<!-- knowledge:technologies -->
| 기술 ID | 모듈 | 기술 | 재사용 진입점 | 검증 범위 | 근거 |
| --- | --- | --- | --- | --- | --- |
| lab-cpu-landmarks | mocap | MediaPipe 전신·손 관측 | tools/ai_motion_lab/analyze.py | 공개 소규모 입력에서 관측과 검수 후보 추출 확인 | 프로젝트 CPU 분석 테스트 |
| gpu-reconstruction-resume | mocap | RTMW·RTMW3D 단계 재개 | 로컬 WITH GPU 복원 실행기 | 소스·모델·설정 일치 시 완료 단계 재사용 검증 | 로컬 단계 재개 검증 기록 |
| flowhmr-capture-plan | mocap | FlowHMR 추출 계획 | 로컬 FlowHMR PowerShell 및 공식 RGB MoCap CLI | 고정 카메라 계획과 이동 카메라 의존성 사전 검사 | 로컬 CLI 실행 계획 |
| pose-recovery-ik | joint-correction | 관측과 보정 후보 및 IK | 로컬 GPU 보정 실행기 | 합성 오류와 관측 누락 사례에서 복원 및 도달 오차 비교 | 로컬 관절 보정 회귀 |
| phase-a-shared-motion | retargeting | 공통 모션 포맷과 캐릭터 어댑터 | tools/character-engine-phase-a | 모션 변환과 기존 접지·스킨 회귀 | Phase A 로컬 테스트 |
| character-mesh-preview | character | 기존 리그와 메시 프리뷰 | 로컬 Blender 검수 러너 | 다각도 렌더와 기존 리그 메시 검수 | 로컬 렌더 검수 |
| comfy-krea-image | comfyui | ComfyUI 이미지 생성 및 수정 | 로컬 Studio의 image 명령 | 소규모 생성·수정 이미지 시각 검수 | 로컬 이미지 검수 |
| video-optix-nvenc | video | GPU 렌더와 NVENC 인코딩 | 로컬 FFmpeg 및 Blender | 지원 코덱 출력과 영상 시간축 점검 | 로컬 인코딩 스모크 |
| blender-optix-four-views | blender | Blender OptiX 다각도 렌더 | 로컬 Studio의 render 명령 | 정면·측면·후면·45도 렌더 생성 검증 | 로컬 렌더 검수 |
| with-game-release | deployment | WITH 테스트·정식 분리 | GAME_DEVELOPMENT.md | 테스트 진입 경로와 승인 범위를 프로젝트에서 관리 | 프로젝트 게임 개발 규칙 |
| studio-knowledge-workflow | knowledge | 검증된 지식 등록과 체크포인트 | tools/local-studio-knowledge/knowledge.py | 재시도 중복 방지와 동시 기록 일관성 검증 | 로컬 명령 통합 검증 |
<!-- /knowledge:technologies -->

## 모듈별 최근 체크포인트

<!-- knowledge:checkpoints -->
| 모듈 | 작업 ID | 시각 (KST) | 상태 | 결과 | 근거 | 이어갈 지점 |
| --- | --- | --- | --- | --- | --- | --- |
<!-- /knowledge:checkpoints -->

## 개발 기록

<!-- knowledge:history -->
| 작업 ID | 모듈 | 시각 (KST) | 상태 | 결과 | 근거 | 이어갈 지점 |
| --- | --- | --- | --- | --- | --- | --- |
<!-- /knowledge:history -->
