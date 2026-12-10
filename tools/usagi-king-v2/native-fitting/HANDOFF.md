# 임금님 V2 웹 통합 인계

## 게임용 자산

- world/king-v2-assets/outfit.glb — 의상 전용 GLB 2.0. 본체는 기존 월드의 기본 우사기(appearanceMode 9)를 사용한다.
- world/king-v2-assets/native-bind.json — 기존 게임 골격에서 추출한 중립 자세의 4×4 열 우선 행렬. 좌표계는 Three.js의 +Y 위, +Z 정면.
- world/king-v2-assets/attachment-map.json — 부위별 원본 변환, 장착 대상, 손목 그립, 골격 행렬과 좌표계.
- world/king-v2-assets/textures/ — 오룡 및 사군자의 원본 1536×1536 컬러, 노멀, 하이트 PNG 6장. 컬러와 노멀은 GLB 안에도 있다.
- world/king-v2-assets/asset-verification.json — 최종 파일의 SHA-256, 빌드 및 구조 검사, 실측 용량.
- world/king-v2-wear-admin.mjs — 모델 로드, 소매 스키닝, 신발·바지·부채 장착, 기존 Royal 모션 재사용 및 해제를 담당한다.
- tools/usagi-king-v2/native-fitting/ — Blender 제작, 자수 텍스처 생성, 캡처 및 검수 재현 코드. CHECKPOINT.md에서 마지막 완료 단계와 후속 검수 지점을 확인할 수 있다.

## 연동 계약

관리자 권한과 기본 우사기 외형을 확인하는 함수를 canWear로 전달한다. 기존 royal 모듈에는 createRoyalItem, stepRoyalItem, resetRoyalShoulders가 필요하다. 기존 리그의 L/R arm, Shoulder, Elbow, Wrist, L/R leg, Ankle 이름을 사용한다.

```js
const { loadKingV2Wear } = await import('./king-v2-wear-admin.mjs');
const canWear = () => hasAdminAccess() && appearanceMode === 9;
const fitting = await loadKingV2Wear(THREE, rig, royalCostume, canWear);
// 평상시 골격 계산 뒤 기존 Royal idle의 eligible 판정과 같은 값 사용.
fitting?.tick(deltaSeconds, idleEligible);
// 시착 종료, 권한 취소 또는 외형 전환 시 기존 의상 가시성도 복구.
fitting?.detach();
```

시착 중 기존 착용 메시가 겹치지 않도록 가시성만 제어한다. 구매 상태나 인벤토리 기록은 수정하지 않는다. 기존 Royal 부채와 V2 부채 모션이 같은 프레임에서 동시에 골격을 쓰지 않도록 한다.

## 검수와 제한

- RTX 4080 SUPER OptiX로 주요 방향과 장식 확대 검수 완료.
- 이전 로컬 관리자 월드 검수에서 9개 장착 노드 및 펼침 100%, 타격 중 56%, 접힘 0% 포즈를 확인했다. 이번 고품질 GLB는 구조·좌표·텍스처 검증만 수행했다.
- 최종 자산은 8,866,144바이트, 83개 재질 배치와 351,928개 삼각형이다. Baked modifier 결과를 같은 장착 노드와 재질 단위로 묶고 본체·검수 카메라·조명을 제외했다. 디시메이션과 텍스처 리사이즈는 적용하지 않았다. 실기기 FPS와 전 구간 관통 검증은 남아 있다.
- 타격 포즈의 팔·부채 가림을 후속 피팅에서 확인한다.
- 이 브랜치는 자산·연동 인계용이다. 페이지, 상점, 가격 및 배포 작업은 별도 진행한다.

Blender 원본, 캐릭터 추출 원본, 렌더와 검수 이미지는 로컬 output/usagi-king-v2-native에 있다.
