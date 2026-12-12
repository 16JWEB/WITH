# WITH-Local-Studio 공통 개발 지식

로컬 도구나 패키지를 설치하기 전에 기술 목록에서 같은 목적의 실행기와 검증 범위를 찾아 재사용한다. 모션 관측의 재사용 여부는 프로젝트의 원본·모델·설정 해시와 재개 조건으로 판단한다.

```powershell
python -B -X utf8 tools/local-studio-knowledge/knowledge.py --workspace . start --module mocap
python -B -X utf8 tools/local-studio-knowledge/knowledge.py --workspace . check
```

기술을 실제 검증한 뒤 작업 ID, 모듈, 결과, 작업 루트 내 근거 파일과 다음 상태를 `complete`에 전달한다. 새로 등록할 기술에는 `--tech-id`, `--tech-name`, `--entrypoint`, `--scope`도 함께 전달한다. 같은 기술은 기존 ID를 다시 사용한다. 실행 계획이나 차단 상태는 `partial` 또는 `blocked`로 기록한다. 전체 옵션은 `complete --help`에서 확인한다.

모델·원본·개인정보·인증 정보·로그·장비 실사·사내 피드백은 로컬에 보관한다. 로컬 체크포인트와 기술표를 공개할 때는 필요한 공개용 요약만 새로 검토한다. 모션 제작과 실제 게임 배포는 프로젝트의 승인 범위를 따른다. [WITH 게임 개발 규칙](../../../GAME_DEVELOPMENT.md)
