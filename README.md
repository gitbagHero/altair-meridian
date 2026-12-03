# Altair Meridian

面向电脑浏览器的中文活动星图。通过日期圈、时间圈和固定地平窗口，查看指定地点和时间的星空，并比较同一时刻在不同月份能看到的星座。

当前版本提供可运行的项目骨架。首版功能和验收标准见[开发计划](docs/development-plan.md)。

## 本地运行

需要 Node.js 20.19+（20.x）或 22.12+。

```sh
npm ci
npm run dev
```

在浏览器打开终端显示的地址。运行 `npm run typecheck` 可以单独检查类型。运行 `npm run build` 会检查类型并生成 `dist/`，之后可用 `npm run preview` 检查构建产物。

## 许可

项目代码采用 [MIT 许可证](LICENSE)。首版引入星表、星空文化和城市数据时，会记录各自的版本、来源和许可。
