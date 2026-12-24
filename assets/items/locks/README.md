# Lock Textures

Folder ini khusus untuk file tekstur lock dalam format `.rttex`.

## Penempatan file

Simpan file lock di folder ini, contohnya:

```
assets/
└── items/
    └── locks/
        ├── README.md
        ├── world_lock.rttex
        ├── small_lock.rttex
        └── big_lock.rttex
```

Nama di atas hanya contoh. Gunakan nama file sesuai jenis lock yang benar-benar kamu punya.

## Menghubungkan RTTEX ke game

Setelah file RTTEX diunggah, daftarkan teksturnya di `data/texture-registry.json` pada array `items`. Contoh format entry:

```json
{
  "key": "world_lock",
  "localItemId": "world_lock",
  "texture": "./assets/items/locks/world_lock.rttex",
  "flipY": true
}
```

Ganti `key`, `localItemId`, dan nama file sesuai jenis lock. Jangan tambahkan entry sebelum file RTTEX benar-benar tersedia agar loader tidak meminta file yang belum ada.

## Catatan

- Satu file RTTEX untuk setiap jenis lock.
- Pertahankan ekstensi `.rttex`.
- File yang sudah didaftarkan akan dibaca melalui registry tekstur yang digunakan game.
- Sprite World Lock prosedural yang sudah ada tetap menjadi fallback jika tekstur RTTEX belum tersedia.
