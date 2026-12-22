# Keytune — nhạc từ bàn phím

Gõ phím thì ra âm thanh nền làm việc dễ nghe. Giao diện bằng tiếng Anh. Có 3 loại (hàng **Sound** trên cùng):

- **Music**: gõ càng nhiều thì càng nhiều lớp nhạc (Pad → Bass → Chords → Drums → Answer); ngừng gõ thì nhạc lắng xuống.
- **Mech keys**: mỗi phím ra tiếng bàn phím cơ tổng hợp.
- **Nature**: cảnh nền (Rain, Forest); gõ phím thì gây ra sự kiện trong cảnh, gõ dày thì cảnh dày lên.

## Chạy

**App desktop (Windows)** — bắt phím toàn hệ thống: gõ ở ứng dụng nào cũng ra tiếng.

```sh
go install github.com/wailsapp/wails/v2/cmd/wails@latest   # một lần
wails dev      # chạy thử, sửa frontend thì tự tải lại
wails build    # ra build/bin/keytune.exe
```

Cần Go và WebView2 (có sẵn trên Windows 10/11). Phím chỉ đi qua bộ nhớ để phát tiếng, không ghi lại ở đâu. Mở app lần hai chỉ đưa cửa sổ cũ lên (hai bản cùng chạy thì mỗi phím kêu hai lần).

Nút **On / Off** ở góc trên: tắt thì gỡ hẳn hook phím (không đọc phím nào) và dừng âm thanh; app vẫn mở, bật lại là chạy tiếp. Trạng thái này được nhớ cho lần mở sau.

Chạy nền: bấm X chỉ ẩn cửa sổ, Keytune vẫn chạy với icon ở khay hệ thống (góc phải taskbar; Windows có thể giấu icon mới trong mũi tên ^). Bấm chuột trái vào icon để mở lại cửa sổ; chuột phải ra menu **Open Keytune / Turn off (Turn on) / Quit**. Icon khay chuyển xám khi đang tắt. Thoát hẳn chỉ bằng **Quit** trong menu khay.

Icon: sửa `frontend/icon.svg` rồi chạy `python tools/icon/make_icons.py` (cần Edge và Pillow) để xuất lại icon exe, cửa sổ, khay; build lại để nhận icon mới.

**Trình duyệt** — chỉ nghe phím gõ khi trang đang được chọn (gõ ở đâu trên trang cũng được). Frontend dùng ES modules nên cần một server tĩnh:

```sh
python -m http.server -d frontend    # rồi mở http://localhost:8000
```

Khi đang chạy `wails dev` thì cũng mở được ở http://localhost:34115.

**Bản script cũ** — `prototype/index.html`, một file, double-click là chạy. Giữ lại để đối chiếu; không sửa tiếp.

## Phím

| Phím | Tác dụng |
|---|---|
| Chữ, số, ký hiệu | Một nốt melody nhẹ, phát ngay. Nốt đi bậc theo hợp âm, không lặp nốt. |
| Space | Phát motif của từ vừa gõ. Cùng một từ cho ra cùng một hình giai điệu, có biến tấu nhẹ. |
| `.` `!` `?` | Kết câu: giai điệu về nốt chủ, hợp âm về I ở ô nhịp kế tiếp. |
| `,` `;` `:` | Nửa kết: giai điệu về bậc 5. |
| Enter | Chuyển đoạn: đổi sang vòng hợp âm kế tiếp. |
| Backspace | Xoá ký tự khỏi từ đang gõ (không ra nốt). |

Ngưỡng mật độ gõ để bật từng lớp: Pad từ phím đầu tiên, Bass ≥ 0.25, Chords ≥ 0.35, Drums ≥ 0.45, Answer ≥ 0.60. Nghỉ 8 s thì chỉ còn pad, nghỉ 30 s thì im hẳn.

Gõ tiếng Việt bằng Unikey/EVKey (Telex, VNI…): bộ gõ sửa chữ bằng một loạt phím giả gửi cùng lúc (`dd` → Backspace + `đ`). Phím tới trong 12 ms sau phím trước (`CONFIG.echoMs`) được gộp vào cùng một lần gõ: vẫn dùng để theo dõi chữ, nhưng cả loạt chỉ ra một tiếng. Áp dụng cho cả bản trình duyệt lẫn app desktop.

