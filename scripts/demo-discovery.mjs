// Run the same local workflow as the Discovery example. No account, network
// or persistent workspace. These paraphrases are historical research leads.
import { readFileSync } from 'node:fs';
import { localD1 } from './local-d1.mjs';
import { createAutopilot } from './autopilot.mjs';

const signals = JSON.parse(readFileSync(new URL('../examples/dog-enrichment.json', import.meta.url)));
const db = localD1(':memory:');
try {
  const ap = createAutopilot({ db, worker: {}, env: {} });
  const { run, muse } = await ap.discoverProblems({ topic: 'Indoor activities for dogs', signals });
  const study = run.sources.discovery;
  const problem = study.problems[0];
  console.log('DỮ LIỆU LỊCH SỬ · Tóm tắt từ ba liên kết công khai · Không gọi API');
  console.log('01  Nhóm khách · Người tìm hoạt động cho chó trong nhà');
  console.log('02  Khó khăn · ' + problem.label + ' (' + problem.evidenceCount + ' bài)');
  for (const e of problem.evidence) console.log('    ' + e.date + '  ' + e.url);
  console.log('03  Nhu cầu · ' + problem.recentVerified + ' bài Mỹ được xác minh gần đây. Chưa có chuỗi Google Trends.');
  console.log('04  Đối chiếu · Một sản phẩm đã quảng bá tính năng giác hút. ' + muse[0].competingLinks[0]);
  const candidate = ap.proposeSolution({ runId: run.runId, problemId: problem.id, keyword: 'snuffle mat' });
  console.log('05  Thử giả thuyết snuffle mat · ' + candidate.candidates[0].verdictLabel);
  console.log('06  Đủ điều kiện kiểm mẫu · ' + candidate.run.summary.counts.eligible);
  console.log('    Muse cần kiểm tra nhu cầu hiện tại và tìm khác biệt có thể chứng minh trước khi xin báo giá.');
  if (study.requests || candidate.muse[0].action !== 'research') throw Error('unexpected_demo_result');
} finally { db.close(); }
