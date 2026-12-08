---
layout: sheet
description: 中心から放射状に伸びる評価軸ごとに各案のバランスを比べます。費用と導入の手間は lower 指定のため、数値が小さい案ほど外周に広がります。
---

# 複数の評価軸で比べる（レーダーチャート）

```plgg-flow fill dsl
layout radar
axis 速さ 0..10 higher
axis 費用 0..200 lower
axis 品質 0..10 higher
axis 保守しやすさ 0..10 higher
axis 導入の手間 0..10 lower
node 既製品 速さ=8 費用=160 品質=6 保守しやすさ=8 導入の手間=2
node 自作 速さ=6 費用=60 品質=9 保守しやすさ=4 導入の手間=8
node 半自作 速さ=7 費用=100 品質=8 保守しやすさ=7 導入の手間=5
```