## Music

| Vai | Chơi gì |
|---|---|
| **Lead** | Giọng chính, chơi theo phím bạn gõ (nốt, motif, kết câu). |
| **Answer** | Lớp melody tự động, nối tiếp cùng một dòng giai điệu với lead bằng nhạc cụ khác. Vào khi gõ dày. |
| **Chords** | Hợp âm ở quãng giữa-trầm. Nhạc cụ gảy (guitar, harp, kalimba, marimba) thì rải; nhạc cụ ngân (Rhodes, felt piano, vibraphone, handpan) thì bấm cả hợp âm. |
| **Bass** | Nốt gốc và quãng 5 của hợp âm. |
| **Drums** | Soft / Lofi / Minimal. |

| Preset | Lead | Answer | Chords | Bass | Drums |
|---|---|---|---|---|---|
| **Jazz** (mặc định) | Felt piano | Vibraphone | Nylon guitar (rải) | Upright | Lofi |
| Lofi | Vibraphone | Kalimba | Rhodes (bấm hợp âm) | Upright | Lofi |
| Acoustic | Nylon guitar | Marimba | Harp (rải) | Upright | Minimal |
| Zen | Handpan | Kalimba | Harp (rải) | Soft sine | Minimal |
| Café | Felt piano | Nylon guitar | Rhodes (bấm hợp âm) | Upright | Soft |

Rê chuột lên một preset để xem đội hình nhạc cụ. Sửa hoặc thêm preset trong `frontend/src/config/music.js`.

Cả ban nhạc dùng chung một ngân sách mật độ: khi lớp Chords chơi, melody nhường `compBudget` (1.5) nốt/giây, và các phách đệm sắp tới được giữ chỗ trước, nên tổng vẫn ≤ `maxNotesPerSec`.

Guitar nylon, harp và upright bass dùng mô phỏng dây gảy Karplus-Strong (`modes/music/instruments/strings.js`), render sẵn khi chọn để không giật lúc nhấn phím.

## Mech keys

| Preset | Kiểu |
|---|---|
| **Crisp linear** (mặc định) | Switch linear: tiếng tách sạch, gọn |
| Soft linear | Switch linear, bàn phím có foam: mềm, tròn |
| Clacky tactile | Switch tactile, vỏ nhựa: lạch cạch, vang hơn |

Mỗi lần gõ gồm tiếng va (các dải noise lọc) và cộng hưởng (vài sine tắt rất nhanh), tham số fit từ bản thu thật bằng `tools/keysound-fit`. Tiếng nhả phím phát đúng lúc bạn thả tay. Mọi phím đều như nhau: không lệch cao độ, không đổi lực, không bỏ phím khi gõ nhanh. Ở loại này bộ lọc tổng mở hết và bộ nén tổng tắt. Tham số trong `frontend/src/config/keys.js`.

## Nature

| Cảnh | Nền | Khi gõ (phím nào cũng vậy) | Tự xảy ra |
|---|---|---|---|
| **Rain** (mặc định) | Mưa phùn nhỏ, chạy liên tục kể cả khi ngừng gõ; gõ dày thì mưa nặng hạt dần | Giọt mưa, mỗi lần một kiểu: trên lá, xuống nước (có cao độ), trên mái, xuống vũng | Giọt mưa; sấm: lúc yên khoảng 2 phút một lần (xa, nhỏ), mưa to thì dày và gần hơn (tối thiểu 12 s giữa hai lần) |
| Forest | Không có lớp nền | Lá 75%, chim hót 25% | Chim, lá |

Chim có 5 kiểu hót, không lặp kiểu vừa hót, tối thiểu 1.5 s giữa hai lần. Ngừng gõ thì cảnh lắng về mức `idle`, sau 30 s thì tắt, trừ cảnh `persist: true` (Rain). Thêm cảnh trong `frontend/src/config/nature.js`; lớp nền mới viết trong `modes/nature/beds.js`, tiếng mới trong `modes/nature/sounds.js`.

## Cấu trúc

