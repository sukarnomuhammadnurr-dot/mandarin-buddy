# Mandarin Buddy

Buat aplikasi web Guru Bahasa Mandarin Bilingual (Indonesia & Mandarin) dengan tampilan modern, bersih, dan ramah untuk mobile maupun desktop.

Tampilan & Fitur Utama:

Avatar Robot Guru Lucu: Tampilkan ilustrasi/SVG robot guru Mandarin yang lucu di bagian tengah atas sebagai teman ngobrol, dengan animasi ekspresi sederhana saat diam, mendengarkan (ketika mic aktif), dan berbicara.

Pengaturan API Key: Tombol Settings untuk memasukkan Google Gemini API Key (simpan di localStorage browser) dan pilihan level (Pemula / Menengah).

Ngobrol Suara (Web Speech API):

Tombol mikrofon besar di bawah avatar untuk bicara (bisa pilih bahasa input: Indonesia id-ID atau Mandarin zh-CN) + kolom ketik teks.

Otomatis membacakan kalimat Mandarin dari guru (speechSynthesis zh-CN) dan tombol putar ulang di setiap balasan.

Otak AI (Gemini API):

Guru menjelaskan dalam bahasa Indonesia jika ditanya pakai bahasa Indonesia, dan mengoreksi + mengajak lanjut ngobrol jika murid praktek Mandarin.

Setiap balasan Mandarin tampilkan Hanzi, Pinyin, dan Arti Bahasa Indonesia.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/a56133ad-12d1-4368-8aa6-7b765651ad9c).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
