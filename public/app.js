const $ = (s) => document.querySelector(s),
  main = $("main"),
  dialog = $("dialog");
const icon = (n) => `<i data-lucide="${n}"></i>`,
  icons = () => lucide.createIcons();
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const names = ["错题分析", "错题巩固", "统计分析"],
  tabs = ["files", "book-open-check", "chart-no-axes-combined"];
const grades = "一 二 三 四 五 六 七 八 九"
  .split(" ")
  .map((x) => x + "年级")
  .concat(["高一", "高二", "高三"]);
const subjects =
  "数学 英语 物理 语文 化学 生物 历史 地理 道德与法治 政治 科学 信息技术 其他".split(
    " ",
  );
const styles = [
  ["calculator", "#326ff4", "#eaf1ff"],
  ["languages", "#9260e9", "#f3edff"],
  ["atom", "#00a38b", "#e1f8f4"],
  ["book-open", "#eb8540", "#fff1e6"],
  ["flask-conical", "#ec608d", "#ffecf3"],
];
const state = {
  done: "已完成",
  processing: "处理中",
  pending: "待处理",
  failed: "已失败",
};
const day = (t) =>
  new Date(Date.parse(t) + 28800000).toISOString().slice(0, 10);
const date = (t) =>
  new Date(Date.parse(t) + 28800000)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");
const unique = (a) => [...new Set(a)];
const demo = [
  ["一次函数单元测试卷", 0, 85],
  ["英语期中综合测试卷", 1, 90],
  ["力与运动章节练习", 2, 75],
  ["古诗文阅读专项训练", 3, 80],
  ["勾股定理单元测试卷", 0, 95],
  ["英语语法专项练习", 1, 70],
  ["物理月考试卷", 2, 85],
  ["数学期中测试卷", 0, 80],
  ["语文基础知识练习", 3, 90],
  ["一次函数周末练习", 0, 75],
].map(([title, s, accuracy], i) => {
  let created = new Date(
    Date.UTC(2026, 11, 13 - i * 2, 12 - i, 36 - i * 3),
  ).toISOString();
  const questions = Array.from({ length: 20 }, (_, k) => {
    const n = k + 1,
      correct = k >= 20 - accuracy / 5;
    const [text, answer, point, reason] = [
      i === 4
        ? [
            `直角三角形两直角边长为 ${3 * n} 和 ${4 * n}，斜边长为多少？`,
            `由勾股定理，斜边长为 √(${3 * n}² + ${4 * n}²) = ${5 * n}。`,
            "勾股定理",
            "直接将两条直角边相加，未使用平方和。",
          ]
        : k % 2
          ? [
              `求直线 y = ${n}x − 6 与 y 轴交点。`,
              "令 x = 0，得 y = −6，交点为 (0, −6)。",
              "函数图像",
              "混淆了横轴与纵轴的截距。",
            ]
          : [
              `已知 y = ${n}x + 3，求 x = 2 时的 y 值。`,
              `代入 x = 2，y = ${n} × 2 + 3 = ${n * 2 + 3}。`,
              "一次函数",
              "代入后漏加常数项 3。",
            ],
      [
        `用所给词的正确形式填空。She ____ (read) ${n} pages every day.`,
        "reads。主语 She 是第三人称单数，动词加 s。",
        "一般现在时",
        "忽略主语的人称，使用了动词原形。",
      ],
      [
        `物体在 2 秒内匀速移动了 ${2 * n} 米，求速度。`,
        `v = s / t = ${2 * n} / 2 = ${n} 米/秒。`,
        "速度计算",
        "将路程与时间相乘，应使用除法。",
      ],
      [
        ["“学而时习之”中的“时”是什么意思？", "按时。"],
        ["“不亦说乎”中的“说”是什么意思？", "同“悦”，愉快。"],
        ["“人不知而不愠”中的“愠”是什么意思？", "生气，恼怒。"],
      ][k % 3].concat(["文言实词", "未结合上下文辨析古义。"]),
    ][s];
    return {
      num: n,
      page: Math.floor(k / 5) + 1,
      type: s === 2 ? "应用题" : "填空题",
      text,
      solution: answer,
      points: [point],
      correct,
      category: correct ? "" : k % 2 ? "概念混淆" : "解题方法错误",
      reason: correct ? "" : reason,
      reflection: correct
        ? null
        : {
            habit: "核对“" + point + "”的适用条件，圈出题目要求。",
            mindset: "当时是按题意逐步判断，还是凭熟悉的题型直接作答？",
            attitude: "遮住解析独立重做，再解释修改依据。",
          },
      rootCause: correct
        ? ""
        : {
            勾股定理:
              "把边长关系当成了加法关系。先标出斜边，再核对平方和是否相等。",
            函数图像:
              "没有把坐标轴和坐标为零的条件联系起来。在 y 轴上任取一点，检查它的横坐标。",
            一次函数:
              "只计算了随 x 变化的部分。代入后逐项核对原式，常数项也要保留。",
            一般现在时:
              "没有根据主语确定谓语形式。圈出主语和时间词，再检查是否需要第三人称单数形式。",
            速度计算:
              "忽略了速度表示单位时间内的路程。检查运算后的单位是否为米每秒。",
            文言实词:
              "可能直接套用了现代词义。将候选词义代入原句，核对上下文是否通顺。",
          }[point],
    };
  });
  return {
    id: i + 1,
    title,
    subject: subjects[s],
    grade: "八年级",
    accuracy,
    created,
    analyzed: created,
    questions,
    photos: [],
    kind: "analysis",
    status: "done",
    report: `本次共 20 题，答错 ${20 - accuracy / 5} 题。建议重点复习${unique(questions.filter((q) => !q.correct).flatMap((q) => q.points)).join("、")}，并独立重做错题。`,
  };
});
let user,
  jobs = [],
  tab = 0,
  page = 1,
  filters = {},
  timer,
  selected;
