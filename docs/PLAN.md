# Keytune — Prototype "Nhạc từ bàn phím"

## Context
Thư mục `d:\MyProject\Keytune` đang trống. Mục tiêu: một prototype chạy trong trình duyệt, gõ phím trong trang thì ra nhạc nền làm việc dễ nghe (pentatonic, vòng hợp âm, giai điệu có luật), không chỏi/không chói kể cả gõ bừa, nghe 30 phút không mệt tai. Engine phải tách module rõ để sau này đưa sang app desktop (Wails) bắt phím toàn hệ thống.

## Quyết định kỹ thuật
- **Web Audio API thuần, không dùng Tone.js.** Lý do: Tone.js mặc định có `lookAhead` ~100ms (phải tắt), thêm phụ thuộc CDN; Web Audio thuần cho kiểm soát trực tiếp độ trễ, voice stealing, envelope. `new AudioContext({ latencyHint: 'interactive' })`, tạo/resume ở lần tương tác đầu tiên.
- **Tất cả âm thanh tự tổng hợp** (oscillator, PeriodicWave, FM, Karplus-Strong dựng sẵn vào buffer, noise lọc). Không dùng sample → không lo bản quyền, file tự chứa.
- **Desktop sau này: Wails v2** (Go + WebView2) — engine Web Audio chạy nguyên trong webview, Go lo hook phím toàn hệ thống.
- **Một file `frontend/index.html`** mở trực tiếp (double-click), không cần server/build. Bên trong chia thành các module dạng factory function, chỉ `Input` và `UI` đụng tới DOM → sau này cắt ra `src/engine/*.js` nguyên vẹn.

## Cấu trúc thư mục giai đoạn 1
```
Keytune/
├─ frontend/
│  └─ index.html     # prototype: HTML + CSS + JS, mở trực tiếp được (nay là prototype/index.html)
├─ README.md         # cách chạy, phím tắt, bảng tham số CONFIG
└─ docs/
   └─ PLAN.md        # bản plan này (kiến trúc + lộ trình desktop Wails)
```

### Giai đoạn 2: desktop bằng Wails v2 (đã làm)
Cấu trúc thực tế xem README. Khác với dự kiến ban đầu:
- Bản một file chuyển sang `prototype/index.html` để đối chiếu; `frontend/` tách thành ES modules thuần (không bundler, không npm), Wails nhúng thẳng thư mục này.
- Go phát `EventsEmit("key", {key, code, up, t})` (dạng `KeyboardEvent`) thay vì `{type, char, zone}`: việc phân loại phím chỉ nằm ở một chỗ (`input/normalize.js`), dùng chung cho trình duyệt và desktop. Go chỉ đổi mã phím ảo → `key/code` theo bố cục US, bỏ phím tự lặp và phím tắt Ctrl/Alt/Win.
- Không bỏ phím do bộ gõ tiếng Việt gửi giả (`LLKHF_INJECTED`): nếu bộ gõ nuốt phím thật rồi gửi phím giả thì bỏ đi sẽ mất tiếng. Thay vào đó dùng cùng cơ chế gộp phím echo như bản web, thời gian lấy từ đồng hồ độ phân giải cao của Go.
- Mỗi loại âm thanh là một mode có cùng giao diện (`modes/index.js`); engine chỉ giữ phần chung.
- Wails v2 không cho truyền tham số Chromium (`--autoplay-policy`, tắt throttling). Đồng hồ tick chạy trong Web Worker để không bị bóp khi cửa sổ thu nhỏ; WebView2 thực tế không chặn AudioContext, nhưng nếu bị chặn thì giao diện nhắc bấm vào cửa sổ một lần.
- Nút bật/tắt: tắt thì gỡ hẳn hook (Go `App.SetListening`), không chỉ tắt tiếng. Frontend giữ trạng thái và lưu lại; hook không tự chạy khi mở app.
- Khay hệ thống (`tray.go`, thư viện `fyne.io/systray` chạy trên luồng riêng vì Wails v2 không có khay): bấm X chỉ ẩn cửa sổ; menu khay có Open Keytune / Turn off–Turn on / Quit; icon khay xám khi tắt. "Turn off" ở khay đi qua frontend nên nút trên cửa sổ và khay luôn khớp.
- Icon: một file gốc `frontend/icon.svg`, `tools/icon/make_icons.py` xuất ra icon exe, cửa sổ, khay (thay logo mặc định của Wails).
- Chưa làm: hook và khay cho macOS (CGEventTap; khay trên macOS phải chạy ở luồng chính), ký số file cài (phần mềm diệt virus có thể cảnh báo hook bàn phím), tự chạy khi khởi động Windows.

## Kiến trúc trong `index.html` (theo luồng dữ liệu)
```
Input → HarmonyEngine + MelodyEngine → Conductor (mật độ/quantize/rate-limit) → Instruments (voice pool) → FX chain → Output
                     ↑ LayerController (mật độ gõ → số lớp) điều phối
```

