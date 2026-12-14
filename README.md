# Altair Meridian

面向电脑浏览器的中文活动星图。通过日期圈、时间圈和固定地平窗口，查看指定地点和时间的星空，并比较同一时刻在不同月份能看到的星座。

[打开在线星图](https://gitbaghero.github.io/altair-meridian/)

点击「全屏看星图」放大地平线内的星空。时间带和日期带均从中央读取。时间刻度按 24 小时重复，实际观测时刻最多滑到所选日期的前一天或后一天。拖动下方日期带可选择更远的日期。退出全屏后，可在圆盘上继续查看同一观测时刻。

全屏顶部用于显示两条刻度，星图在窗口中水平居中。悬停或点击左侧星形图标可打开控制区，移出控制区会收起。控制区可以直接输入观测日期和当地时间，或使用「回到今天」和「恢复 21:00」。两个按钮均保留另一项的当前值，今天按观测地点的当地日期计算。

首页和全屏控制区均可独立开关「星座连线」和「杂星背景」。关闭杂星背景后，星图保留有中文星名的恒星、星座连线用星、行星和视星等不超过 +4.5 的恒星。

全屏星图可用鼠标滚轮或触控板捏合在 100% 到 400% 之间缩放，放大后可拖动浏览。恒星按视星等呈现不同明暗。低于 150% 时标注各星座的代表星，例如猎户座的参宿四和参宿七。达到 150% 后，标注视野内所有已收录的中文星名。

达到 200% 后，视野内的昴星团、蜂巢星团等知名星团会以淡紫色虚线圆标出，并显示中文名和目录编号。

功能范围、增量进度和验收结果见[开发计划](docs/development-plan.md)。

## 本地运行

需要 Node.js 20.19+（20.x）或 22.12+。

```sh
npm ci
npm run dev
```

在浏览器打开终端显示的地址。运行 `npm test` 执行计算测试。运行 `npm run build` 会检查类型并生成 `dist/`，之后可用 `npm run preview` 检查构建产物。

## 许可

项目代码采用 [MIT 许可证](LICENSE)。`src/data/sky.json` 与用于测试的 `src/sample-stars.json` 沿用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。

- 恒星坐标和视星等来自 David Nash 的 HYG v4.1。数据按视星等与星座连线端点筛选，再保留 HIP 编号、赤经、赤纬和视星等。中文星名记录另保留恒星所属的现代星座。 [HYG 版本及许可](https://github.com/astronexus/HYG-Database/blob/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg/README.md) · [HYG v4.1 CSV](https://raw.githubusercontent.com/astronexus/HYG-Database/c7f7f883fe678cc7680169a50ccd7dcc49b060ce/hyg/CURRENT/hygdata_v41.csv)
- 现代星座连线来自 Stellarium 团队，传统星名和垣宿归属依据 Stellarium 的中国传统星空文化。连线经 HIP 筛选，名称和星官归属汇总成亮星详情。 [现代星空数据](https://raw.githubusercontent.com/Stellarium/stellarium/daace2add6a1bf886e8ee1934f51e9c69f818d18/skycultures/modern/index.json) · [中国传统星空数据](https://raw.githubusercontent.com/Stellarium/stellarium/7c713e99f4e8fb5d798817662fd671e66fcedf5f/skycultures/chinese/index.json) · [星官归属表及署名](https://raw.githubusercontent.com/Stellarium/stellarium/7c713e99f4e8fb5d798817662fd671e66fcedf5f/skycultures/chinese/description.md)
- `src/data/clusters.json` 从 Mattia Verga 的 OpenNGC 选取少量星团，转换 J2000 坐标单位并补充中文名。视星等取同版本 [NGC.csv](https://github.com/mattiaverga/OpenNGC/blob/4e2398a263de663d83f7b86be80c368c34335764/database_files/NGC.csv) 和 [addendum.csv](https://github.com/mattiaverga/OpenNGC/blob/4e2398a263de663d83f7b86be80c368c34335764/database_files/addendum.csv) 的 V-Mag。毕星团未列此值，英仙座双星团未列整体值，均显示暂无数据。英仙座双星团（C14）使用 NGC 869 与 NGC 884 的坐标中点。数据沿用 CC BY-SA 4.0。 [OpenNGC 版本及许可](https://github.com/mattiaverga/OpenNGC/tree/4e2398a263de663d83f7b86be80c368c34335764)

下载上述四份数据文件后，用 Python 3.10+ 重新生成星表。

```sh
python3 scripts/build-sky.py hygdata_v41.csv modern.json chinese.json chinese.md
```

`src/data/cities.json` 由 2026-12-03 下载的 GeoNames 中国与全球城市数据生成。筛选行政驻地、地级市、各国首都和百万人口城市，保留经纬度、时区与中英文搜索名，并给中文名补充简体形式。数据沿用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。 [GeoNames 数据说明](https://download.geonames.org/export/dump/readme.txt) · [中国数据](https://download.geonames.org/export/dump/CN.zip) · [全球城市数据](https://download.geonames.org/export/dump/cities15000.zip)

```sh
python3 -m pip install opencc-python-reimplemented==0.1.7
python3 scripts/build-cities.py CN.zip cities15000.zip
```
