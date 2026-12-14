# 拾题 · MiniMax 直连版

网站后端直接调用 [MiniMax 中国区 Responses API](https://platform.minimaxi.com/docs/api-reference/responses-create)，使用 https://api.minimax.cn/v1/responses 和支持图像的 MiniMax-M4。无需 Dot 或第三方程序轮询。原 /api/worker/* 接口停用并返回 410，原有任务临时链接失效。用户登录后依然可以查看自己的历史试卷、照片、分析报告和 PDF。

## 原题与错因分析

- 使用减号、加号或还原调整原题和巩固 PDF 的预览比例，范围 50% 到 400%。双击原题图片可在 100% 与 200% 间切换。切页保留比例。
- 新分析分别显示错误分类、具体错误、本质原因和解析。升级时为旧题增加空的 rootCause 字段，保留现有分类和原因，不重新发送历史试卷。
- 统计中的分类支持多选，匹配任一选项即可。所选错题占比以当前学科、年级和日期范围内的全部错题为基数。选择“全部”恢复整体正确率等指标。

## 在已部署的腾讯云服务器上升级

适用于原拾题脚本安装的 Ubuntu x86_64 Lighthouse 124.220.190.67。先停止旧的任务领取程序。准备 MiniMax 中国区开放平台的有效 API Key，确认账户有模型权限和余额。请勿将密钥发送到聊天、截图、网页或 Git。

1. Mac 用户解压 shiti-review-mac.zip，在解压目录打开终端，运行 `bash upgrade-mac.sh`。若使用 PEM 私钥，运行 `bash upgrade-mac.sh "/绝对路径/私钥.pem"`。首次连接须核对腾讯云控制台的 SSH 主机指纹。也可直接上传 shiti-minimax.tar.gz 到腾讯云服务器的空目录，进入该目录运行 `tar xzf shiti-minimax.tar.gz && sudo bash shiti/upgrade.sh`。
2. 首次升级按提示在服务器终端粘贴 MiniMax 密钥，输入不会回显。脚本将它存为仅 root 可读的 /etc/shiti/minimax.env（权限 600），systemd 使用 EnvironmentFile 注入 API_KEY。已有该文件则沿用。应用仅从 process.env.API_KEY 读取密钥。要更换密钥，在服务器执行 `sudo bash /opt/shiti/configure-minimax.sh && sudo systemctl restart shiti`。
3. 更新前备份旧程序、原代理配置和数据库至 /var/backups/shiti-minimax.*，保留账号与已完成数据。脚本将安装 fonts-noto-cjk（若缺少），保留 HTTP 和 HTTPS，短暂停服并自检。自检失败时尝试恢复旧程序和代理配置，数据库快照留作人工恢复。首次切换时旧的待处理及处理中任务会显示为失败，由用户确认后重新提交，避免自动将历史照片发送至 MiniMax。
4. 使用 `curl https://124.220.190.67/api/health` 检查。预期返回 `{"ok":true,"processing":"minimax","configured":true}`。configured 表示进程已加载非空密钥；验证权限和额度需要实际提交一张脱敏的已作答试卷。检查报告并按错题知识点生成一份练习，下载 PDF 确认答案页。
5. 公网登录和上传请使用 HTTPS。HTTP 为明文传输，实时摄像头也可能不可用。建议仅向可信来源开放 80 端口。查看运行情况可用 `sudo systemctl status shiti --no-pager`。不要公开服务器环境变量或密钥文件。

## 本地开发

环境为 Node.js 24 和 Linux，需安装 fonts-noto-cjk（/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc）。用 npm ci 安装依赖。可在 Bash 中执行以下命令，密钥不会出现在历史命令文本中。

```bash
read -rs -p "MiniMax API Key " API_KEY
export API_KEY
npm start
```

默认端口为 3000，数据目录为 data，可通过 PORT、DATA_DIR 设置。首次初始化的 admin 密码见 data/ADMIN_PASSWORD。可通过 MINIMAX_MODEL 更换同一接口支持的多模态模型，需支持 medium 推理档位。npm test 使用模拟接口和临时数据库，不会发起付费调用。

## 处理流程与限制

- 可仅拍一道题或任意页面，无需上传整卷。题干或作答不清的题跳过，正确率只按已批改题目计算。升级前因缺页失败的记录可在详情中点“重新提交”，沿用原照片。上传 1 到 12 张试卷照片，每张不超过 12 MiB。请先遮挡姓名、学号等信息。原图保存在本地数据库，后端旋转和压缩后连同年级、学科、页码发给 MiniMax。返回的 JSON 需通过结构、页码、题型、知识点和错因校验后才能入库。系统根据逐题判定计算正确率。AI 判断可能出错，请核对原卷。
- 巩固按北京时间分析日期、学科、年级、知识点和错误分类筛选。每批最多生成 10 道新题，从匹配的错题中选取最多 24 道题的结构化信息，不重复发送照片。一次最多 100 题，后端生成 A4 中文 PDF，答案与解析独立分页。
- 运行单个服务实例，顺序执行任务。每账号最多 5 个未完成任务。模型响应采用流式接收，仅保存完成后的结果。单次请求默认限时 600 秒，连接或上游网关可能更早超时。可在 /etc/shiti/minimax.env 中另起一行设置 MINIMAX_TIMEOUT_MS=600000（1000 至 1800000 毫秒），然后执行 sudo systemctl restart shiti。使用 sudo journalctl -u shiti --no-pager -n 50 查看任务编号、网络错误码、阶段和耗时。失败后查看详情并手动重试。多批次和重试均可能产生费用。401 检查 API_KEY，403 检查账号与地区权限，404 检查模型，429 检查限额。没有密钥时仍可查看历史数据，提交和重试返回 503。