async function api(url, data, method = data ? "POST" : "GET") {
  const form = data instanceof FormData;
  const r = await fetch("/api/" + url, {
    method,
    signal:
      !data && typeof AbortSignal.timeout === "function"
        ? AbortSignal.timeout(20000)
        : undefined,
    headers: {
      "X-App": "study",
      ...(!form && { "Content-Type": "application/json" }),
    },
    body: form ? data : JSON.stringify(data),
  });
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "请求失败");
  return result;
}
function toast(s) {
  $("#toast").textContent = s;
  $("#toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").hidden = true), 3000);
}
function modal(title, html, wide = false) {
  dialog.className = wide ? "wide" : "";
  dialog.innerHTML = `<div class="between"><h2>${esc(title)}</h2><button data-a="close" aria-label="关闭">${icon("x")}</button></div>${html}`;
  icons();
  dialog.showModal();
}
const select = (name, items, label, value) =>
  `<select name="${name}" aria-label="${label || name}">${label ? `<option value="">${label}</option>` : ""}${items.map((x) => `<option ${value === x ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
const pair = (a, b) => `<div class="pair">${a + b}</div>`;
const fields = (uploading = false) =>
  pair(
    "<label>学科" +
      select(
        "subject",
        subjects,
        uploading ? "根据照片自动识别" : "",
        uploading ? "" : filters.subject,
      ) +
      "</label>",
    "<label>年级" +
      select(
        "grade",
        grades,
        "",
        uploading ? "高一" : filters.grade || "高一",
      ) +
      "</label>",
  );
const dates = () =>
  ["from", "to"].map(
    (n, i) =>
      `<label>${["开始日期", "结束日期"][i]}<input type="date" name="${n}" value="${filters[n] || ""}"></label>`,
  );
function form(title, html, button, submit) {
  modal(
    title,
    `<form>${html}<div class="error" role="alert"></div><button type="submit" class="primary">${button}</button></form>`,
  );
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const el = e.currentTarget,
      btn = el.querySelector(".primary");
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      await submit(new FormData(el));
      if (el.isConnected) dialog.close();
    } catch (err) {
      el.querySelector(".error").textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  };
}
function login(create = false) {
  form(
    create ? "创建新用户" : "登录拾题",
    `${create ? "" : '<p class="muted">当前为示例数据，登录后可使用个人错题本。</p>'}<label>账号<input name="name" autocomplete="username" required maxlength="40" placeholder="请输入账号"></label><label>密码<input type="password" name="password" required minlength="8" maxlength="128" autocomplete="${create ? "new" : "current"}-password" placeholder="至少 8 位"></label>`,
    create ? "创建用户" : "登录",
    async (f) => {
      const r = await api(create ? "users" : "login", Object.fromEntries(f));
      if (create) return toast("用户已创建");
      user = r;
      await refresh();
      render(tab);
    },
  );
}
function sendPhotos(data, button, cancel) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/jobs");
    xhr.setRequestHeader("X-App", "study");
    xhr.responseType = "json";
    xhr.timeout = 300000;
    const uncertain = "未确认提交结果，请检查分析记录，或在本窗口重试。";
    let timer,
      receiptTimer,
      finished = false;
    async function lookup() {
      const controller = new AbortController();
      const limit = setTimeout(() => controller.abort(), 4500);
      try {
        const response = await fetch(
          "/api/submissions/" + data.get("requestId"),
          { signal: controller.signal, cache: "no-store" },
        );
        if (response.ok) {
          const receipt = await response.json();
          if (receipt?.job && receipt.id === receipt.job.id) return receipt;
        }
      } catch {
      } finally {
        clearTimeout(limit);
      }
    }
    async function confirmUpload() {
      const receipt = await lookup();
      if (finished) return;
      if (receipt) {
        resolve(receipt);
        xhr.abort();
      } else receiptTimer = setTimeout(confirmUpload, 5000);
    }
    receiptTimer = setTimeout(confirmUpload, 5000);
    function progress(text) {
      button.textContent = text;
      clearTimeout(timer);
      timer = setTimeout(() => xhr.abort(), 30000);
    }
    xhr.upload.onprogress = (e) =>
      progress(
        e.lengthComputable
          ? "正在上传 " + Math.floor((e.loaded * 100) / e.total) + "%"
          : "正在上传照片…",
      );
    xhr.upload.onload = () => progress("上传完成，正在确认任务…");
    xhr.onerror = () => recover("网络连接失败。");
    xhr.onabort = () => reject(Error("上传已取消或长时间无响应。" + uncertain));
    xhr.ontimeout = () => recover("上传超时。");
    xhr.onloadend = () => {
      finished = true;
      clearTimeout(timer);
      clearTimeout(receiptTimer);
    };
    async function recover(message) {
      button.textContent = "正在核对提交记录…";
      const receipt = await lookup();
      if (receipt) resolve(receipt);
      else reject(Error(message + uncertain));
    }
    xhr.onload = () => {
      const result = xhr.response;
      if (xhr.status >= 200 && xhr.status < 300 && Number.isInteger(result?.id))
        return resolve(result);
      if (xhr.status >= 500 || xhr.status === 0)
        return recover("服务器响应异常（HTTP " + xhr.status + "）。");
      const hints = {
        401: "登录已过期，请重新登录。",
        413: "上传文件过大，请减少照片数量或压缩图片。",
        429: "请等待已有任务完成后再提交。",
      };
      reject(
        Error(
          result?.error ||
            hints[xhr.status] ||
            "服务器响应异常（HTTP " + xhr.status + "）。" + uncertain,
        ),
      );
    };
    cancel.onclick = () => xhr.abort();
    progress("正在上传照片…");
    try {
      xhr.send(data);
    } catch (e) {
      clearTimeout(timer);
      clearTimeout(receiptTimer);
      reject(e);
    }
  });
}
function upload(list = []) {
  if (!user) return login();
  const files = [];
  form(
    "上传试题",
    `<label>试卷名称<input name="title" maxlength="200" required placeholder="请输入试卷名称"></label>${fields(true)}<div class="between">试题照片<small id="photoCount" aria-live="polite"></small></div>
    <input id="picker" hidden type="file" multiple accept="image/jpeg,image/png,image/webp">
    <div class="pair photo-actions">
    <button type="button" class="outline" id="choose">${icon("images")}选择照片</button>
    <button type="button" class="outline" id="camera">${icon("camera")}拍照</button></div>
    <div id="cameraView" hidden><video muted autoplay playsinline></video><div class="pair">
    <button type="button" class="outline" id="shutter" disabled>拍一张</button>
    <button type="button" class="outline" id="finish">结束拍摄</button></div></div>
    <small>提交后自动识别学科，也可手动选择。请将不同学科分开提交。单题、部分页面或整卷均可。每张限 12 MB，支持 JPG、PNG 和 WebP。提交后照片将发送至 GPTsAPI 分析，请先遮挡姓名、学号等个人信息。</small><div id="files"></div><button id="cancelUpload" type="button" hidden>取消上传</button>`,
    "提交 AI 分析",
    async (f) => {
      if (!files.length) throw Error("请选择试题照片");
      f.set("kind", "analysis");
      files.forEach((x) => f.append("photos", x));
      stopCamera();
      error.textContent = "";
      const signature = JSON.stringify([
        f.get("title"),
        f.get("subject"),
        f.get("grade"),
        urls,
      ]);
      if (signature !== lastSignature) {
        requestId = Array.from(
          crypto.getRandomValues(new Uint8Array(16)),
          (n) => n.toString(16).padStart(2, "0"),
        ).join("");
        lastSignature = signature;
      }
      f.set("requestId", requestId);
      const cancel = $("#cancelUpload"),
        close = dialog.querySelector("[data-a=close]");
      const controls = [
        ...submit.form.querySelectorAll("input,select,button:enabled"),
        close,
      ].filter((x) => x !== cancel);
      controls.forEach((c) => (c.disabled = true));
      submit.classList.add("uploading");
      submit.setAttribute("aria-live", "polite");
      cancel.hidden = false;
      dialog.oncancel = (e) => e.preventDefault();
      let result;
      try {
        result = await sendPhotos(f, submit, cancel);
      } finally {
        dialog.oncancel = null;
        controls.forEach((c) => (c.disabled = false));
        submit.classList.remove("uploading");
        cancel.hidden = true;
        cancel.onclick = null;
        submit.textContent = "提交 AI 分析";
      }
      refreshVersion++;
      if (result.job)
        jobs = [result.job, ...jobs.filter((j) => j.id !== result.id)];
      render(0);
      toast("已收到分析任务 #" + result.id);
      if (!result.job)
        refresh()
          .then(list)
          .catch(() => toast("任务已提交，请刷新页面查看。"));
    },
  );
  let lastSignature, requestId;
  const picker = $("#picker"),
    camera = $("#camera"),
    preview = $("#cameraView"),
    video = preview.querySelector("video"),
    shutter = $("#shutter"),
    error = $("form .error"),
    strip = $("#files"),
    submit = $("form .primary");
  const urls = [];
  function stopCamera() {
    video.srcObject?.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
    preview.hidden = true;
    shutter.disabled = true;
  }
  dialog.addEventListener(
    "close",
    () => {
      stopCamera();
      urls.forEach((url) => URL.revokeObjectURL(url));
      files.length = 0;
    },
    { once: true },
  );
  function update() {
    $("#photoCount").textContent = files.length + " / 12 张";
    camera.disabled = $("#choose").disabled = files.length >= 12;
    if (files.length >= 12) stopCamera();
    strip.innerHTML = urls
      .map(
        (url, i) =>
          `<div><img src="${url}" alt="第 ${i + 1} 页"><span>${i + 1}</span><button type="button" aria-label="移除第 ${i + 1} 页">×</button></div>`,
      )
      .join("");
    strip.querySelectorAll("button").forEach(
      (b, i) =>
        (b.onclick = () => {
          files.splice(i, 1);
          URL.revokeObjectURL(urls.splice(i, 1)[0]);
          error.textContent = "";
          update();
        }),
    );
  }
  function add(items) {
    error.textContent = "";
    for (const file of items) {
      if (files.length === 12) {
        error.textContent = "最多上传 12 张，超出部分未添加";
        break;
      }
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        !file.size ||
        file.size > 12 * 1024 * 1024
      ) {
        error.textContent =
          "部分照片未添加，请选择不超过 12 MB 的 JPG、PNG 或 WebP 图片";
        continue;
      }
      files.push(file);
      urls.push(URL.createObjectURL(file));
    }
    update();
    strip.scrollLeft = strip.scrollWidth;
    if (files.length && !$("input[name=title]").value)
      $("input[name=title]").value = files[0].name.replace(/\.[^.]*$/, "");
  }
  add(list);
  $("#choose").onclick = () => picker.click();
  picker.onchange = () => {
    add(picker.files);
    picker.value = "";
  };
  const native = document.createElement("input");
  native.type = "file";
  native.accept = "image/*";
  native.setAttribute("capture", "environment");
  native.onchange = () => {
    add(native.files);
    native.value = "";
  };
  camera.onclick = async () => {
    if (video.srcObject) return stopCamera();
    if (navigator.maxTouchPoints && "capture" in native) return native.click();
    if (!navigator.mediaDevices?.getUserMedia) return native.click();
    error.textContent = "";
    camera.disabled = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 2560 },
          height: { ideal: 1920 },
        },
      });
      if (
        submit.disabled ||
        !dialog.open ||
        !video.isConnected ||
        files.length >= 12
      ) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      video.srcObject = stream;
      preview.hidden = false;
      video.onloadeddata = () => {
        shutter.disabled = false;
        preview.scrollIntoView({ block: "nearest" });
      };
      await video.play();
    } catch {
      stopCamera();
      error.textContent =
        "无法打开摄像头，请检查设备和相机权限，或选择已有照片。";
    } finally {
      camera.disabled = files.length >= 12;
    }
  };
  $("#finish").onclick = stopCamera;
  shutter.onclick = async () => {
    shutter.disabled = submit.disabled = true;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d").drawImage(video, 0, 0);
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.93),
      );
      if (!blob) throw Error();
      if (dialog.open && video.isConnected)
        add([
          new File(
            [blob],
            "试题照片 " +
              date(new Date()).replace(":", "时") +
              "分-" +
              (files.length + 1) +
              ".jpg",
            {
              type: "image/jpeg",
            },
          ),
        ]);
    } catch {
      error.textContent = "拍摄失败，请重试";
    } finally {
      shutter.disabled = !video.srcObject;
      submit.disabled = false;
    }
  };
}
function analyses(f) {
  return jobs.filter(
    (j) =>
      j.kind === "analysis" &&
      j.status === "done" &&
      (!f.subject || f.subject === j.subject) &&
      (!f.grade || f.grade === j.grade) &&
      (!f.from || f.from <= day(j.analyzed)) &&
      (!f.to || f.to >= day(j.analyzed)),
  );
}
function practice() {
  form(
    "创建巩固试卷",
    `<label>试卷名称<input required name="title" maxlength="200" value="错题专项巩固练习"></label>${fields()}<small>按原试卷分析日期筛选，可留空。匹配的错题解析将发送至 GPTsAPI 出题，参考答案附在试卷末尾。</small>${pair(...dates())}<div id="conditions"></div><label>出题数量<input required type="number" name="count" min="1" max="100" value="10"></label><p id="matches" class="muted"></p>`,
    user ? "提交 AI 出题请求" : "登录后提交",
    async (f) => {
      if (!user) {
        setTimeout(() => login(), 0);
        return;
      }
      await api("jobs", { kind: "practice", ...Object.fromEntries(f) });
      await refresh();
      render(1);
      toast("已加入 AI 出题队列");
    },
  );
  function update() {
    let f = Object.fromEntries(new FormData($("form")));
    let qs = analyses(f).flatMap((j) => j.questions.filter((q) => !q.correct));
    $("#conditions").innerHTML = pair(
      "<label>知识点" +
        select(
          "point",
          unique(qs.flatMap((q) => q.points)),
          "全部知识点",
          f.point,
        ) +
        "</label>",
      "<label>错误分类" +
        select(
          "category",
          unique(qs.map((q) => q.category)),
          "全部错误分类",
          f.category,
        ) +
        "</label>",
    );
    f = Object.fromEntries(new FormData($("form")));
    const n = qs.filter(
      (q) =>
        (!f.point || q.points.includes(f.point)) &&
        (!f.category || q.category === f.category),
    ).length;
    $("#matches").textContent = "匹配到 " + n + " 道错题";
  }
  $("form").onchange = update;
  update();
}
function render(t) {
  tab = t;
  filters = {};
  page = 1;
  $("#bar").innerHTML =
    `<div class="brand"><svg viewBox="0 0 40 40" fill="none"><rect x="1" y="1" width="38" height="38" rx="11" fill="#316afa"/><path d="M8 11Q14 10 19 14V31Q14 27 8 28M32 11Q26 10 21 14V31Q26 27 32 28" fill="white"/><path d="M13 19L18 23L27 14" stroke="#316afa" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>拾题</div><nav>${names.map((x, i) => `<button class="${tab === i ? "active" : ""}" data-a="nav" data-id="${i}">${icon(tabs[i]) + x}</button>`).join("")}</nav><button class="identity" data-a="${user ? "menu" : "login"}"><span class="avatar">${user ? esc(user.name[0]) : icon("user-round")}</span>${user ? esc(user.name.slice(0, 12)) : "登录账号"}${icon("chevron-down")}</button><div class="menu" hidden>${user?.admin ? '<button data-a="create">创建新用户</button>' : ""}<button data-a="logout">退出登录</button></div>`;
  const hero = tab
    ? [
        "按薄弱知识点，定制巩固练习",
        "组合筛选分析日期、知识点和错误分类，生成专属试卷",
        "创建巩固试卷",
        "plus",
      ]
    : [
        "上传试题，获取分析报告",
        "支持拍照、选择或拖入多张试题照片",
        "上传试题",
        "upload",
      ];
  main.innerHTML = `<h1>${names[tab]}</h1>${tab === 2 ? "" : `<section class="hero"><h2>${hero[0]}</h2><p>${hero[1]}</p><button class="primary" data-a="${tab ? "practice" : "upload"}">${icon(hero[3]) + hero[2]}</button></section>`}
 <div class="toolbar"><div class="flex"><h2>${["分析记录", "巩固记录", "学习概览"][tab]}</h2><span class="count"></span></div>
 <div class="filters">${tab !== 2 ? `<div class="search">${icon("search")}<input type="search" name="search" placeholder="搜索试卷名称"></div>` : ""}${select("subject", subjects, "全部学科") + select("grade", grades, "全部年级")}${tab === 2 ? dates().join("") + '<button data-a="reset">重置</button>' : ""}</div></div><div id="content"></div>`;
  $(".filters").oninput = (e) => {
    filters[e.target.name] = e.target.value;
    page = 1;
    list();
  };
  if (!tab) {
    const h = $(".hero");
    h.ondragover = (e) => {
      e.preventDefault();
      h.classList.add("drag");
    };
    h.ondragleave = () => h.classList.remove("drag");
    h.ondrop = (e) => {
      e.preventDefault();
      h.classList.remove("drag");
      upload(e.dataTransfer.files);
    };
  }
  list();
}
const status = (j) =>
  `<span class="status ${j.status}">${state[j.status]}</span>`;
