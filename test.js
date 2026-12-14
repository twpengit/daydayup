const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  { spawn } = require("node:child_process");
test("MiniMax 多图分析、权限、事务回滚、失败重试、分批组卷与 PDF 下载", async (t) => {
  const dir = fs.mkdtempSync(os.tmpdir() + "/study-");
  const port = 34000 + Math.floor(Math.random() * 1000);
  const child = spawn(
    process.execPath,
    ["--require", "./tests/mock.cjs", "server.js"],
    {
      env: {
        ...process.env,
        DATA_DIR: dir,
        PORT: port,
        TRUST_LOOPBACK: "1",
        SECURE_COOKIE: "auto",
        MINIMAX_MODEL: "MiniMax-M4",
        API_KEY: "mock-token",
        ADMIN_PASSWORD: "testpass",
      },
      stdio: "inherit",
    },
  );
  t.after(() => {
    child.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const base = "http://127.0.0.1:" + port + "/api/";
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(base + "me");
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 50));
    }
  }
  let cookie = "";
  async function call(path, data, status = 200, worker = false) {
    const form = data instanceof FormData;
    const r = await fetch(base + path, {
      method: data ? "POST" : "GET",
      headers: {
        "X-App": "study",
        ...(!form && { "Content-Type": "application/json" }),
        ...(worker ? { Authorization: "Bearer testkey" } : { cookie }),
      },
      body: data ? (form ? data : JSON.stringify(data)) : undefined,
    });
    assert.equal(r.status, status, path + " " + r.status);
    if (r.headers.get("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    return r.headers.get("content-type")?.includes("application/json")
      ? r.json()
      : r;
  }
  await call("jobs", null, 401);
  await call("worker/claim", { kind: "analysis" }, 410, true);
  await call("login", { name: "admin", password: "testpass" });
  const admin = cookie;
  assert.match(admin, /^sid_http=/);
  assert.equal((await call("health")).processing, "minimax");
  const secureHeaders = {
    "X-App": "study",
    "X-Forwarded-Proto": "https",
    "Content-Type": "application/json",
  };
  const login = await fetch(base + "login", {
    method: "POST",
    headers: secureHeaders,
    body: JSON.stringify({ name: "admin", password: "testpass" }),
  });
  const secureCookie = login.headers.get("set-cookie");
  assert.match(secureCookie, /^sid=.*; Secure/);
  const both = admin + "; " + secureCookie.split(";")[0];
  assert.equal(
    (
      await (
        await fetch(base + "me", {
          headers: { ...secureHeaders, cookie: both },
        })
      ).json()
    ).name,
    "admin",
  );
  assert.equal(
    await (
      await fetch(base + "me", { headers: { ...secureHeaders, cookie: admin } })
    ).json(),
    null,
  );
  const student = { name: "学生", password: "12345678" };
  await call("users", student);
  const meta = { title: "期中", subject: "数学", grade: "八年级" };
  const f = new FormData();
  for (const [k, v] of Object.entries({ ...meta, kind: "analysis" }))
    f.set(k, v);
  for (let i = 0; i < 2; i++)
    f.append(
      "photos",
      new Blob([
        await require("sharp")({
          create: { width: 50, height: 50, channels: 3, background: "white" },
        })
          .png()
          .toBuffer(),
      ]),
      "a.png",
    );
  await call("jobs", f, 201);
  cookie = "";
  await call("login", student);
  await call("users", student, 403);
  assert.deepEqual(await call("jobs"), []);
  await call("files/1/2", null, 404);
  await call("files/1/2", null, 404, true);
  cookie = admin;
  async function waitStatus(status) {
    let j;
    for (let i = 0; i < 150; i++) {
      [j] = await call("jobs");
      if (j.status === status) return j;
      await new Promise((r) => setTimeout(r, 40));
    }
    assert.fail(j.error || j.status);
  }
  const bad = await waitStatus("failed");
  assert.equal(bad.questions.length, 0);
  await call("jobs/1/retry", {});
  const job = await waitStatus("done");
  assert.equal(job.photos.length, 2);
  assert.equal(job.questions[0].page, 2);
  assert.match(job.questions[0].rootCause, /定义域/);
  assert.equal(job.questions[1].rootCause, "");
  assert.equal(job.accuracy, 50);
  assert.equal(job.questions.length, 2);
  const options = {
    ...meta,
    kind: "practice",
    point: "函数",
    category: "审题",
    count: 11,
    from: "2099-10-02",
    to: "",
  };
  await call("jobs", options, 400);
  options.from = "2000-10-01";
  await call("jobs", options, 201);
  const failure = await waitStatus("failed");
  assert.match(failure.error, /401/);
  assert(!JSON.stringify(failure).includes("mock-token"));
  await call("jobs/2/retry", {});
  await waitStatus("done");
  const pdf = Buffer.from(
    await (await call("files/2/0?download=1")).arrayBuffer(),
  );
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert(pdf.length > 4000);
  await call("logout", {});
  await call("jobs", null, 401);
});

