const express = require("express"),
  multer = require("multer"),
  { DatabaseSync } = require("node:sqlite"),
  crypto = require("crypto"),
  fs = require("fs");
const ai = require("./model");
const app = express(),
  dir = process.env.DATA_DIR || "data";
if (process.env.TRUST_LOOPBACK === "1") app.set("trust proxy", "loopback");
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
const token = () => crypto.randomBytes(32).toString("hex");
function secret(key) {
  if (process.env[key]) return process.env[key];
  const path = dir + "/" + key;
  if (!fs.existsSync(path)) fs.writeFileSync(path, token(), { mode: 0o600 });
  return fs.readFileSync(path, "utf8").trim();
}
const db = new DatabaseSync(dir + "/store.sqlite");
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,hash TEXT,admin INTEGER);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,user TEXT,expires INTEGER);
CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY,user TEXT,kind TEXT,title TEXT,subject TEXT,grade TEXT,created TEXT,status TEXT DEFAULT 'pending',details TEXT,lease TEXT,until INTEGER,report TEXT,accuracy REAL,analyzed TEXT,error TEXT);
CREATE TABLE IF NOT EXISTS jobSequence(singleton INTEGER PRIMARY KEY, lastId INTEGER);
INSERT OR IGNORE INTO jobSequence VALUES(1,0);
CREATE TABLE IF NOT EXISTS submissions(user TEXT,requestId TEXT,job INTEGER,PRIMARY KEY(user,requestId));
CREATE TABLE IF NOT EXISTS files(job INTEGER,page INTEGER,mime TEXT,body BLOB,PRIMARY KEY(job,page));
CREATE TABLE IF NOT EXISTS questions(job INTEGER,num INTEGER,page INTEGER,type TEXT,points TEXT,correct INTEGER,category TEXT,reason TEXT,solution TEXT,PRIMARY KEY(job,num));`);
const sql = (s) => db.prepare(s);
if (
  !sql("PRAGMA table_info(questions)")
    .all()
    .some((c) => c.name === "rootCause")
)
  db.exec(
    "ALTER TABLE questions ADD COLUMN rootCause TEXT NOT NULL DEFAULT ''",
  );
if (
  !sql("PRAGMA table_info(questions)")
    .all()
    .some((c) => c.name === "reflection")
)
  db.exec("ALTER TABLE questions ADD COLUMN reflection TEXT");
function transaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
function check(ok, message = "参数不正确", status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
const hash = (password, salt = token()) =>
  salt + ":" + crypto.scryptSync(password, salt, 64).toString("hex");
if (!sql("SELECT 1 FROM users WHERE admin=1").get())
  sql("INSERT INTO users VALUES(?,?,1)").run(
    "admin",
    hash(secret("ADMIN_PASSWORD")),
  );
const str = (s, max = 200) =>
  typeof s === "string" && s.trim().length > 0 && s.length <= max;
const upload = multer({
  limits: { files: 12, fileSize: 12 * 1024 * 1024, fields: 12 },
});
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "Cache-Control": "private, no-store",
    "Content-Security-Policy":
      "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; object-src 'none'",
  });
  next();
});
app.use(express.static("public"));
app.get("/icons.js", (req, res) =>
  res.sendFile(
    require.resolve("lucide").replace(/dist\/.*/, "dist/umd/lucide.min.js"),
  ),
);
app.use(express.json({ limit: "3mb" }));
app.use((req, res, next) => {
  req.secureSession = req.secure || process.env.SECURE_COOKIE === "1";
  req.sessionName = req.secureSession ? "sid" : "sid_http";
  req.sid =
    req.headers.cookie
      ?.split(/; */)
      .find((item) => item.startsWith(req.sessionName + "="))
      ?.slice(req.sessionName.length + 1) || "";
  req.user = sql(
    "SELECT name,admin FROM users JOIN sessions ON name=user WHERE id=? AND expires>?",
  ).get(req.sid, Date.now());
  if (
    !req.path.startsWith("/api/worker/") &&
    req.method !== "GET" &&
    req.headers["x-app"] !== "study"
  )
    return res.status(403).json({ error: "无效请求" });
  next();
});
app.get("/api/me", (req, res) => res.json(req.user || null));
let failures = new Map();
app.post("/api/login", (req, res) => {
  const { name, password } = req.body;
  check(str(name, 40) && str(password, 128));
  let f = failures.get(req.ip);
  if (!f || Date.now() > f.until)
    failures.set(req.ip, (f = { n: 0, until: Date.now() + 60000 }));
  check(++f.n <= 30, "尝试过多，请稍后登录", 429);
  const u = sql("SELECT * FROM users WHERE name=?").get(name);
  check(
    u && hash(password, u.hash.split(":")[0]) === u.hash,
    "账号或密码错误",
    401,
  );
  f.n = 0;
  const sid = token(),
    age = 7 * 86400000;
  sql("DELETE FROM sessions WHERE expires<=? OR id=?").run(Date.now(), req.sid);
  sql("INSERT INTO sessions VALUES(?,?,?)").run(sid, name, Date.now() + age);
  res
    .cookie(req.sessionName, sid, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.secureSession,
      maxAge: age,
    })
    .json({ name, admin: u.admin });
});
app.use("/api/worker", (req, res) =>
  res.status(410).json({ error: "已停用外部任务接口" }),
);
app.get("/api/health", (req, res) =>
  res.json({
    ok: true,
    processing: "gptsapi",
    configured: ai.configured,
    version: "subject-v3",
  }),
);
const now = () => new Date().toISOString();
function job(id) {
  const { user, lease, until, ...j } = sql("SELECT * FROM jobs WHERE id=?").get(
    id,
  );
  j.details = JSON.parse(j.details);
  j.photos = sql("SELECT page FROM files WHERE job=? AND page>0 ORDER BY page")
    .all(id)
    .map((x) => "/api/files/" + id + "/" + x.page);
  j.questions = sql(
    "SELECT num,page,type,points,correct,category,reason,solution,rootCause,reflection FROM questions WHERE job=? ORDER BY num",
  )
    .all(id)
    .map((q) => ({
      ...q,
      reflection: JSON.parse(q.reflection || "null"),
      points: JSON.parse(q.points),
      correct: !!q.correct,
    }));
  return j;
}
function finish(id, b) {
  const j = job(id);
  transaction(() => {
    if (j.kind === "analysis") {
      const qs = b.questions;
      check(
        Array.isArray(qs) &&
          qs.length > 0 &&
          qs.length <= 500 &&
          str(b.report, 100000),
        "请提供报告及全部题目",
      );
      const pages = job(id).photos.length;
      qs.forEach((q, i) => {
        check(
          q &&
            Number.isInteger(q.page) &&
            q.page >= 1 &&
            q.page <= pages &&
            str(q.type) &&
            Array.isArray(q.points) &&
            q.points.length &&
            q.points.every((p) => str(p)) &&
            typeof q.correct === "boolean" &&
            (q.correct ||
              (str(q.category) &&
                str(q.reason, 5000) &&
                str(q.rootCause, 5000))) &&
            str(q.solution, 10000),
          "第 " + (i + 1) + " 题数据不完整",
        );
        sql(
          "INSERT INTO questions(job,num,page,type,points,correct,category,reason,solution,rootCause,reflection) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
        ).run(
          id,
          i + 1,
          q.page,
          q.type,
          JSON.stringify([...new Set(q.points)]),
          +q.correct,
          q.correct ? "" : q.category.trim(),
          q.correct ? "" : q.reason,
          q.solution,
          q.correct ? "" : q.rootCause,
          q.correct ? null : JSON.stringify(q.reflection),
        );
      });
      const accuracy =
        Math.round((qs.filter((q) => q.correct).length * 1000) / qs.length) /
        10;
      check(
        !b.analyzed ||
          (str(b.analyzed) && Number.isFinite(Date.parse(b.analyzed))),
        "分析时间格式错误",
      );
      sql(
        "UPDATE jobs SET report=?,accuracy=?,analyzed=?,title=?,subject=? WHERE id=?",
      ).run(
        b.report,
        accuracy,
        b.analyzed ? new Date(b.analyzed).toISOString() : now(),
        str(b.title) ? b.title : j.title,
        b.subject,
        id,
      );
    } else {
      check(b.pdf?.subarray(0, 5).toString() === "%PDF-", "请提交 PDF 文件");
      sql("INSERT INTO files VALUES(?,?,?,?)").run(
        id,
        0,
        "application/pdf",
        b.pdf,
      );
    }
    sql("UPDATE jobs SET status='done',lease=NULL WHERE id=?").run(id);
  });
}

// Single-process SQLite queue. Never repeat a potentially billed request after a crash.
if (db.prepare("PRAGMA user_version").get().user_version < 3) {
  transaction(() => {
    db.exec(
      "UPDATE jobs SET status='failed',lease=NULL,until=NULL,error='处理方式已更新。重新提交将发送至 GPTsAPI，可能产生费用。' WHERE status IN ('pending','processing'); PRAGMA user_version=3",
    );
  });
}
db.exec(
  "UPDATE jobs SET status='failed',error='服务重启中断了处理，请确认后重新提交。' WHERE status='processing'",
);
let busy = false,
  running;
async function drain() {
  if (busy || !ai.configured) return;
  busy = true;
  try {
    while (true) {
      const next = sql(
        "UPDATE jobs SET status='processing' WHERE id=(SELECT id FROM jobs WHERE status='pending' ORDER BY id LIMIT 1) RETURNING id",
      ).get();
      if (!next) break;
      const id = next.id;
      try {
        const j = job(id);
        const controller = new AbortController();
        running = { id, controller };
        j.signal = controller.signal;
        const result =
          j.kind === "analysis"
            ? await ai.analyze(j, (page) =>
                Buffer.from(
                  sql("SELECT body FROM files WHERE job=? AND page=?").get(
                    id,
                    page,
                  ).body,
                ),
              )
            : await ai.generate(j);
        if (!controller.signal.aborted) finish(id, result);
      } catch (e) {
        if (running?.controller.signal.aborted) continue;
        const message =
          e instanceof ai.TaskError
            ? e.message
            : "处理结果不完整，请检查试卷并重试。";
        console.warn(
          "Task failed",
          id,
          e instanceof ai.TaskError && e.code
            ? [
                e.code,
                e.phase,
                e.elapsedMs + "ms",
                e.operation,
                e.trace ? "request_id=" + e.trace : "",
              ].join(" ")
            : e.name,
        );
        sql("UPDATE jobs SET status='failed',error=? WHERE id=?").run(
          message,
          id,
        );
      } finally {
        running = null;
      }
    }
  } finally {
    busy = false;
  }
}
function enqueue() {
  setImmediate(() =>
    drain().catch(() => console.error("Queue database error")),
  );
}
function ready(user) {
  check(ai.configured, "请管理员在服务器配置 GPTsAPI 的 API_KEY 环境变量", 503);
  check(
    sql(
      "SELECT COUNT(*) AS n FROM jobs WHERE user=? AND status IN ('processing','pending')",
    ).get(user).n < 5,
    "请等待已有任务完成后再提交",
    429,
  );
}
app.get("/api/files/:id/:page", (req, res) => {
  const r = sql(
    "SELECT body,mime FROM files JOIN jobs ON job=id WHERE job=? AND page=? AND user=?",
  ).get(req.params.id, req.params.page, req.user?.name || "");
  check(r, "文件不可用", 404);
  if (req.query.download)
    res.attachment("practice-" + Number(req.params.id) + ".pdf");
  res.type(r.mime).send(Buffer.from(r.body));
});
app.use("/api", (req, res, next) => {
  check(req.user, "请先登录", 401);
  next();
});
app.post("/api/logout", (req, res) => {
  sql("DELETE FROM sessions WHERE id=?").run(req.sid);
  res
    .clearCookie(req.sessionName, {
      secure: req.secureSession,
      httpOnly: true,
      sameSite: "lax",
    })
    .json({ ok: true });
});
app.post("/api/users", (req, res) => {
  check(req.user.admin, "需要管理员权限", 403);
  const { name, password } = req.body;
  check(
    str(name, 40) &&
      name === name.trim() &&
      str(password, 128) &&
      password.length >= 8,
    "请输入账号和至少 8 位密码",
  );
  check(
    sql("INSERT OR IGNORE INTO users VALUES(?,?,0)").run(name, hash(password))
      .changes,
    "账号已存在",
  );
  res.json({ ok: true });
});
const jobs = (user) =>
  sql("SELECT id FROM jobs WHERE user=? ORDER BY id DESC")
    .all(user)
    .map((r) => job(r.id));
app.get("/api/jobs", (req, res) => res.json(jobs(req.user.name)));
app.get("/api/submissions/:requestId", (req, res) => {
  const found = sql(
    "SELECT job FROM submissions WHERE user=? AND requestId=?",
  ).get(req.user.name, req.params.requestId);
  res.json(found ? { id: found.job, job: job(found.job) } : null);
});
app.delete("/api/jobs/:id", (req, res) => {
  const id = Number(req.params.id);
  check(Number.isSafeInteger(id) && id > 0, "记录不存在", 404);
  transaction(() => {
    check(
      sql("DELETE FROM jobs WHERE id=? AND user=? AND kind='analysis'").run(
        id,
        req.user.name,
      ).changes,
      "记录不存在",
      404,
    );
    for (const table of ["files", "questions", "submissions"])
      sql("DELETE FROM " + table + " WHERE job=?").run(id);
    sql("UPDATE jobSequence SET lastId=max(lastId,?) WHERE singleton=1").run(
      id,
    );
  });
  if (running?.id === id) running.controller.abort();
  res.json({ ok: true });
});
app.post("/api/jobs/:id/retry", (req, res) => {
  ready(req.user.name);
  check(
    sql(
      "UPDATE jobs SET status='pending',error=NULL,details=json_set(details,'$.compact',json(?)) WHERE id=? AND user=? AND status='failed'",
    ).run(
      req.body?.compact === true ? "true" : "false",
      req.params.id,
      req.user.name,
    ).changes,
  );
  enqueue();
  res.json({ ok: true });
});
app.post("/api/jobs", upload.array("photos", 12), (req, res) => {
  const requestId =
    req.body.kind === "analysis" ? req.body.requestId : undefined;
  if (requestId !== undefined) {
    check(
      typeof requestId === "string" && /^[a-f0-9]{32}$/.test(requestId),
      "提交标识无效",
    );
    const previous = sql(
      "SELECT job FROM submissions WHERE user=? AND requestId=?",
    ).get(req.user.name, requestId);
    if (previous) return res.json({ id: previous.job, job: job(previous.job) });
  }
  ready(req.user.name);
  const { title, kind, from, to, point, category, count } = req.body;
  const subject =
    kind === "analysis" &&
    (req.body.subject === undefined || req.body.subject === "")
      ? "自动识别"
      : req.body.subject;
  const grade =
    kind === "analysis" &&
    (req.body.grade === undefined || req.body.grade === "")
      ? "高一"
      : req.body.grade;
  check(
    str(title) && str(subject, 30) && str(grade, 30),
    "请填写名称、学科和年级",
  );
  let details = {};
  if (kind === "analysis") check(req.files?.length, "请选择试题照片");
  else {
    check(
      kind === "practice" &&
        Number.isInteger(+count) &&
        count > 0 &&
        count <= 100,
    );
    check(
      [from, to, point, category].every(
        (v) => typeof v === "string" && v.length <= 200,
      ) &&
        (!from || !to || from <= to),
      "请检查筛选条件",
    );
    const sources = jobs(req.user.name)
      .filter(
        (j) =>
          j.kind === "analysis" &&
          j.status === "done" &&
          j.subject === subject &&
          j.grade === grade,
      )
      .flatMap((j) => {
        const day = new Date(Date.parse(j.analyzed) + 28800000)
          .toISOString()
          .slice(0, 10);
        if ((from && day < from) || (to && day > to)) return [];
        return j.questions
          .filter(
            (q) =>
              !q.correct &&
              (!point || q.points.includes(point)) &&
              (!category || q.category === category),
          )
          .map(({ type, points, category, reason, rootCause, solution }) => ({
            type,
            points,
            category,
            reason,
            rootCause,
            solution,
          }));
      });
    check(sources.length, "没有符合条件的错题");
    details = { from, to, point, category, count: +count, sources };
  }
  const id = transaction(() => {
    const id = sql(
      "INSERT INTO jobs(id,user,kind,title,subject,grade,created,details) VALUES((SELECT max(lastId,coalesce((SELECT max(id) FROM jobs),0))+1 FROM jobSequence WHERE singleton=1),?,?,?,?,?,?,?)",
    ).run(
      req.user.name,
      kind,
      title,
      subject,
      grade,
      now(),
      JSON.stringify(details),
    ).lastInsertRowid;
    if (kind === "analysis")
      req.files.forEach(({ buffer: b }, i) => {
        const mime =
          b.subarray(0, 3).toString("hex") === "ffd8ff"
            ? "image/jpeg"
            : b.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
              ? "image/png"
              : b.toString("ascii", 8, 12) === "WEBP"
                ? "image/webp"
                : "";
        check(mime, "仅支持 JPG、PNG 和 WebP");
        sql("INSERT INTO files VALUES(?,?,?,?)").run(id, i + 1, mime, b);
      });
    if (requestId)
      sql("INSERT INTO submissions VALUES(?,?,?)").run(
        req.user.name,
        requestId,
        id,
      );
    return id;
  });
  res.status(201).json(requestId ? { id, job: job(id) } : { id });
  if (kind === "analysis")
    console.info("Analysis accepted", id, "photos", req.files.length);
  enqueue();
});
app.use((err, req, res, next) => {
  if (!err.status && !(err instanceof multer.MulterError)) console.error(err);
  res.status(err.status || 400).json({
    error: err.status ? err.message : "提交失败，请检查文件大小和格式",
  });
});
app.listen(process.env.PORT || 3000, process.env.HOST_BIND || "0.0.0.0");

enqueue();
