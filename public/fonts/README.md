# Site Hand

页面里手写体的字体：Yozai Medium 的子集，按 SIL OFL 1.1 分发（见 `Yozai-OFL.txt`）。子集属于修改版，字体名已改为 Site Hand。

`site-hand.txt` 是子集收录的全部字符。哪些文字用手写体由 `src/style.css` 里的 `var(--hand)` 决定。`npm test` 按它检查页面：

- 站点自带的固定文字缺字，测试失败。
- 文章标题和从产品仓库同步来的内容缺字，只在测试输出里提示，页面上这几个字用系统字体显示，发布照常进行。

要补字时，把字加进 `site-hand.txt`，用 Yozai-Medium.ttf（https://github.com/lxgw/yozai-font）重裁：

```sh
pip install fonttools brotli
pyftsubset Yozai-Medium.ttf --text-file=public/fonts/site-hand.txt --flavor=woff2 --name-IDs='*' --layout-features='*' --output-file=public/fonts/site-hand.woff2
python3 - <<'PY'
from fontTools.ttLib import TTFont
font = TTFont('public/fonts/site-hand.woff2')
for r in font['name'].names:
    if r.nameID in (1, 3, 4, 6, 16, 17, 18, 21, 22):
        r.string = {2: 'Regular', 17: 'Regular', 22: 'Regular', 6: 'SiteHand-Medium'}.get(r.nameID, 'Site Hand')
font.save('public/fonts/site-hand.woff2')
PY
```