1. **`CONFIG`** — object duy nhất: `rootMidi` (C), `scale` = pentatonic trưởng `[0,2,4,7,9]`, `progression` = `['I','V','vi','IV']`, `bpm` 76, `barsPerChord` 2, `maxNotesPerSec` 7, `maxVoices` 8, `range` {melody: C4–C6, bass: C3–B3, tổng C3–C6}, `filter` {maxCutoff 5500, minCutoff 2200}, `velocityJitter` 0.15, `attackMs` 6, reverb/delay mix, `layers` {ngưỡng bật/tắt từng lớp, thời gian ramp, idle 8s/30s}.
2. **`Input`** — `keydown` trên textarea (bỏ `repeat`, Ctrl/Alt/Meta). Phân loại sự kiện: `letter | space | punct(.,!?;:) | enter | digit | backspace`, kèm `zone` (trái/phải theo hàng QWERTY), `t`. Phát ra event chuẩn hoá `{type, char, zone, t}` — đây là interface sau này hook Go (Wails) cũng phát ra. Input là "nguồn phím" có thể thay: `WebKeySource` (giai đoạn này) / `WailsKeySource` (sau).
   - Đồng hồ phách của Conductor viết sao cho dễ chuyển vào AudioWorklet (logic tính phách tách khỏi `setInterval`).
3. **`Theory`** — midi↔freq, dựng tập nốt pentatonic trong quãng, hợp âm theo bậc; `chordScaleTones(chord)` = giao nốt hợp âm với pentatonic (vd V = G,D; IV = A,C) — melody chỉ lấy từ tập này (phách mạnh) hoặc pentatonic (phách yếu, trọng số thấp).
4. **`HarmonyEngine`** — giữ hợp âm hiện tại, đổi theo đồng hồ phách (mỗi `barsPerChord` ô nhịp) hoặc khi `Enter`; báo cho Pad crossfade.
5. **`MelodyEngine`** — "ngẫu nhiên có luật":
   - Bước: ±1 bậc (55%), ±2 bậc (30%), nhảy 3–4 bậc (15%); cấm lặp cùng nốt liên tiếp; bật lại khi chạm biên quãng.
   - Hướng câu: trọng số đi lên tăng dần theo số nốt từ đầu câu; gặp `. ! ?` → cadence: đi bậc về nốt chủ (2–3 nốt, nốt cuối dài, nhẹ), reset câu. `, ;` → nửa kết (về bậc 5).
   - Motif: hash FNV-1a của từ → PRNG seed (mulberry32) → contour 3–6 bậc + nhịp; lưu `Map<word, motif>`; gõ lại → phát lại, biến tấu nhẹ (đổi 1 nốt ±1 bậc, velocity/timing jitter), và "dịch" cho khớp hợp âm hiện tại (snap về chord tone gần nhất ở phách mạnh).
6. **`Conductor`** (bộ điều phối mật độ) — đồng hồ phách nhìn trước (setInterval 25ms + lịch AudioContext):
   - Đo tốc độ gõ (EMA khoảng cách phím) → `intensity` 0..1.
   - **Phát ngay** nếu slot hiện tại trống (độ trễ ≈ baseLatency, mục tiêu <20ms); nếu nhiều phím trong cùng phách → đẩy vào hàng đợi, xếp đều theo 16th thành arpeggio.
   - Token bucket giới hạn `maxNotesPerSec`; vượt thì gộp/bỏ nốt (không dồn trễ).
   - Gõ nhanh → velocity giảm, decay ngắn hơn; jitter velocity ±15%.
   - Đẩy `intensity` sang FX: cutoff master đóng dần từ 5.5k → 2.2k khi dày.
7. **`LayerController`** — **chỉ một chế độ: mật độ gõ = số lớp nhạc** (không có nút chuyển chế độ):
   - Máy tự chơi các lớp theo đồng hồ phách; `intensity` (0..1, EMA tốc độ gõ) mở dần từng lớp: **pad** (≥0.05) → **bass** (≥0.25) → **percussion** (≥0.45) → **melody/arpeggio tự động** (≥0.65). Có hysteresis (ngưỡng tắt thấp hơn ngưỡng bật ~0.08) để lớp không bật/tắt chập chờn; gain ramp 2–4s.
   - Ngừng gõ: `intensity` giảm dần → bớt lớp từ trên xuống; ~8s không gõ thì lắng về pad (nếu pad nền đang bật), ~30s thì im hẳn.
   - Mỗi phím vẫn có phản hồi tức thì (độ trễ <20ms): một nốt "key voice" nhẹ theo MelodyEngine (đi bậc, không lặp nốt), qua Conductor (gom phách, rate limit). Khi lớp melody tự động đã bật, key voice nhỏ lại để không dày.
   - Phím đặc biệt vẫn giữ ý nghĩa: Space → phát motif của từ vừa gõ (nếu đang ở mức có melody thì thay một ô nhịp của lớp melody bằng motif); `. ! ?` → cadence về nốt chủ; `, ;` → nửa kết; Enter → chuyển hợp âm/chuyển đoạn.
   - Từng lớp sinh pattern: bass = root/5th theo phách 1 và 3; percussion = kick mềm phách 1, shaker 8th rất nhỏ, gỗ ngẫu nhiên có luật; melody tự động = MelodyEngine sinh 8th/16th, mật độ tăng theo `intensity`.