```
Keytune/
├─ main.go, app.go, wails.json   app desktop: cửa sổ Wails, nối hook phím với frontend, bật/tắt, đóng = ẩn
├─ tray.go                       icon và menu ở khay hệ thống
├─ internal/keyhook/             bắt phím toàn hệ thống (Windows: WH_KEYBOARD_LL)
├─ build/appicon.png, windows/*.ico   icon xuất từ frontend/icon.svg (tools/icon)
├─ frontend/                     giao diện + toàn bộ âm thanh (Web Audio), dùng cho cả desktop lẫn trình duyệt
│  ├─ index.html, style.css, icon.svg
│  └─ src/
│     ├─ main.js                 nối mọi thứ: cấu hình → engine → nguồn phím → giao diện
│     ├─ config/                 mọi tham số chỉnh được: chung (index.js) + từng loại
│     ├─ input/                  chuẩn hoá phím; chọn nguồn phím (sources.js); cầu nối với Go (desktop.js)
│     ├─ engine/                 phần chung: AudioContext, mật độ gõ, đồng hồ tick
│     ├─ audio/                  chuỗi đầu ra (FX, limiter) và các nút âm thanh dùng chung
│     ├─ modes/                  mỗi loại âm thanh một thư mục: music/, keys/, nature/
│     ├─ ui/                     giao diện, lưu cài đặt
│     └─ util/                   toán, nhạc lý
├─ prototype/index.html          bản script một file cũ, để đối chiếu
└─ tools/
   ├─ keysound-fit/              fit tham số Phím cơ từ bản thu thật
   └─ icon/                      xuất icon PNG/ICO từ frontend/icon.svg
```

Luồng dữ liệu:

```
nguồn phím (trình duyệt | Go hook) → key-stream (chuẩn hoá, gộp phím echo) → engine → mode đang chọn → đầu ra → loa
```

Go gửi phím dưới dạng giống `KeyboardEvent` (`{key, code, up, t}`), nên trình duyệt và desktop dùng chung một bộ chuẩn hoá (`input/normalize.js`). Hook không tự chạy khi mở app: frontend gọi `App.SetListening(true/false)` theo nút bật/tắt. "Turn off" ở khay gửi sự kiện `power:toggle` về frontend rồi đi đúng đường đó, nên nút trên cửa sổ và khay luôn khớp.

**Thêm một loại âm thanh**: viết `createXMode(config)` trong `modes/x/`, thêm `config/x.js` (label, defaultPreset, presets…) và đăng ký ở `modes/index.js`. Giao diện của một mode được liệt kê ngay trong file đó; engine và UI tự nhận loại mới.

Toàn bộ âm thanh được tự tổng hợp bằng Web Audio, không dùng sample.

## Tham số chính

| Tham số | File | Ý nghĩa |
|---|---|---|
| `theory.tonicMidi`, `theory.scale` | `config/index.js` | Chủ âm (C) và thang âm (pentatonic trưởng) |
| `transpose` | `config/index.js` | Thanh **Pitch**: dịch toàn bộ cao độ, mặc định −5 (giọng G) |
| `brightness` | `config/index.js` | Thanh **Brightness**: trần lowpass tổng |
| `intensity` | `config/index.js` | Mỗi phím cộng bao nhiêu, tốc độ giảm, thời gian lắng / im hẳn |
| `progressions`, `bpm`, `barsPerChord` | `config/music.js` | Vòng hợp âm, tempo mặc định (preset có tempo riêng) |
| `maxNotesPerSec`, `maxVoices` | `config/music.js` | Mật độ nốt tối đa, số nốt kêu cùng lúc |
| `layers` | `config/music.js` | Ngưỡng bật/tắt từng lớp |
| `buses` | `config/music.js` | Âm lượng và độ gửi delay/reverb của từng vai |

## Kiểm thử

```js
// console của trang (trình duyệt hoặc wails dev)
await keytune.simulate({ random: true, cps: 30, seconds: 15 });                // gõ bừa
await keytune.simulate({ text: 'Câu thử. Câu nữa, nhé! ', cps: 6, seconds: 15 });
keytune.engine.stats;                                                          // mật độ gõ, các lớp đang bật
keytune.engine.modes.nature.play('thunder', 1, 0.9);   // nghe thử một tiếng (sau phím đầu tiên); số cuối: 0 = xa, 1 = gần
```

```sh
go test ./...    # chuyển phím Windows → {key, code}, bỏ phím tự lặp và phím tắt
```
