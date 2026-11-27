import { expect, open, test } from "nsh/test";

const ORDER = {
  lang: "roman-urdu",
  buyer_country: "PK",
  variety: "1121 steam",
  grade: null,
  quantity: 500,
  unit: "bori",
  destination_port: "Karachi",
  incoterm: "CIF",
  deadline: "2026-12-15",
  payment: "LC",
  original_message: "salam bhai 500 bori 1121 steam CIF karachi 15 december tak LC",
};

test("opens on Parse with the offline wordmark", async () => {
  const app = await open("./App.tsx");
  const texts = app.texts().join(" ");
  expect(texts).toContain("Sauda");
  expect(texts).toContain("PASTE ORDER");
  expect(texts).toContain("Parse");
  expect(texts).toContain("ON DEVICE");
});

test("mock parse fills the order card and replies", async () => {
  const app = await open("./App.tsx");
  await app.press("Try a sample");
  await app.waitFor("text:ORDER CARD");
  const texts = app.texts().join(" ");
  expect(texts).toContain("1121 steam");
  expect(texts).toContain("500 bori");
  expect(texts).toContain("CONFIRM ORDER");
  expect(texts).toContain("Mock result");
});

test("model mode sends the message to llama-server and draws the card", async () => {
  const app = await open("./App.tsx", {
    storage: { "sauda.mock": "0" },
    network: {
      "POST http://127.0.0.1:8080/v1/chat/completions": {
        body: { choices: [{ message: { content: JSON.stringify(ORDER) } }] },
      },
    },
  });
  await app.type("id:draft-input", ORDER.original_message);
  await app.press("id:parse-button");
  await app.waitFor("text:ORDER CARD");
  const texts = app.texts().join(" ");
  expect(texts).toContain("1121 steam");
  expect(texts).toContain("500 bori");
  expect(texts).toContain("Parsed on this device");
  expect(app.requests()).toHaveLength(1);
  expect(app.requests()[0].method).toBe("POST");
});

test("a missing llama-server gives a plain-language error, not a crash", async () => {
  const app = await open("./App.tsx", {
    storage: { "sauda.mock": "0" },
    network: {
      "POST http://127.0.0.1:8080/v1/chat/completions": { error: "connection refused" },
    },
  });
  await app.type("id:draft-input", "hola necesito 25 toneladas de Super Basmati");
  await app.press("id:parse-button");
  const texts = app.texts().join(" ");
  expect(texts).toContain("Cannot reach");
  expect(texts).toContain("Runbook E");
});

test("varieties tab lists the vocabulary", async () => {
  const app = await open("./App.tsx");
  await app.press("Varieties");
  const texts = app.texts().join(" ");
  expect(texts).toContain("Super Basmati");
  expect(texts).toContain("IRRI-6");
  expect(texts).toContain("PAKISTANI RICE");
});
