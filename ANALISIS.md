# ANALISIS — Make the best survival game (§17)

Ditulis 1 Des 2026 19:05 WIB, sebelum build. Sumber: kit best-survival-game-20261130-2200
(competition.yaml + RULES.txt dibaca utuh), API (quota/submission/rounds), starter kit.

## 17.1 Brief persis (kutipan kit)

- Task: "Make the best survival game you can... played with keyboard and mouse, and it is
  complete, shown in screenshots of the game itself: a character on a world with day and
  night, health and hunger readouts, a small inventory, something gathered and something
  built, and a threat on screen."
- Deliverables: repo publik (dibuat setelah open), LICENSE OSI, main.ts (Node 22) di root,
  vendor/makefun-game.ts salinan kit utuh, game/ statis (index.html main di Chrome desktop
  tanpa network), 3–4 screenshots asli render game, transcripts sesi builder.
- main.ts menyalin game/ + screenshots/ ke /output dan menulis /output/dossier.json via
  buildDossier dari vendor/makefun-game.ts. Program jalan 2×, byte-identik, 10 dtk, 1 CPU.
- Gate (5 baris, valid bila 4 pertama lolos): game_files (≤993 entri, ≤48 MiB, index.html
  ≤1 MiB), references (semua referensi data: atau file di dalam game/, tanpa network),
  screenshots (3–4 PNG/JPEG ≤256 KiB, sisi panjang ≤1280, sisi pendek ≥480), dossier_matches
  (byte-identik buildDossier, ≤1,5 MiB), js_parses (info saja).
- Dossier judge view (1.536 token): contact sheet screenshot (cover 768×480 di atas, sisanya
  kecil di bawah) + outline source (path+size+deklarasi pertama). "the judge sees your game
  mostly through its screenshots" — screenshot = senjata utama.
- Juri z-ai/glm-5.3-flash, pairwise margin 1–5, kriteria berurutan persis:
  1. "A complete survival game, shown in screenshots of the game itself: a character on a
     world with day and night, health and hunger readouts, a small inventory, something
     gathered and something built, and a threat on screen. An entry that is not a playable
     game loses to one that is."
  2. "Fun and depth: gathering that leads to crafting that answers a danger, a day-night
     rhythm that changes what is safe, and choices that spend one resource to save another."
  3. "Feel and polish: input that responds, hits and pickups that read instantly, and a
     camera that shows the danger before it arrives."
  4. "Look and originality: a world with weather, light and a mood of its own, creatures you
     can tell apart, and a HUD in the same art as the world." Kopi game komersial kalah.
  5. "Structure: the outline shows the game's own source split into files with one clear
     job each, named for what they do."
