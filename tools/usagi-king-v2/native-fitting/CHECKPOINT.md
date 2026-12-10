# 임금님 V2 · 기존 우사기 피팅 체크포인트

## 완료

1. 기존 월드를 임시 루프백 검수 서버에서 실행하고 기본 외형 모드 9의 실제 메시와 골격을 내보냈다. 원본 캐릭터 파일은 native-usagi.glb, 단면과 장착 행렬은 native-usagi.json이다. 원래 기본 얼굴 재질과 스킨이 포함된다.
2. 익선관, 곤룡포, 옥대, 바지, 양쪽 소매·신발, 부채를 별도 노드로 제작했다. 금사 자수와 사군자는 1536×1536 컬러·높이·노멀을 만들어 사용했다.
3. RTX 4080 SUPER OptiX 초안에서 Blender glTF 표시 도형이 치마를 가리는 문제를 바로잡았다. 다음 반복에서 옥대 간격과 치마 자수 돌출, 여밈선을 교정했다. 최종 OptiX 대표·회전·상세 렌더 및 .blend가 저장됐다.
4. 왕복 이력: 초기 Blender V2는 d64e7e1 및 output/usagi-king-v2에 있다. V1 캡처도 같은 초기 폴더에 보존했다. 별도 패션 워크트리에서 신규 코드를 저장한다.

## 재개 지점

- Blender 렌더를 재생성하기 전에 hero.png, front.png, side.png, back.png, three-quarter.png, hat-detail.png, robe-detail.png, fan-detail.png와 final-fit-render.log를 확인한다. 로컬 과거 검수 기록의 GLB는 이전 시제품이다. 최종 배포용 자산은 브랜치의 world/king-v2-assets/outfit.glb이며 본체를 제외한 83 배치, 351,928 삼각형이다.
- 로컬 월드에서 9개 의상 노드 장착을 확인했다. game-checked.log에 정면·3/4와 펼침 100%, 타격 56%, 접힘 0%의 Royal 모션 샘플을 기록했다. native-fitting-comparison.png, native-fitting-turnaround.png, native-fitting-details.png, native-fitting-motion-check.png가 최종 비교판이다. 다음 피팅은 타격 중 팔·부채가 몸통 뒤로 가려지는 구간부터 점검한다.
- 실기기 성능, 전 프레임 충돌 검사와 전체 게임 장착은 별도 단계다. 서버·상품·보유 데이터 변경은 없다.

## 재현

1. Three.js r170의 three.module.js와 addons 하위 GLTFExporter, GLTFLoader, SkeletonUtils, BufferGeometryUtils를 출력 폴더 vendor에 배치한다. review-server.mjs는 루프백에서만 실행하며 입력 경로는 패션 워크트리와 출력 폴더다.
2. 개발용 Edge를 리모트 디버깅 포트 9231로 열고 capture-native.mjs에 출력 폴더를 전달한다. 이미 GLB + JSON이 있으면 기존 추출물을 재사용한다. 검수 캡처는 두 번째 인수 wear로 실행한다.
3. Pillow와 NumPy 환경에서 paint_embroidery.py에 출력 폴더를 넘긴다. Blender 4.5에서 build_native_fashion.py를 백그라운드로 실행하고 -- 구분자 뒤에 출력 폴더를 전달한다. --draft 옵션은 저해상도 판을 만든다.
4. compose_native_review.py에 신규 출력 폴더, 초기 V2 출력 폴더, 첨부 원본 이미지를 전달한다.

## 원본 형상 보존 인계

별도 full-fidelity 폴더에서 --export-only로 원본 형상을 다시 내보내고 verify_asset.py로 구조, 해상도, 부위별 장착 기준, 파일 용량과 SHA-256을 검증했다. 작업은 자산 및 연동 명세 인계에서 종료한다.
