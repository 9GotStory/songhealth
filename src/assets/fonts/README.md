# Mitr and Anuphan (self-hosted)

The public site's typefaces (Feature 021 #693; ADR 0001): Mitr for headings and titles, the numbers
in them too, and Anuphan for every other text and number. The site serves these files from its own origin through
Astro's Fonts API (`fonts` in `astro.config.mjs`, by the list in `src/lib/typefaces.ts`), with
`font-display: swap`. No font request ever leaves the site.

## Licence

SIL Open Font License 1.1, as each family publishes it:

- Mitr: [`OFL-Mitr.txt`](OFL-Mitr.txt). Copyright 2015 Cadson Demak.
- Anuphan: [`OFL-Anuphan.txt`](OFL-Anuphan.txt). Copyright 2019 The Anuphan Project Authors
  (https://github.com/cadsondemak/Anuphan).

## Source

Google Fonts' builds of Mitr v13 and Anuphan v6, as Fontsource packs them: `files/*.woff2` and
`LICENSE` of these two packages in the npm registry, copied as published. Neither package is a
dependency of the site.

| Package | Registry `integrity` |
|---|---|
| `@fontsource/mitr` 5.3.1 | `sha512-XzZhuSXQfIWXurWo2KIECHxBJ/VueFu5zbDY7G2g01+CjnaKDhvCXzdzBJwKqas3mMayIP5DZYVZ1C9fKQMz5g==` |
| `@fontsource/anuphan` 5.3.1 | `sha512-6zNWG7Sh29zDA1tGo3iJ6/a9aN04MrmuU9FHDkrNhgrTxPhG+gl477pu1oA0eJnOUktRRjdRjUAP3t1LTgNMWg==` |

The archives fetched on 2026-12-27 had these hashes:

```sh
curl -sS -o mitr.tgz https://registry.npmjs.org/@fontsource/mitr/-/mitr-5.3.1.tgz
openssl dgst -sha512 -binary mitr.tgz | base64 -w0
```

Google Fonts splits a family by script. The site takes the `thai` and the `latin` file of each
weight and leaves `latin-ext` and `vietnamese` out: a letter only they hold shows in the visitor's
own sans-serif.

| File | Weight | SHA-256 |
|---|---|---|
| `anuphan-latin-400-normal.woff2` | 400 | `4bfe70eadc9d78764a16700c6eea705562bdbaeca81965263de49ea120d710d1` |
| `anuphan-latin-500-normal.woff2` | 500 | `c6a75dbe3b4cea56c0ad4db885fa35629ca04ba14219b26a7f5f27605e2be454` |
| `anuphan-latin-600-normal.woff2` | 600 | `d5832efea8f892ee3c2a7640b517c5ffbb14c961dff7587cab144e34a612e56a` |
| `anuphan-thai-400-normal.woff2` | 400 | `1fed8bc2088d64d1f349bf515bf7e6dbaae78ad3919ca3a9a1120b6e83b7f707` |
| `anuphan-thai-500-normal.woff2` | 500 | `fba1bafc20e1e743eba428e80cac945022423b5cf4a11a14098f6d3900926bdc` |
| `anuphan-thai-600-normal.woff2` | 600 | `20b1e9490fe0f1614a4b9dc161507dde27d9317ef95bcb07be324eded2b57e3e` |
| `mitr-latin-500-normal.woff2` | 500 | `464991abe01ec18609e12e5c055c0c327bd2ac0b5a77d9765e95571859274097` |
| `mitr-latin-600-normal.woff2` | 600 | `abbee5fd4170c31b19fb5d3810783ebd9d225cbfa7e43da7edc07ae78750d45b` |
| `mitr-thai-500-normal.woff2` | 500 | `1237c67ea8058bb6cfc142a278c0bc7486f91c079d9b5afec968ca9a3c198c07` |
| `mitr-thai-600-normal.woff2` | 600 | `91b3b89d3ab30bff5a05434bb968f0e01c51404add18327f327e5e5d1d290c4f` |