function row(j) {
  const [ic, c, bg] = styles[subjects.indexOf(j.subject)] || [
    "file-text",
    "#326afa",
    "#edf3ff",
  ];
  const done = j.status === "done",
    open = `data-a="view" data-id="${j.id}"`;
  return `<tr><td><button class="rowtitle" ${open}><span class="tile" style="background:${bg};color:${c}">${icon(ic)}</span>${esc(j.title)}</button></td><td>${esc(j.subject)}</td><td>${esc(j.grade)}</td><td>${date(j.created)}</td><td>${tab ? j.details.count + " 题" : done ? `<div class="meter"><div class="track"><div style="width:${j.accuracy}%;background:${j.accuracy >= 90 ? "#21bc95" : j.accuracy < 80 ? "#ffa84a" : "#4c83ff"}"></div></div>${j.accuracy}%</div>` : "—"}</td><td>${status(j)}</td><td><div class="rowActions"><button class="action" ${open}>${done ? (tab ? "查看试卷" : "查看报告") : "查看详情"}${icon("chevron-right")}</button>${user && !tab ? `<button class="removeRecord" data-a="remove" data-id="${j.id}" aria-label="删除分析记录 ${esc(j.title)}">删除</button>` : ""}</div></td></tr>`;
}
function list() {
  if (tab === 2) return stats();
  let rows = jobs.filter(
    (j) =>
      j.kind === (tab ? "practice" : "analysis") &&
      (!filters.subject || filters.subject === j.subject) &&
      (!filters.grade || filters.grade === j.grade) &&
      j.title
        .toLowerCase()
        .includes(filters.search?.trim().toLowerCase() || ""),
  );
  $(".count").textContent = rows.length;
  const n = Math.ceil(rows.length / 6);
  page = Math.max(1, Math.min(n, page));
  $("#content").innerHTML = `<section class="card">${
    rows.length
      ? `<table><thead><tr>${["试卷名称", "学科", "年级", tab ? "创建时间" : "上传时间", tab ? "题目数量" : "正确率", tab ? "出题状态" : "分析状态", "操作"].map((x) => "<th>" + x + "</th>").join("")}</tr></thead><tbody>${rows
          .slice((page - 1) * 6, page * 6)
          .map(row)
          .join(
            "",
          )}</tbody></table>${n > 1 ? `<div class="pages">共 ${rows.length} 条 ${[page - 1, ...Array.from({ length: n }, (_, i) => i + 1).filter((x) => Math.abs(page - x) <= 2), page + 1].map((x, i, a) => `<button data-a="page" class="${x === page ? "active" : ""}" data-id="${x}" ${x < 1 || x > n ? "disabled" : ""}>${i === 0 ? icon("chevron-left") : i === a.length - 1 ? icon("chevron-right") : x}</button>`).join("")}</div>` : ""}`
      : `<div class="empty">${Object.values(filters).some(Boolean) ? "没有符合条件的记录" : tab ? "暂无巩固试卷" : "暂无分析记录"}</div>`
  }</section>${user ? "" : '<p class="muted" style="margin-top:12px">当前展示示例数据，登录后查看个人记录。</p>'}`;
  icons();
}
function stats() {
  const a = analyses(filters),
    chosen = filters.categories || [],
    active = chosen.length > 0,
    all = a.flatMap((j) =>
      j.questions.map((q) => ({
        ...q,
        subject: j.subject,
        grade: j.grade,
        jobId: j.id,
        month: day(j.analyzed).slice(0, 7),
      })),
    ),
    mistakes = all.filter((q) => !q.correct),
    categories = unique([...mistakes.map((q) => q.category), ...chosen]),
    qs = active ? mistakes.filter((q) => chosen.includes(q.category)) : all,
    bad = active ? qs : mistakes;
  const summary = active
    ? [
        ["涉及试卷", unique(qs.map((q) => q.jobId)).length],
        ["匹配错题", qs.length],
        ["涉及知识点", unique(qs.flatMap((q) => q.points)).length],
        [
          "占全部错题",
          mistakes.length
            ? Math.round((qs.length * 1000) / mistakes.length) / 10 + "%"
            : "—",
        ],
      ]
    : null;
  $(".count").textContent = user ? "已完成" : "示例数据";
  const dims = {
    知识点: "points",
    错误分类: "category",
    题型: "type",
    学科: "subject",
    年级: "grade",
    分析月份: "month",
  };
  const key = dims[filters.dim || "知识点"],
    metric =
      active || key === "category" ? "错题数" : filters.metric || "错题数";
  const groups = new Map();
  for (const q of qs) {
    if (key === "category" && q.correct) continue;
    for (const k of [q[key]].flat()) {
      let g = groups.get(k) || { total: 0, bad: 0 };
      g.total++;
      if (!q.correct) g.bad++;
      groups.set(k, g);
    }
  }
  const rate = (n, t) => Math.round((1000 * (t - n)) / t) / 10;
  const vals = [...groups].map(([x, g]) => [
    x,
    metric === "正确率"
      ? rate(g.bad, g.total)
      : metric === "总题数"
        ? g.total
        : g.bad,
  ]);
  vals.sort((a, b) =>
    key === "month" ? a[0].localeCompare(b[0]) : b[1] - a[1],
  );
  const max = metric === "正确率" ? 100 : Math.max(...vals.map((x) => x[1]), 1);
  $("#content").innerHTML =
    `<div class="categories" role="group" aria-label="错误分类"><b>错误分类</b><small>可多选</small>
<button aria-pressed="${!active}">全部</button>${categories.map((c) => `<button aria-pressed="${chosen.includes(c)}">${esc(c)}</button>`).join("")}</div>
<div class="metrics">${(
      summary || [
        ["分析试卷", a.length],
        ["总题数", qs.length],
        ["错题数", bad.length],
        ["整体正确率", qs.length ? rate(bad.length, qs.length) + "%" : "—"],
      ]
    )
      .map(
        ([label, value]) =>
          `<div class="box"><span class="muted">${label}</span><strong>${value}</strong></div>`,
      )
      .join(
        "",
      )}</div><div class="box"><div class="toolbar" style="margin:0 0 20px"><h3>分布统计</h3><div class="filters">${select("dim", Object.keys(dims), "", filters.dim)}${select("metric", active || key === "category" ? ["错题数"] : ["错题数", "正确率", "总题数"], "", metric)}</div></div>${vals.map(([x, v]) => `<div class="bars"><span>${esc(x)}</span><div class="track"><div style="width:${(v / max) * 100}%"></div></div><b>${v}${metric === "正确率" ? "%" : " 题"}</b></div>`).join("") || '<p class="empty">暂无符合条件的数据</p>'}<small>${active ? "匹配任一所选分类的错题均计入，占比以当前学科、年级和日期范围内全部错题为基数。" : "仅统计已批改题目，按分析日期筛选。"}跨知识点的题目在每个相关知识点中各计一次。</small></div>`;
  const buttons = document.querySelectorAll(".categories button");
  buttons.forEach(
    (button, index) =>
      (button.onclick = () => {
        const c = categories[index - 1];
        filters.categories =
          index === 0
            ? []
            : chosen.includes(c)
              ? chosen.filter((x) => x !== c)
              : [...chosen, c];
        stats();
        document
          .querySelectorAll(".categories button")
          [index]?.focus({ preventScroll: true });
      }),
  );
  $("#content .filters").onchange = (e) => {
    filters[e.target.name] = e.target.value;
    stats();
  };
  icons();
}
const zoomBar = `<div class="zoomBar" role="group" aria-label="原题缩放">
<button id="minus" aria-label="缩小">−</button><output>100%</output><button id="plus" aria-label="放大">＋</button><button id="restore">还原</button></div>`;
function setupZoom() {
  const pane = $(".viewer");
  let level = 100;
  function scale(next, reset = false) {
    const x = pane.scrollLeft + pane.clientWidth / 2,
      y = pane.scrollTop + pane.clientHeight / 2;
    const ratio = next / level;
    level = next;
    pane.style.setProperty("--size", level + "%");
    const frame = pane.querySelector("iframe");
    if (frame) frame.style.transform = "scale(" + level / 100 + ")";
    $(".zoomBar output").textContent = level + "%";
    $("#minus").disabled = level <= 50;
    $("#plus").disabled = level >= 400;
    pane.scrollTo(
      reset ? 0 : x * ratio - pane.clientWidth / 2,
      reset ? 0 : y * ratio - pane.clientHeight / 2,
    );
  }
  $("#minus").onclick = () => scale(level - 25);
  $("#plus").onclick = () => scale(level + 25);
  $("#restore").onclick = () => scale(100, true);
  pane.ondblclick = () => scale(level === 100 ? 200 : 100, true);
}
function view(id) {
  selected = jobs.find((j) => j.id === id);
  const j = selected,
    done = j.status === "done";
  if (!done) {
    modal(
      j.title,
      `<div class="stack"><div>${status(j)}</div><p>${esc(j.error || "AI 正在排队或处理中，完成后自动更新。")}</p>${j.status === "failed" ? '<button class="primary" data-a="retry">重新提交</button>' : ""}${j.status === "failed" && (j.error?.includes("HTTP_504") || j.details?.compact) ? `<button class="primary" data-a="compact">小批量重试</button><small>${j.kind === "analysis" ? "逐张精简批改，跨页题可能被跳过。" : "每批最多生成 3 题。"}重试会重新处理整项任务，可能产生多次调用费用。</small>` : ""}${j.photos.length ? zoomBar + `<div class="viewer">${j.photos.map((x, i) => `<img alt="第 ${i + 1} 页" src="${x}">`).join("")}</div>` : ""}</div>`,
      true,
    );
    if (j.photos.length) setupZoom();
    return;
  }
  if (j.kind === "practice") {
    const url = "/api/files/" + id + "/0";
    modal(
      j.title,
      `<div class="stack"><a class="primary" href="${url}?download=1">下载试卷 PDF</a>${zoomBar}<div class="viewer pdfView"><iframe title="巩固试卷" src="${url}"></iframe></div></div>`,
      true,
    );
    setupZoom();
    return;
  }
  modal(
    j.title,
    `<p class="muted">${esc(j.subject)} · ${esc(j.grade)} · ${date(j.analyzed)} 分析 · 已批改 ${j.questions.length} 题 · 已批改题正确率 ${j.accuracy}%</p><div class="split" style="margin-top:18px"><div><div class="between"><h3>原题</h3><select id="pg" aria-label="原题页码">${Array.from({ length: j.photos.length || 4 }, (_, i) => `<option value="${i + 1}">第 ${i + 1} 页</option>`).join("")}</select></div>${zoomBar}<div class="viewer" style="margin-top:10px"></div></div><div><div class="between"><h3>分析报告</h3><select id="mode"><option>仅看错题</option><option>全部已批改题</option></select></div><div class="report" style="margin-top:10px"></div></div></div>`,
    true,
  );
  function photo(n) {
    $("#pg").value = n;
    $(".viewer").innerHTML = j.photos.length
      ? `<img alt="试卷第 ${n} 页" src="${j.photos[n - 1]}">`
      : `<div class="paper"><h3>${esc(j.title)} · 示例</h3>${j.questions
          .filter((q) => q.page === n)
          .map((q) => `<p>${q.num}. ${esc(q.text)}</p>`)
          .join("")}</div>`;
    $(".viewer").scrollTo(0, 0);
  }
  function report() {
    const qs = j.questions.filter(
      (q) => !q.correct || $("#mode").selectedIndex,
    );
    $(".report").innerHTML =
      esc(j.report) +
      qs
        .map(
          (q) =>
            `<div class="box"><div class="between"><button class="pill" data-p="${q.page}">第 ${q.page} 页 · 查看原题</button>${esc(q.type)}</div><p>${esc(q.points.join("、"))}</p>${q.correct ? "回答正确" : `<div class="cause"><b>错误分类</b> <span>${esc(q.category)}</span><p><b>具体错误</b> ${esc(q.reason)}</p><b>本质原因</b> ${esc(q.rootCause || "历史报告未单独分析本质原因。")}</div>${q.reflection ? `<div class="reflection"><b>学习复盘</b><p><strong>作答习惯</strong> ${esc(q.reflection.habit)}</p><p><strong>心理自查</strong> ${esc(q.reflection.mindset)}</p><p><strong>学习态度</strong> ${esc(q.reflection.attitude)}</p></div>` : ""}`}<b>解析</b> ${esc(q.solution)}</div>`,
        )
        .join("");
    $(".report").onclick = (e) => {
      if (e.target.dataset.p) {
        photo(+e.target.dataset.p);
        if (matchMedia("(max-width: 760px)").matches)
          $("#pg").scrollIntoView({ block: "start" });
      }
    };
  }
  $("#pg").onchange = (e) => photo(+e.target.value);
  $("#mode").onchange = report;
  setupZoom();
  photo(j.questions.find((q) => !q.correct)?.page || 1);
  report();
}
let refreshVersion = 0;
async function refresh() {
  const u = user,
    version = refreshVersion;
  const result = user ? await api("jobs") : demo;
  if (u === user && version === refreshVersion) jobs = result;
}
document.onclick = async (e) => {
  const b = e.target.closest("[data-a]"),
    a = b?.dataset.a,
    id = +b?.dataset.id;
  if (a !== "menu" && $(".menu")) $(".menu").hidden = true;
  try {
    switch (a) {
      case "menu":
        $(".menu").hidden = !$(".menu").hidden;
        break;
      case "close":
        dialog.close();
        break;
      case "nav":
        render(id);
        break;
      case "login":
        login();
        break;
      case "create":
        login(true);
        break;
      case "logout":
        await api("logout", {});
        user = null;
        await refresh();
        render(0);
        break;
      case "page":
        page = id;
        list();
        break;
      case "upload":
        upload();
        break;
      case "practice":
        practice();
        break;
      case "reset":
        render(2);
        break;
      case "remove": {
        const record = jobs.find((j) => j.kind === "analysis" && j.id === id);
        if (!user || !record) return;
        modal(
          "删除分析记录？",
          `<div class="stack"><p>删除《${esc(record.title)}》后，原图、报告和逐题数据将从错题本及统计中移除，无法在页面恢复。已创建的巩固试卷保留。</p>${record.status === "processing" ? "<small>将停止本地分析，已发出的模型请求仍可能计费。</small>" : ""}<div class="error" role="alert"></div><div class="pair"><button class="outline" data-a="close">取消</button><button id="confirmRemove" class="primary">确认删除</button></div></div>`,
        );
        const confirm = $("#confirmRemove");
        confirm.onclick = async () => {
          confirm.disabled = true;
          try {
            await api("jobs/" + id, undefined, "DELETE");
            refreshVersion++;
            jobs = jobs.filter((j) => j.id !== id);
            if (selected?.id === id) selected = null;
            if (confirm.isConnected) dialog.close();
            list();
            toast("已删除分析记录");
          } catch (err) {
            if (confirm.isConnected)
              dialog.querySelector(".error").textContent = err.message;
            confirm.disabled = false;
          }
        };
        break;
      }
      case "view":
        view(id);
        break;
      case "compact":
      case "retry":
        await api("jobs/" + selected.id + "/retry", {
          compact: a === "compact",
        });
        await refresh();
        list();
        dialog.close();
        break;
    }
  } catch (err) {
    toast(err.message);
  }
};
async function init() {
  if (location.protocol === "http:" && !window.isSecureContext) {
    const warning = document.createElement("div");
    warning.className = "httpNotice";
    warning.textContent = "当前连接为 HTTP，登录信息和试卷将以明文传输。";
    const link = document.createElement("a");
    link.href = "https://" + location.hostname + location.pathname;
    link.textContent = "使用 HTTPS";
    warning.append(link);
    document.body.prepend(warning);
  }
  user = await api("me");
  await refresh();
  render(0);
  setInterval(async () => {
    if (
      user &&
      jobs.some((j) => ["pending", "processing"].includes(j.status))
    ) {
      try {
        await refresh();
        list();
        if (
          dialog.open &&
          selected &&
          ["pending", "processing"].includes(selected.status) &&
          dialog.querySelector(".status")
        ) {
          const latest = jobs.find((x) => x.id === selected.id);
          if (latest && latest.status !== selected.status) view(latest.id);
        }
      } catch (err) {
        toast(err.message);
      }
    }
  }, 4000);
}
init().catch((e) => toast(e.message));
