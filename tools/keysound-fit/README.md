# keysound-fit

Tạo preset Phím cơ cho Keytune từ một sound pack Mechvibes (bản thu bàn phím thật).
Chỉ lấy **tham số** synth, không nhúng file âm thanh vào app.

Cần Python 3 với `numpy` và `scipy`.

## Tạo preset

```sh
python fit.py <thư mục pack>
```

Thư mục pack theo định dạng Mechvibes: có `config.json` (`definition_method: "single"`) và file
`audio_file` dạng **WAV**. Script lấy các lần nhấn và nhả của phím chữ (`timing[0]` là nhấn,
`timing[1]` là nhả), rồi in ra `hit`, `down`, `up` để dán vào `presets` trong
`frontend/src/config/keys.js`. Thêm `label`, `hint` và `level: 1` cho preset.

Pack mp3, hoặc pack chỉ có một tiếng cho mỗi phím: giải mã sang WAV trước (ví dụ bằng
`decodeAudioData` trong trình duyệt), rồi tự viết `config.json` có
`"definitions": {"KeyA": {"timing": [[nhấn_bắt_đầu, nhấn_kết_thúc], [nhả_bắt_đầu, nhả_kết_thúc]]}}` (ms).

### Cách fit

Script mô phỏng đúng các nguồn âm của `keyVoices()` trong `frontend/src/modes/keys/key-synth.js`:

- noise qua bandpass RBJ (giống `BiquadFilter` của WebAudio), attack tuyến tính, tắt mũ;
- các sine tắt dần, lấy tần số từ đỉnh phổ của bản thu, thời gian tắt đo theo từng dải.

Độ to từng thành phần được tìm bằng NNLS trên phổ năng lượng theo 1/6 quãng tám (trung bình mọi lần
gõ), ở hai cửa sổ 0–4 ms và 4–40 ms, rồi chuẩn theo đỉnh của bản thu.

## Kiểm tra preset

Render preset bằng chính engine trong trình duyệt: 24 lần nhấn rồi 24 lần nhả, mỗi lần cách nhau
0.25 s, transpose 0, lưu thành WAV. Sau đó:

```sh
python compare.py <thư mục pack> <config.json> <file render.wav> [v]
```

Script so sánh đỉnh, độ dài, độ lệch phổ (1/3 quãng tám) và chênh lệch nhả/nhấn. Thêm `v` để in
độ lệch từng dải. Độ lệch phổ trung vị khoảng 1–4 dB là khớp tốt. Dải rất trầm (~100 Hz) lệch nhiều
thường do tiếng ù nền của bản thu, không cần bắt chước.

Trong `compare.py`, đường dẫn `audio_file` được đọc từ `config.json` và tính tương đối với thư mục pack.
