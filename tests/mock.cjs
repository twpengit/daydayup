const assert = require("node:assert/strict");
let attempt = 0,
  batches = 0;
global.fetch = async (url, opts) => {
  assert.equal(url, "https://api.gptsapi.net/v1/responses");
  assert.equal(opts.headers.Authorization, "Bearer mock-token");
  const b = JSON.parse(opts.body);
  assert.equal(b.model, "gpt-6.3-astra");
  assert.equal(b.store, false);
  assert(!b.text);
  assert.equal(b.stream, true);
  const input = b.input[0].content;
  let result;
  if (b.instructions.includes("exam_analysis")) {
    assert.equal(JSON.parse(input[0].text).学科, undefined);
    assert.equal(JSON.parse(input[0].text).年级, "高一");
    const images = input.filter((p) => p.type === "input_image");
    assert.equal(images.length, 2);
    assert(
      images.every(
        (p) =>
          p.detail === "high" &&
          p.image_url.startsWith("data:image/jpeg;base64,"),
      ),
    );
    const q = {
      page: 2,
      type: "选择题",
      points: ["函数"],
      correct: false,
      category: "审题",
      reason: "漏看条件",
      reflection: {
        habit: "先圈出自变量范围。",
        mindset: "是否看到熟悉的函数就立即代入？",
        attitude: "提交前把答案与定义域对照一次。",
      },
      rootCause: "没有把定义域作为约束，代入前先检查取值范围。",
      solution: "代入",
    };
    result = {
      subject: "数学",
      report: "复习函数",
      problem: "缺页，第17题后续和第18至21题未提供。",
      questions: [q, { ...q, correct: true, page: ++attempt === 1 ? 3 : 1 }],
    };
  } else {
    const d = JSON.parse(input[0].text);
    assert.equal(d.examples.length, 1);
    assert.equal(d.examples[0].category, "审题");
    if (!batches++) return new Response("mock-token", { status: 401 });
    result = {
      questions: Array.from({ length: d.已有题目.length ? 1 : 10 }, (_, i) => ({
        question:
          "函数 y = x + " + (1 + i + d.已有题目.length) + " 的斜率为多少？",
        answer: "斜率为 1。",
      })),
    };
  }
  const response = {
    status: "completed",
    output: [
      {
        type: "reasoning",
        content: [{ type: "output_text", text: "ignored" }],
      },
      {
        type: "message",
        content: [{ type: "output_text", text: JSON.stringify(result) }],
      },
    ],
  };
  if (!b.instructions.includes("exam_analysis")) return Response.json(response);
  const bytes = new TextEncoder().encode(
    ': ping\r\n\r\ndata: {"type":"response.output_text.delta","delta":"忽略"}\n\nevent: response.completed\r\ndata: ' +
      JSON.stringify({ type: "response.completed", response }) +
      "\r\n\r\ndata: [DONE]\n\n",
  );
  return new Response(
    new ReadableStream({
      start(c) {
        for (const byte of bytes) c.enqueue(Uint8Array.of(byte));
        c.close();
      },
    }),
    { headers: { "Content-Type": "text/event-stream; charset=utf-8" } },
  );
};
