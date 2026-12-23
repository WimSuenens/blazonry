# Fonts

`fraunces.woff2` (headings) and `inter.woff2` (body text) are Latin subsets of the two families in `branding/assets/fonts/`, both under the SIL Open Font License 1.1 (texts next to the originals). They cover Basic Latin, Latin-1, œ, Œ, Ÿ, typographic punctuation, the euro sign and arrows: enough for English, Dutch and French.

Made with fonttools (`pip install fonttools brotli`):

```
fonttools varLib.instancer branding/assets/fonts/Fraunces-Variable.ttf SOFT=0 WONK=0 -o fraunces-pinned.ttf
U="U+0020-007E,U+00A0-00FF,U+0152-0153,U+0178,U+2013,U+2014,U+2018,U+2019,U+201C,U+201D,U+2022,U+2026,U+20AC,U+2190,U+2192,U+2212"
pyftsubset fraunces-pinned.ttf --unicodes="$U" --flavor=woff2 --layout-features='kern,liga,calt,ccmp,locl,mark,mkmk,onum,lnum,tnum' --output-file=app/assets/fonts/fraunces.woff2
pyftsubset branding/assets/fonts/Inter-Variable.ttf --unicodes="$U" --flavor=woff2 --layout-features='kern,liga,calt,ccmp,locl,mark,mkmk,tnum,case' --output-file=app/assets/fonts/inter.woff2
```

Fraunces keeps its weight and optical-size axes; its softness and wonk axes are pinned to 0. Add a character to `U` when a new language needs it.
