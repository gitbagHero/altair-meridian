# Altair Meridian

面向电脑浏览器的中文活动星图。通过日期圈、时间圈和固定地平窗口，查看指定地点和时间的星空，并比较同一时刻在不同月份能看到的星座。

[打开在线星图](https://gitbaghero.github.io/altair-meridian/)

## 0.5.0 中国传统星空

在北京当地 2026 年 1 月 15 日 21:00，选择「中西对照」，进入全屏。在「星官目录」点「参宿」，再点「高亮星官」，对照参宿和猎户座的连线。搜索「昴宿三」会移到昴星团附近，详情中可核对金牛座、昴宿和 HIP 17579。

- **显示模式**默认采用「现代星座」。「传统星官」使用暖橙色连线，「中西对照」用橙色虚线叠加蓝色现代星座实线。两套连线和名称可分别开关。首页和全屏共用设置。
- **星官目录**收录 312 个星官，按三垣、四象下的二十八宿与近南极星区浏览。可以搜索星官和成员星，查看当前在地平线上方的成员数量和各自高度。打开目录会暂停播放。
- **星区与高亮**按星表归属筛选传统图层，不绘制推测的星区边界。「只看本星区」保留该区的传统图形，「高亮星官」另用圆环标记成员并选中一颗成员星或星团。点击成员可单独定位。现代模式下使用这两项操作会自动进入对照模式。点击模式旁的「×」恢复全部星官。
- **星名与归属**支持用「天枢」「北斗一」或「HIP 54061」找到同一颗星。详情列出星官、星区和现代星座。参与多组连线的恒星会列出相关星官。星图显示取决于地平位置，地平线以下的成员仍可查询。
- **分级标注**全图优先显示主要星官。全屏放大至 150% 后加入更多星官名称。选中的成员优先标注，筛选星区后从 200% 起补充该区成员星名，全部星区从 300% 起补充。标注遇到重叠时会避让或省略。

## 动态星空与观测辅助

试试北京当地 2026 年 12 月 16 日 21:00。搜索「月亮」，打开「轨迹」和「持续追踪」，在全屏顶部点击「播放」。月亮移到地平线下时，详情会提示等待。选择「暂停」即可停在当前观测分钟。

- **太阳和月亮**可用中文或 Sun、Moon 搜索。月亮详情给出照明比例和最接近的八分月相。图标以右侧亮表示盈月、左侧亮表示亏月，按照明比例绘制，不模拟观测者看到的月面倾角或日月食。
- **日月与晨昏**按观测地实际日期列出日出、日落、月出、月落和三类晨昏。民用、航海和天文晨昏分别取太阳中心在地平线下 6°、12° 和 18° 的时刻。[美国海军天文台的升落与晨昏定义](https://aa.usno.navy.mil/faq/RST_defs)说明了这些计算约定。
- **天体详情**列出当天首次升起、上中天和落下的当地时间，「—」表示该日无对应事件。升落按海平面、标准折射和理想地平线估算，日月另计视半径，星团取中心。中天可能在地平线下。星图按几何中心裁切，图标出现和消失的时刻与升落表可能略有不同。
- **时间播放**每秒可推进 1 分钟、10 分钟或 1 小时。播放沿实际时间跨越午夜与夏令时切换，截止于当地 2100 年 12 月 31 日 23:59。切换地点、手动调时、查看时刻表、切到后台或退出全屏会暂停。「回到此刻」按观测地点的时区设置当前日期和分钟。
- **轨迹**按选定天体绘制，虚线回溯六小时，实线延伸六小时，每五分钟采样一次并加入当前时刻及端点，只显示地平线以上部分。切换目标时沿用轨迹开关。
- **夜间红光**可在首页和全屏开关，涵盖站内图表、时刻表和控件。浏览器界面和系统原生弹窗由设备控制，重新加载页面后恢复常规配色。

## 天体探索

在首页或全屏右上角搜索中文名、常用别名、英文名或编号，例如「河鼓二」「牛郎星」「Altair」「HIP 97649」「木星」「M45」。用上下键浏览结果，回车选择。太阳、月亮、3,064 颗星表恒星、7 颗行星和 8 个星团均可查找，未命名恒星用 HIP 编号识别。点选图上的天体也能打开详情。

详情显示观测地的实际日期和时间、现代星座、视星等、几何高度角和方位角。方位从正北向东计算。地平线以上只表示几何位置，实际观测还受日光、天气、遮挡和光污染影响。恒星亮度来自星表，行星视星等由 Astronomy Engine 按观测时刻计算。

试试在北京当地 2026 年 8 月 15 日 21:00 搜索牛郎星，点击「全屏定位」，再点「持续追踪」。拖动日期带到冬季，详情会提示目标处于地平线以下。调回夏季，追踪自动恢复。

- 首页保留整张星盘。全屏选择搜索结果会定位到目标，倍率至少为 200%。手动平移后可以点击「重新定位」。
- 「持续追踪」会在调整日期、时刻、缩放和城市时让地平线上的目标保持居中，最低倍率为 200%。选择其他天体、拖动星图、关闭详情、恢复视野或退出全屏会停止追踪。播放时也可以持续追踪。
- 在全屏星形菜单中可以搜索城市，切换后保留当地钟表时间。左下角「恢复视野」回到 100%，保留观测条件、图层和所选天体。

## 星盘与全屏操作

点击「全屏看星图」放大地平线内的星空。时间带和日期带均从中央读取。时间刻度按 24 小时重复，手动拖动时间带时最多滑到所选日期的前一天或后一天。拖动下方日期带可选择更远的日期。退出全屏后，可在圆盘上继续查看同一观测时刻。

全屏顶部用于显示两条刻度，星图在窗口中水平居中。悬停或点击左侧星形图标可打开控制区，移出控制区会收起。控制区可以直接输入观测日期和当地时间，或使用「回到今天」和「恢复 21:00」。两个按钮均保留另一项的当前值，今天按观测地点的当地日期计算。

首页和全屏控制区均可独立开关「星座连线」和「杂星背景」。关闭杂星背景后，星图保留原有的 131 颗具名亮星、当前模式的星座连线用星和星官成员、当前选中的恒星、太阳、月亮、行星和视星等不超过 +4.5 的基础星表恒星。新增的 207 颗星随传统图层显示，也可在现代模式下搜索并选中。

全屏星图可用鼠标滚轮或触控板捏合在 100% 到 400% 之间缩放，放大后可拖动浏览。恒星按视星等呈现不同明暗。低于 150% 时标注各星座的代表星，例如猎户座的参宿四和参宿七。达到 150% 后，标注视野内基础亮星表收录的中文星名。

达到 200% 后，视野内的昴星团、蜂巢星团等知名星团会以淡紫色虚线圆标出，并显示中文名和目录编号。传统图层中的三个星团星官在较低倍率也显示圆圈。

功能范围、增量进度和验收结果见[开发计划](docs/development-plan.md)。

## 本地运行

需要 Node.js 20.19+（20.x）或 22.12+。

```sh
npm ci
npm run dev
```

在浏览器打开终端显示的地址。运行 `npm test` 执行计算测试。运行 `npm run build` 会检查类型并生成 `dist/`，之后可用 `npm run preview` 检查构建产物。

安装 Google Chrome 后可以用 Playwright 运行浏览器回归。第一条命令检查本地 `dist/`，第二条检查已发布页面。测试使用独立浏览器上下文和模拟定位。

```sh
npm run test:browser
npm run test:browser -- https://gitbaghero.github.io/altair-meridian/
```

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

### 传统星官数据

`src/data/traditional.json` 沿用 CC BY-SA 4.0。星官、星名及星区采用上文锁定的 Stellarium 中国传统星空版本，原作者为 Karrie Berglund 和 Sun Shuwei。可对照[香港太空馆星区、星官及星名表](https://hk.space.museum/tc/web/spm/resources/teachers-corner/constellations-and-myths/glossary-of-chinese-star-regions-asterisms-and-star-names.html)。不同历史星表的名称和范围有差异，本项目保留该版数据的分类。

脚本读取上文的 HYG v4.1、传统星空 JSON、归属说明和 OpenNGC 主表，在已有 `sky.json` 基础上生成。按 HIP 合并星点，保留 1,399 颗成员恒星的星名，其中补入 207 颗。积尸（鬼宿）、鱼和神宫分别对应 M44、M7 和 NGC 6231。三台、西咸、羽林军各有一个 HIP 未在 HYG 中找到，海山另有一个 Gaia 标识无法按 HIP 匹配。这四处保留缺失记录，连线在缺口处中断。

```sh
python3 scripts/build-traditional.py hygdata_v41.csv chinese.json chinese.md NGC.csv
```

### 梅西耶目录

用上文锁定的 OpenNGC 主表和补表执行 `python3 scripts/build-messier.py NGC.csv addendum.csv`。生成的 `src/data/messier.json` 沿用 CC BY-SA 4.0。采用 J2000 坐标、V 波段星等和简化的显示分类。未列星等时保留空值。M24、M40、M73 归入「其他」。OpenNGC 补表将 M102 视作 M101 的重复项，本项目参考 [NASA 哈勃梅西耶目录](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-102/) 单列天龙座纺锤星系，采用 NGC 5866 的位置和星等，并注明辨认有争议。

### 扩展星表和星色

用上文的 HYG v4.1 运行 `python3 scripts/build-faint.py hygdata_v41.csv` 生成 `src/data/faint.json`（CC BY-SA 4.0）。按 HIP 去重后补入 5,850 颗恒星。8,914 颗恒星中有 8,911 颗提供 B−V，缺测采用中性色。色彩仅用于区分色指数范围。银河示意带按 Astronomy Engine 的银道与 J2000 坐标转换绘制，范围为银纬 ±12°，不表示真实亮度或尘埃分布。
