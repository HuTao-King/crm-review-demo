# Review Desk｜评价审核工作台

两位审核员同时打开一条评价。A 先通过，B 随后在旧页面点驳回。系统保留 A 的决定，提示 B 记录已被处理，并显示最新结果。

**[看冲突提示](docs/conflict.png)** ｜ [演示录屏](docs/demo.webm) ｜ [参与记录](docs/participations.png) ｜ [一分钟复现](#一分钟演示)

用 Next.js、TypeScript、FastAPI 和 PostgreSQL 实现。你可以筛选模拟评价，打开参与记录，再用两个标签页验证并发提交。

![评价审核队列](docs/queue.png)

## 启动

安装并启动 Docker，运行：

```bash
docker compose up --build -d
```

打开 <http://127.0.0.1:13868>。数据库首次启动时会导入模拟数据。重新启动服务后，已保存的审核结果仍可查看。

## 一分钟演示

1. 在工作台筛选「待审核」，搜索「林小晴」。
2. 点击「3 次」。新标签页打开用户参与历史，原筛选页还在。
3. 复制列表页到第二个标签页。两边分别选择「审核员 A」和「审核员 B」，打开同一条记录。
4. 在第一个标签页提交通过。在第二个标签页提交驳回。第二个标签页会提示记录已被处理，并加载最新状态。
5. 刷新列表，看到第一位审核员保存的结果。打开参与记录可看到审核人和时间。

## 验证并发提交

用一条尚未审核的模拟记录运行下面的命令。该记录会被审核一次。

```bash
python3 scripts/check-conflict.py 1047
```

## 为什么重复提交不会覆盖结果

每条记录有一个版本号。提交时，FastAPI 使用一条带条件的 PostgreSQL `UPDATE`，只更新仍是「待审核」且版本号一致的记录。审核结果和操作人写在同一个数据库事务里。后到的请求无法更新同一旧版本，接口返回 HTTP 409，前端提示并重新加载。

| 路径 | 作用 |
| --- | --- |
| `frontend/app` | 审核队列、审核弹窗、参与历史 |
| `backend/main.py` | 审核 API 与并发控制 |
| `backend/init.sql` | 表结构和模拟数据 |
| `compose.yaml` | 本机启动 |

审核员选择器用于复现两人操作。演示没有登录或权限系统。容器的网页端口只绑定本机。需要重新演示时，可选另一条待审核记录，也可用独立的 Compose 项目名和端口启动全新的数据卷。

```bash
REVIEW_DEMO_PORT=13869 docker compose -p review-desk-fresh up --build -d
```

## 这条规则怎样做回归测试？

[Codex PR Check 的对照报告](https://github.com/HuTao-King/codex-pr-check/blob/main/examples/result.md) 用独立的模拟代码复现了同一条规则。可以对照查看，为什么一次返回 200 的请求也可能代表测试失败。
