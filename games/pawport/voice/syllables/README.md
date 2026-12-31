# 潮州府城音逐音词典

游戏用 `voice/teo-syllables.json` 播放真人单音录音。键是游戏中的带调潮拼，值是 MP3 的纯 Base64 编码。录音示范单字本调，词句中的连读变调会有不同。

## 录音署名

潮州单音录音来自 [Teochew Dictionary Project](https://github.com/teochew-works/teochew-dictionary)，录音者 **jky**，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权。游戏版本裁短了录音首尾的静音，做了短淡入淡出、音量统一和峰值控制，转为 24 kHz 单声道、48 kbps MP3。未改变语速或音高。

- [原版录音索引](https://github.com/teochew-works/teochew-dictionary/blob/b49a7ccab656747327a66acea9fe1d53a422bbf5/data/phonology/audio/chaozhou.yaml) 里的原声标记为 `jky`。
- [上游授权说明](https://github.com/teochew-works/teochew-dictionary/blob/b49a7ccab656747327a66acea9fe1d53a422bbf5/data/sources.yaml#L67-L84) 的来源编号为 `teochew-dictionary-audio`。[本地许可全文](CC-BY-4.0.txt) 随录音保留。
- [逐条来源表](sources.tsv) 记录游戏潮拼、原词典潮拼、裁剪起止毫秒数、录音者、日期、许可、原始文件 SHA-256 校验值和下载地址。

## 拼写对照

下列鼻音在原词典和游戏中的拼写不同。音频按游戏中的键查询，保留原词典的声调编号。

| 字 | 游戏 | 原词典 |
| --- | --- | --- |
| 乜 | minh4 | mih4 |
| 物 | muênh8 | muêh8 |
| 五 | ngoun6 | ngou6 |
| 奶 | nin6 | ni6 |
| 两 | non6 | no6 |
| 呢 | nên1 | nê1 |
| 藕 | ngoun2 | ngou2 |
| 秒 | mioun2 | miou2 |
| 麻（芝麻） | muan5 | mua5 |
| 榄（甘草榄） | nan2 | na2 |
| 雅（过雅） | ngian2 | ngia2 |

## 工夫茶馆的词组读音

[工夫茶馆词表](../../src/gongfu-words.js) 的部分多音字按词组取音，依据 Teochew Dictionary Project 的潮州音词表。改词时可核对[腐乳](https://github.com/teochew-works/teochew-dictionary/blob/b49a7ccab656747327a66acea9fe1d53a422bbf5/data/wordlists/syllable-inventory.yaml#L116938) `hu7 ru2`、[云片糕](https://github.com/teochew-works/teochew-dictionary/blob/b49a7ccab656747327a66acea9fe1d53a422bbf5/data/wordlists/syllable-inventory.yaml#L96584) `hung5 piang3 go1`、[束砂](https://github.com/teochew-works/teochew-dictionary/blob/b49a7ccab656747327a66acea9fe1d53a422bbf5/data/wordlists/syllable-inventory.yaml#L242124) `sog4 sa1`。花生糖里的「花生」沿用[花生油](https://github.com/teochew-works/teochew-dictionary/blob/b49a7ccab656747327a66acea9fe1d53a422bbf5/data/wordlists/syllable-inventory.yaml#L119428)前两字的 `huê1 sêng1`。游戏中「鼠壳粿」对应词表中的[鼠麴粿](https://github.com/teochew-works/teochew-dictionary/blob/b49a7ccab656747327a66acea9fe1d53a422bbf5/data/wordlists/syllable-inventory.yaml#L35990) `ce2 kag4 guê2`。

## 顾客称赞的读音

「茶过芳」里的[芳](https://www.mogher.com/芳)读 `pang1`，夸茶的香味。「三杯平样」的[平](https://www.mogher.com/平)用白读 `bên5`，[样](https://www.mogher.com/样)用府城音 `iên7`。「拢总着」和「只摆着了」中的[着](https://www.mogher.com/着)表示正确，标 `diêh8`。「过猛」的[猛](https://www.mogher.com/猛)读 `mên2`，夸动作快。

「拄拄好」表示刚刚好，语义参考 [Learn Teochew 的用法说明](https://learnteochew.com/pages/aspect.html)，本调 `du2 du2 ho2` 按本项目采用的[潮州音词表](https://github.com/teochew-works/teochew-dictionary/blob/b49a7ccab656747327a66acea9fe1d53a422bbf5/data/wordlists/syllable-inventory.yaml#L63963)标注。不同地区和资料对「拄拄」的用字、声调有差异。
