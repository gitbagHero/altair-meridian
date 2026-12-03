# Altair Meridian

面向电脑浏览器的中文活动星图。通过日期圈、时间圈和固定地平窗口，查看指定地点和时间的星空，并比较同一时刻在不同月份能看到的星座。

首版功能、增量进度和验收结果见[开发计划](docs/development-plan.md)。

## 本地运行

需要 Node.js 20.19+（20.x）或 22.12+。

```sh
npm ci
npm run dev
```

在浏览器打开终端显示的地址。运行 `npm test` 执行计算测试。运行 `npm run build` 会检查类型并生成 `dist/`，之后可用 `npm run preview` 检查构建产物。

## 许可

项目代码采用 [MIT 许可证](LICENSE)。`src/sample-stars.json` 从 David Nash 的 HYG v4.1 提取了亮星的 HIP 编号、赤经、赤纬和视星等，并转换为 JSON，沿用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。 [HYG 来源及许可](https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/README.md)