8. **`Instruments`** — voice pool chung `maxVoices`=8, vượt thì nốt cũ nhất fade 30ms; mọi envelope attack ≥5ms + release; mỗi vai một bus và dải tần:
   - Melody (C4–C6): **kalimba** (sine + partial FM nhẹ, decay ngắn), **marimba** (sine + partial ×4 tắt nhanh), **vibraphone** (sine + tremolo), **felt piano** (PeriodicWave ít hài + lowpass ~1.8k + tiếng búa noise rất nhỏ), **handpan** (sine + octave + fifth, decay dài), **Rhodes** (FM 1:1 chỉ số giảm dần + tremolo), **harp pluck** (Karplus-Strong render sẵn vào AudioBuffer, cache theo pitch).
   - Bass (C3–B3): sine + triangle lọc thấp, attack mềm.
   - Percussion: kick sine sweep, shaker noise bandpass ~2.5k rất nhỏ, wood noise ngắn — không cao độ.
   - **Pad nền** (nút bật/tắt độc lập): 2–3 osc detune/nốt hợp âm, lowpass ~900Hz, attack 2s, crossfade khi đổi hợp âm.
   - Cấm: square/saw thô, chuông cao, brass, beep/click.
9. **`FX` / Output** — các bus → master lowpass động (≤5.5k) → send delay (dotted-8th, feedback 0.25, lowpass trong vòng lặp) + send reverb (Convolver với IR noise suy giảm ~2.5s tự sinh) → DynamicsCompressor (threshold −18, ratio 3) → limiter (WaveShaper soft clip, trần ≈ −1.4 dBFS; không dùng DynamicsCompressor thứ hai vì mỗi cái thêm ~6ms trễ) → master gain (thanh âm lượng) → destination.
10. **`UI`** — tối giản, tông tối dịu: textarea lớn; nút chuyển âm sắc (cho melody/key voice); thanh âm lượng; nút pad nền; thanh `intensity` + 4 chấm báo lớp đang bật; dòng trạng thái nhỏ: hợp âm hiện tại, voices đang kêu, nốt/giây, cutoff, latency đo được. Overlay "Nhấn/gõ để bắt đầu" để khởi tạo AudioContext.

## Các bước thực hiện
1. Tạo `index.html` khung: CONFIG, UI, khởi tạo audio sau tương tác.
2. FX chain + output + voice pool + 1 timbre (kalimba) + Pad → key voice nghe thử.
3. Theory/Harmony/Melody engine (bước, hướng câu, cadence, motif).
4. Conductor: đồng hồ phách, quantize, rate limit, intensity → velocity/cutoff.
5. LayerController (4 lớp, hysteresis, lắng khi ngừng gõ) + bass/percussion + đủ 7 âm sắc.
6. Trạng thái debug + `README.md` + `docs/PLAN.md`.

## Kiểm thử
- Mở `index.html` bằng Playwright (Chrome): kiểm tra console không lỗi; dùng `browser_run_code` giả lập 3 kịch bản (kiểm tra lớp bật/tắt đúng thứ tự và lắng xuống khi ngừng): gõ bừa 30 phím/giây trong 15s, gõ bình thường một đoạn văn có dấu câu, gõ thưa 1 phím/3s.
- Expose `window.keytune.stats` để đọc: số voice đồng thời luôn ≤ 8, nốt/giây ≤ 8, không có nốt ngoài pentatonic hay ngoài C3–C6, không lặp nốt liên tiếp, peak đầu ra (AnalyserNode) < −1 dBFS, cutoff giảm khi gõ dày.
- Kiểm tra motif: gõ cùng một từ 2 lần → chuỗi nốt giống nhau (trừ biến tấu nhẹ).
- Phần chủ quan (bạn tự nghe): gõ bừa/nhanh/ít không chỏi, nghe liền 30 phút không mệt tai — mình sẽ tinh chỉnh CONFIG theo phản hồi.

## Ghi chú khi triển khai (khác với plan ban đầu)
- **Limiter** dùng WaveShaper soft clip thay cho DynamicsCompressor thứ hai: DynamicsCompressor của Chrome có lookahead cố định ~6 ms, hai cái nối tiếp sẽ ăn mất ngân sách độ trễ 20 ms.
- **Hợp âm chỉ dùng nốt pentatonic ở phần trên**: V = Gsus2 (G D A, bỏ B để không nửa cung với C), IV = Fmaj7 (bass F + A C E). Nốt F chỉ xuất hiện ở bass/pad gốc, quãng trầm.
- **Bass** dùng dải C3–B3 (để A và F có gốc trong quãng C3–C6).
- **Motif/cadence không chồng nhau**: đang phát thì motif mới bị bỏ qua, mỗi nốt phải qua bộ giới hạn mật độ.
- **Lắng xuống thật**: nghỉ quá `settleSec` thì intensity bị hạ dưới ngưỡng bass, gõ lại sẽ xây lớp từ đầu.
