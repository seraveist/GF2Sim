"use strict";
self.onmessage = async ({ data: { kind, db, team } }) => {
  try {
    const result = await solveTask(kind, db, team, ({ phase, ratio }) => self.postMessage({ phase, ratio }));
    self.postMessage({ result });
  } catch (e) {
    self.postMessage({ error: e.message || "계산 중 오류가 발생했습니다." });
  }
};
