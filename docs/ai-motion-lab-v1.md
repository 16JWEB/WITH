# WITH AI MOTION LAB V1 — CPU analysis and admin replay

Development branch: `admin/ai-motion-lab-v1`. Existing dance clips and production world remain untouched.

## Run on a controlled CPU environment

Python 3.11 and FFmpeg/ffprobe are required. Install the same dependencies as the CPU gate:

```sh
python -m pip install numpy==1.26.4 scipy==1.13.1 opencv-contrib-python==4.10.0.84 mediapipe==0.10.21
```

Use trusted MediaPipe Pose Landmarker Full float16/1 and Hand Landmarker float16/1 task files. The existing workflow downloads these public models. Obtain the SHA256 of your authorized video before processing. The CLI performs no uploads or model downloads.

```sh
python tools/ai_motion_lab/analyze.py \
  --source /private/reference.mp4 \
  --source-sha256 "$(sha256sum /private/reference.mp4 | cut -d' ' -f1)" \
  --pose-model /models/pose.task --hand-model /models/hand.task \
  --max-people 5 --output /private/motion-run
```

Use a new output directory every time. Optional `--overlay` generates a diagnostic video containing source pixels; keep this private. Optional repeated `--cut-frame` flags supply known cut boundaries. Only use `--floor-y` with a fixed camera and a manually verified image-floor reference; it does not calibrate a 3D ground plane. The workflow tests public fixtures only; never commit personal video, audio, or derived landmark files to the public repository. Private cloud CPU input requires an separately authorized secure runtime or transfer channel; it is not provided by this public CI workflow.

## Offline execution without personal PC

The dedicated public-dependency and public-source workflows (`ai-motion-lab-offline.yml`, `ai-motion-lab-source-bundle.yml`) produce downloadable artifacts. Only public runtime, wheels, model files and repository code are packaged. Never add user media or derived private analysis to those artifacts.

In an authorized Linux x86_64 working environment with the private source already mounted, download both artifact ZIPs, verify their SHA256SUMS, extract the CPython runtime and set `LD_LIBRARY_PATH` to its lib directory, `PYTHONHOME` to the extracted runtime root, `PYTHONNOUSERSITE=1` and `MPLBACKEND=Agg`. Install the pinned wheels with `python3.11 -m pip install --no-index --find-links /path/to/wheels numpy==1.26.4 scipy==1.13.1 opencv-contrib-python==4.10.0.84 mediapipe==0.10.21`. Run the verified bundled analyze.py using local paths only. The same procedure can run inside the ChatGPT work container; availability of mounted media and artifact handoff is session-specific. Keep reports, preview JSONL and overlays private. A completed analysis does not imply continuous identity or reliable hands.

The comparison UI lists shot-local tracks by usable torso frame count, and trims playback to each observed span while retaining internal gaps. The body-penetration diagnostic samples skinned distal vertices against a conservative inner envelope of the historical body profile; the 0.025 threshold is a scene-unit diagnostic, not a collision-free guarantee.

## Output and replay

- raw/frames.jsonl and raw/manifest.json: original observations, hashes, frame count and source timestamps.
- linked.jsonl: shot-local track IDs, provisional clothing links, hand ownership.
- refined.jsonl: multiscale hand ROI candidates and missing slots.
- motion.jsonl: original data plus bounded model-local correction candidates.
- preview.jsonl: compact candidate-only file for both replay engines.
- pipeline-report.json: coverage counts, track coverage, file hashes and preview compatibility flag. Completion means the pipeline ran, not that motion quality is proven.

In a separately deployed administrator test environment, open MASTER MOTION V2 → AI MOTION LAB · 인간형 / 우사기 비교 and choose preview.jsonl. This menu requires the existing parent administrator gate. The file is read in browser memory, not uploaded. In the optional source comparison section, select pipeline-report.json and the exact original video. SHA256 verification covers both preview.jsonl and the original video before creating a local blob URL. The video is frame-seeked against the source-relative timeline; this is diagnostic reference playback, not browser inference or guaranteed audio synchronization. Choose a shot-local member, seek or play, switch cameras and zoom to either hand. The preview accepts up to 12,000 frames and 80 MiB. The branch is not a deployed URL by itself.

## Validation and remaining boundaries

CPU inference and replay gates use image-derived controlled fixtures, not original choreography. The browser checks desktop and mobile emulation, not physical devices. The human preview uses the existing 67-bone rig; Usagi uses existing short-limb and rounded dynamic-hand meshes with an isolated historical body/face/ears/tail snapshot extracted from limb-preview-test.js. The shell is scaled to fit the short-limb comparison rig; it is not appearance parity or collision validation. The production Usagi appearance is constructed inline in world/index.html and coupled to world lighting, terrain, costume and player controls; it is not yet an independent factory. Extract and verify a shared full-body factory separately before claiming production appearance parity. Do not import the whole world page into the lab.

Neither replay estimates calibrated root translation, physical wrist axial twist, exact depth, real floor contact, nor verifies arbitrary pose collision. Missing data remains explicit; do not mark a dance approved on fixture success. Real source comparison and full-character collision, costume, device performance, and administrator deployment need independent gates.
