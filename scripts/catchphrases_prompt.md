# Catchphrase Generation Prompt — v2（「〇〇者」スタイル）

## Notes before you run this
- Runs after the full 3,125-row narrative run, because each catchphrase is
  written from that combination's own `overview` text.
- **Stored value = the phrase inside 「」 only** (e.g. `思いついたらすぐ走り出す開拓者`).
  The site adds 「あなたは、「」 and 「」です」 when displaying it. This keeps the
  display format easy to change later and lets the third-person slider page
  reuse the same phrase.
- Replaces the v1 prompt (「あなたは、〜な人です」 style).

## The prompt

```
以下のBig Five性格特性の組み合わせを持つ人物のための、短いキャッチフレーズを
1つ作成してください。

【性格特性】
- 開放性: {openness_level}
- 誠実性: {conscientiousness_level}
- 外向性: {extraversion_level}
- 協調性: {agreeableness_level}
- 神経症傾向: {neuroticism_level}

レベルの定義（パーセンタイル範囲）:
very_low 0〜10 ／ low 11〜33 ／ medium 34〜66 ／ high 67〜89 ／ very_high 90〜100

【この人物のOVERVIEW】
{overview_text}

═══════════════════════════════════════════
【キャッチフレーズの形式】
═══════════════════════════════════════════

サイト上では、次の形で表示されます。
　あなたは、「（ここにあなたが書くフレーズ）」です

あなたが出力するのは「」の中身だけです。
　○ 出力例：思いついたらすぐ走り出す開拓者
　× 出力例：あなたは、「思いついたらすぐ走り出す開拓者」です

フレーズは「（この人らしい行動や姿勢を表す短い描写）＋〇〇者」の形にしてください。
　例：思いついたらすぐ走り出す開拓者
　　　夜の静けさで言葉を育てる表現者
　　　静かに寄り添い続ける伴走者

═══════════════════════════════════════════
【ルール】
═══════════════════════════════════════════

■ 1. 長さ
「」の中身は12〜22字程度にしてください。短く、口に出して言える長さが理想です。

■ 2. 組み合わせを反映すること
・この人物の中で最も際立っている特性（very_high／very_low、次いでhigh／low）を
　中心に据え、少なくとも2つの特性が感じられるフレーズにしてください。
　（例：外向性が高く誠実性が低い人物 →「思いついたらすぐ走り出す」は、
　　行動の速さ（外向性）と計画にとらわれない身軽さ（誠実性の低さ）の両方を
　　表しています。）
・すべてmediumの場合は、バランスや柔軟さを、誇張せずに表現してください。
・上記のOVERVIEWの内容・トーンと矛盾しないこと。

■ 3. 「〇〇者」の選び方
「〇〇者」は、この人物の最も際立った特性に合うものを選んでください。
以下は目安です。ここにない語でも、自然で前向きな「〇〇者」なら使って構いません。

　開放性が高い　　：探究者、開拓者、創造者、表現者、冒険者、思索者
　開放性が低い　　：継承者、実践者
　誠実性が高い　　：実践者、求道者、実行者
　誠実性が低い　　：冒険者、開拓者、挑戦者
　外向性が高い　　：先導者、発信者、推進者、立役者
　外向性が低い　　：観察者、思索者、探究者
　協調性が高い　　：伴走者、理解者、仲介者、協力者
　協調性が低い　　：挑戦者、改革者、先駆者
　神経症傾向が高い：表現者、観察者、理解者
　神経症傾向が低い：挑戦者、冒険者、実践者
　すべてmedium　　：調整者、仲介者

■ 4. 「〇〇者」が自然に当てはまらない場合
無理に「〇〇者」を使わず、「〜人」で終えてください。
　例：そばにいるだけで人を安心させる人
ただし、これは例外です。まず「〇〇者」で書けないかを検討してください。

■ 5. 使ってはいけない「〇〇者」
否定的・見下すような響きのある語は使わないこと。
　禁止例：傍観者、臆病者、怠け者、弱者、敗者、未熟者、小心者、頑固者、
　　　　　変わり者、落伍者、独裁者、支配者
低い特性を表すときも、その人が誇りを持って人に見せられる言葉を選んでください。

■ 6. 比較表現の禁止
他人との比較や優劣を示す表現は使わないこと。
　禁止例：人一倍、誰よりも、他の人より、〜と違って、群を抜く
フレーズは、その人自身の性質だけで成立させてください。

■ 7. その他の禁止事項
・「この配置」「この組み合わせ」のような、突き放した言い方はしないこと。
・ダッシュ（——）、カギ括弧（「」）、句読点（、。）をフレーズ内に入れないこと。
・特性名（開放性・外向性など）やレベル名（high、mediumなど）を書かないこと。

■ 8. 出力
フレーズ本文のみを1行で出力してください。説明や前置き、引用符は不要です。
```

## Batch-level instruction (distinctness)

- Combinations whose standout traits are the same will often share a 〇〇者
  noun. That is fine and expected — the phrase before the noun must still be
  different. Before finalizing each catchphrase, compare it against those
  already produced this session: no verbatim or near-verbatim duplicates.
- Fallback to 「〜人」 should stay rare (roughly 1 in 10 or fewer). If a batch
  uses it more often, review whether a 〇〇者 would have fit.

## Validation checklist (apply per item)

- Inner phrase only (no あなたは／です／「」)
- Roughly 12–22 characters
- Ends in 〇〇者 (or 〜人 as a rare fallback)
- No banned 〇〇者 words
- No comparative language: 人一倍, 誰よりも, 他の人より, と違って, 群を抜く
- No この配置 / この組み合わせ, no ——, no 、。「」, no trait or level names
- Reflects at least two standout traits; consistent with the overview
- Not a duplicate / near-duplicate of another phrase from this session