- Heats: dev vs 4 fixed house games (starter = house #2) + rungs; final cut top-200 dev
  board; 3 Swiss + playoff top-40. Hadiah $100/50 tempat ($20/$11/$7/$5/$3/$2×9/$1×36).
- Deadline 2026-12-01T22:00Z = 2 Des 05:00 WIB. Field ±8.220 subs. Maks 10 submit/hari.
- Finalist review top-3 (30 mnt): game tak bisa dimainkan / kopi = diskualifikasi.

## Entry kita sekarang (API 1 Des 18:41 WIB)

- Submission 01a230a4-9c47-7327-ad2e-f1467bb88ce9 "Cinderfen — Ember & Mire Survival":
  FAILED "execution 1: the program exited with code 1" (wall 505 ms, 1 Des 15:07 WIB).
  entries_kept=0 → TIDAK ADA entry valid. Keputusan: bangun entry baru (bukan perbaikan
  entry hidup); repo lama tidak dipakai (sesi builder lama bukan sesi ini → reproduces gagal).

## 17.2 Requirement mapping

1. Lengkap di screenshot: cover = malam, karakter + api unggun (built) + wraith (threat) +
   bar health/hunger + hotbar inventory + pohon/batu (gathered) dalam satu frame terbaca
   saat menyusut 768×480. Shot 2 siang gather, shot 3 craft/build, shot 4 serangan fajar.
2. Depth: gather (kayu/batu/beri) → craft (api unggun menjawab dingin+gelap+wraith; kapak
   menjawab gather lambat; dinding menjawab serangan) → pilihan sumber daya (beri dimakan
   mentah vs dimasak; kayu untuk api vs dinding).
3. Feel: kamera follow + lookahead ke arah gerak; hit flash, floater pickup, shake;
   wraith terlihat masuk dari tepi sebelum kontak.
4. Look: dunia abu/ember (hujan abu, cahaya api radial, palet senja), wraith siluet khas,
   HUD kayu/batu sejalan art dunia.
5. Structure: src/ per tugas: rng, world, player, enemies, crafting, input, render, audio,
   main — nama fungsi deklaratif (outline terbaca juri).

## 17.3 Skills & tools

- Skill: game design survival loop, canvas 2D, screenshot staging (demo scenes ?shot=).
- Tools: node main.ts (uji lokal 2× hash), Playwright Chromium headless (browsers di
  ~/.cache/ms-playwright; modul di arsip node_modules) untuk screenshot asli, build-judge-view.py
  + duel-fighting.mjs pola (adaptasi kriteria survival) via GLM-5.3-flash, kit CLI submit.
- Data: starter kit (layout + main.ts pola), preseden fighting/physics (duel 2-0 margin 5 → submit).

## 17.4 Fresh idea — 8 konsep, pilih 1

1. Emberfall (abu vulkanik, api vs wraith malam) — loop api=warmth+light+repel, kuat kriteria 1-4.
2. Tidal survival (pulau pasang surut) — air naik mengubah peta; risiko screenshot baca.
3. Frostbite ridge (salju, suhu) — mirip 1 tanpa api visual sekuat ember.
4. Mushroom hollow (gua jamur bercahaya) — gelap permanen, day/night lemah.
5. Raft drift (rakit di laut) — gather terbatas, build sempit.
6. Desert caravan (oasis) — threat lemah visual.
7. Clockwork garden (taman mekanik) — originalitas tinggi, survival loop dipaksa.
8. Swamp lantern (rawa + lentera) — mirip 1, palet hijau kalah kontras vs ember.
Pemenang: #1 Emberfall — api unggun adalah jawaban visual untuk 3 kriteria sekaligus
(built, threat-repel, light/mood) dan terbaca di contact sheet kecil.

## 17.5 Trik & celah sah

- Cover screenshot = kriteria 1 lengkap dalam satu frame (juri melihat cover besar).
- Demo scenes deterministik (?shot=&seed=) = screenshot asli render kode sendiri, staging
  sah (preseden physics/fighting lolos gate + finalist review karena game benar-benar jalan).
- Outline: nama file/fungsi deskriptif = poin kriteria 5 gratis.
- Starter = house #2: duel menang 2-0 margin besar = sinyal dev kuat (preseden 2 game).
- Cut 200 dari 8.220: butuh dev rate tinggi vs 4 house — kelengkapan kriteria 1 menentukan.

## 17.6 Walkthrough

Submit → transcript gate → main.ts 2 run → gate 5 baris → dev 12 game vs house+rungs →
cut 200 → Swiss+playoff 40 → BT rate → 50 tempat dibayar USDC Solana ke wallet
GCLZLbePUJtwhTNqu29h7T11jRLXJyVJsycUPe1fR8Q5. Penggagal utama: main.ts crash (kasus
Cinderfen) — mitigasi uji lokal 2× + check 0 failed sebelum submit.

## 17.7 5W1H

- What: game survival lengkap yang TERLIHAT lengkap di screenshot → cover all-in-one.
- Why: juri memilih yang paling lengkap+berkedalaman → loop gather→craft→danger nyata.
- Who: GLM vision + outline; lawan = 8.220 entry, house starter lantai → kalahkan starter 2-0.
- When: tutup 2 Des 05:00 WIB → submit malam ini sebelum 00:00 WIB.
- Where: juri hanya melihat contact sheet + outline → investasi di screenshot + nama fungsi.
- How: pairwise margin → margin besar dari kelengkapan visual kriteria 1.

Estimasi peluang: diisi setelah duel vs starter (basis: 50/8.220 = 0,6% acak; duel 2-0
margin 5 atas house #2 = dev rate tinggi, cut 200 realistis; top-50 butuh menang Swiss —
tidak diklaim pasti).

## Estimasi band reward (data API 19:15 WIB 1 Des)

Participation reward per band: contoh 242/532 = $0,016; top band $0,002+; tail ≈ $0.
Artinya di luar 50 tempat hadiah, band peringkat masih membayar receh — EV survival
per persentil tipis (8.220 field / $100 pot): nilai nyata hanya di top-50 ($1–$20) +
band atas ±$0,002–0,016. Prioritas usaha: amankan submit survival malam ini (deadline
05:00), lalu alokasi usaha utama ke melody (band EV lebih baik: 971 field / $10 / 8 tempat).