test("升级不自动发送旧试卷，未配置密钥时禁用提交", async (t) => {
  const { DatabaseSync } = require("node:sqlite");
  const dir = fs.mkdtempSync(os.tmpdir() + "/study-upgrade-");
  const db = new DatabaseSync(dir + "/store.sqlite");
  db.exec(`PRAGMA user_version=1;
 CREATE TABLE questions(job INTEGER,num INTEGER,page INTEGER,type TEXT,points TEXT,correct INTEGER,category TEXT,reason TEXT,solution TEXT,PRIMARY KEY(job,num));
 INSERT INTO questions VALUES(2,1,1,'选择题','["函数"]',0,'旧分类','旧原因','旧解析');
 CREATE TABLE jobs(id INTEGER PRIMARY KEY,user TEXT,kind TEXT,title TEXT,subject TEXT,grade TEXT,created TEXT,status TEXT DEFAULT 'pending',details TEXT,lease TEXT,until INTEGER,report TEXT,accuracy REAL,analyzed TEXT,error TEXT);
 INSERT INTO jobs(user,kind,title,status,details) VALUES ('admin','analysis','旧任务','pending','{}'), ('admin','analysis','已完成','done','{}');`);
  db.close();
  const port = 36000 + Math.floor(Math.random() * 1000);
  const child = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      DATA_DIR: dir,
      PORT: port,
      API_KEY: "",

      ADMIN_PASSWORD: "testpass",
    },
  });
  t.after(() => {
    child.kill();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const base = "http://127.0.0.1:" + port + "/api/";
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(base + "me");
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 40));
    }
  }
  const headers = { "X-App": "study", "Content-Type": "application/json" };
  const auth = await fetch(base + "login", {
    method: "POST",
    headers,
    body: JSON.stringify({ name: "admin", password: "testpass" }),
  });
  headers.cookie = auth.headers.get("set-cookie").split(";")[0];
  assert.equal((await (await fetch(base + "health")).json()).configured, false);
  const jobs = await (await fetch(base + "jobs", { headers })).json();
  assert.equal(jobs[0].questions[0].category, "旧分类");
  assert.equal(jobs[0].questions[0].rootCause, "");
  assert.deepEqual(
    jobs.map((j) => j.status),
    ["done", "failed"],
  );
  assert.equal(
    (
      await fetch(base + "jobs/1/retry", {
        method: "POST",
        headers,
        body: "{}",
      })
    ).status,
    503,
  );
});

test("MiniMax 只接受最终消息和完整结构，拒绝截断或错误类型", async (t) => {
  const ai = require("./minimax");
  const image = await require("sharp")({
    create: { width: 30, height: 30, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  let body;
  t.mock.method(global, "fetch", async () => Response.json(body));
  const analyze = () =>
    ai.analyze({ subject: "数学", grade: "八年级", photos: [1] }, () => image);
  body = { status: "incomplete", output_text: "{}" };
  await assert.rejects(analyze, /未能完成/);
  body = { status: "completed", output_text: "not json" };
  await assert.rejects(analyze, /格式有误/);
  body.output_text =
    '{"report":"","problem":"","questions":[{"correct":"true"}]}';
  await assert.rejects(analyze, /字段不完整/);
  body.output_text =
    '\x60\x60\x60json\n{"report":"","problem":"照片模糊，请补拍","questions":[]}\n\x60\x60\x60';
  await assert.rejects(analyze, /任意一道题.*无需上传整卷/);
  const questions = Array.from({ length: 16 }, (_, i) => ({
    page: 1,
    type: "填空题",
    points: ["代数"],
    correct: true,
    category: "",
    reason: "",
    rootCause: "",
    solution: "第" + (i + 1) + "题 正确",
  }));
  body.output_text = JSON.stringify({
    report: "",
    problem: "试卷共21题，缺少第17题后续及第18—21题，无法完成整卷批改。",
    questions,
  });
  const partial = await analyze();
  assert.equal(partial.questions.length, 16);
  assert.match(partial.report, /仅统计/);
  body.output_text = JSON.stringify({
    report: "单题批改",
    problem: "",
    questions: [questions[15]],
  });
  assert.equal((await analyze()).questions[0].solution, "第16题 正确");
});

test("MiniMax 区分连接失败、流中断、响应读取超时且隐藏原始错误", async (t) => {
  const ai = require("./minimax");
  const job = { details: { sources: [], count: 1 } };
  const stream = (data) =>
    new Response(data, { headers: { "Content-Type": "text/event-stream" } });
  const mock = t.mock.method(global, "fetch").mock;
  for (const code of [
    "ENOTFOUND",
    "UND_ERR_CONNECT_TIMEOUT",
    "ECONNRESET",
    "CERT_HAS_EXPIRED",
  ]) {
    mock.mockImplementation(async () => {
      throw new Error("secret", { cause: { code } });
    });
    await assert.rejects(
      ai.generate(job),
      (e) =>
        e.code === (code.startsWith("CERT") ? "TLS" : code) &&
        !e.message.includes("secret") &&
        e.phase === "等待响应",
    );
  }
  for (const [data, code] of [
    [
      'data: {"type":"response.output_text.delta","delta":"{}"}\n\n',
      "STREAM_END",
    ],
    ['data: {"type":"response.failed"}\n\n', "INCOMPLETE"],
    ['data: {"type":"error","message":"secret"}\n\n', "API_ERROR"],
  ]) {
    mock.mockImplementation(async () => stream(data));
    await assert.rejects(
      ai.generate(job),
      (e) => e.code === code && !e.message.includes("secret"),
    );
  }
  const controller = new AbortController();
  t.mock.method(AbortSignal, "timeout", () => controller.signal);
  mock.mockImplementation(async (url, { signal }) =>
    stream(
      new ReadableStream({
        start(c) {
          signal.addEventListener("abort", () => c.error(signal.reason));
          setTimeout(() => controller.abort(), 10);
        },
      }),
    ),
  );
  await assert.rejects(
    ai.generate(job),
    (e) =>
      e.code === "TIMEOUT" &&
      e.phase === "接收响应" &&
      e.message.includes("耗时"),
  );
});
