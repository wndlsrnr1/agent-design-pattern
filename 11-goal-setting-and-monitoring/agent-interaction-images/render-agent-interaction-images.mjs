import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUTPUT_DIR = __dirname;
const WIDTH = 1600;
const HEIGHT = 1000;

const COLORS = {
  background: "#f6f3eb",
  ink: "#243036",
  muted: "#5e6a71",
  panel: "#fffdf7",
  line: "#c9d1c7",
  shadow: "#d9d1c4",
  blue: "#4f7cac",
  green: "#4f8f6f",
  amber: "#d99b43",
  red: "#c85c52",
  purple: "#8267a7",
  teal: "#4d9a99",
  slate: "#687782",
};

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function wrapText(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }

  if (line) {
    lines.push(line);
  }

  return lines;
}

function textBlock({ x, y, lines, size = 26, fill = COLORS.ink, weight = 500, lineHeight = 34, maxChars = 42 }) {
  const wrappedLines = lines.flatMap((line) => wrapText(line, maxChars));
  return wrappedLines
    .map((line, index) => {
      const dy = index === 0 ? 0 : lineHeight;
      return `<text x="${x}" y="${y + dy * index}" font-size="${size}" font-weight="${weight}" fill="${fill}">${escapeXml(line)}</text>`;
    })
    .join("\n");
}

function pill({ x, y, width, height, fill, stroke = COLORS.line, label, color = COLORS.ink, size = 22 }) {
  return `
    <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
    <text x="${x + width / 2}" y="${y + height / 2 + size / 3}" text-anchor="middle" font-size="${size}" font-weight="700" fill="${color}">${escapeXml(label)}</text>
  `;
}

function card({ x, y, width, height, title, lines, accent = COLORS.blue }) {
  const content = textBlock({
    x: x + 28,
    y: y + 86,
    lines,
    size: 24,
    fill: COLORS.ink,
    weight: 500,
    lineHeight: 32,
    maxChars: Math.floor((width - 56) / 16),
  });

  return `
    <g>
      <rect x="${x + 10}" y="${y + 12}" width="${width}" height="${height}" rx="28" fill="${COLORS.shadow}" opacity="0.55"/>
      <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="28" fill="${COLORS.panel}" stroke="${COLORS.line}" stroke-width="3"/>
      <rect x="${x}" y="${y}" width="${width}" height="54" rx="28" fill="${accent}" opacity="0.96"/>
      <text x="${x + 28}" y="${y + 36}" font-size="25" font-weight="800" fill="#ffffff">${escapeXml(title)}</text>
      ${content}
    </g>
  `;
}

function agentObject({ x, y, name, role, color, fields = [], methods = [] }) {
  const fieldRows = fields
    .map((field, index) => {
      const rowY = y + 226 + index * 32;
      const fontSize = field.length > 24 ? 16 : 18;
      return `
        <rect x="${x + 32}" y="${rowY - 23}" width="236" height="28" rx="10" fill="#ffffff" opacity="0.72"/>
        <text x="${x + 48}" y="${rowY}" font-size="${fontSize}" font-weight="650" fill="${COLORS.ink}">${escapeXml(field)}</text>
      `;
    })
    .join("\n");
  const methodRows = methods
    .map((method, index) => {
      const rowY = y + 226 + fields.length * 32 + 24 + index * 32;
      const fontSize = method.length > 22 ? 15 : 18;
      return `
        <rect x="${x + 32}" y="${rowY - 23}" width="236" height="28" rx="10" fill="${color}" opacity="0.16"/>
        <text x="${x + 48}" y="${rowY}" font-size="${fontSize}" font-weight="700" fill="${COLORS.ink}">${escapeXml(method)}</text>
      `;
    })
    .join("\n");
  const nameFontSize = name.length > 18 ? 18 : name.length > 14 ? 21 : 24;

  return `
    <g>
      <ellipse cx="${x + 150}" cy="${y + 388}" rx="112" ry="24" fill="${COLORS.shadow}" opacity="0.65"/>
      <rect x="${x + 52}" y="${y + 85}" width="196" height="292" rx="70" fill="${color}" opacity="0.88" stroke="${COLORS.ink}" stroke-width="3"/>
      <circle cx="${x + 150}" cy="${y + 58}" r="62" fill="#fff7e4" stroke="${COLORS.ink}" stroke-width="3"/>
      <circle cx="${x + 128}" cy="${y + 52}" r="6" fill="${COLORS.ink}"/>
      <circle cx="${x + 172}" cy="${y + 52}" r="6" fill="${COLORS.ink}"/>
      <path d="M${x + 130} ${y + 78} Q${x + 150} ${y + 92} ${x + 170} ${y + 78}" fill="none" stroke="${COLORS.ink}" stroke-width="4" stroke-linecap="round"/>
      <path d="M${x + 72} ${y + 168} C${x + 26} ${y + 174} ${x + 26} ${y + 245} ${x + 74} ${y + 250}" fill="none" stroke="${COLORS.ink}" stroke-width="13" stroke-linecap="round"/>
      <path d="M${x + 228} ${y + 168} C${x + 276} ${y + 174} ${x + 276} ${y + 245} ${x + 228} ${y + 250}" fill="none" stroke="${COLORS.ink}" stroke-width="13" stroke-linecap="round"/>
      <rect x="${x + 26}" y="${y + 132}" width="248" height="74" rx="22" fill="#ffffff" opacity="0.86"/>
      <text x="${x + 150}" y="${y + 164}" text-anchor="middle" font-size="${nameFontSize}" font-weight="900" fill="${COLORS.ink}">${escapeXml(name)}</text>
      <text x="${x + 150}" y="${y + 190}" text-anchor="middle" font-size="18" font-weight="650" fill="${COLORS.muted}">${escapeXml(role)}</text>
      ${fieldRows}
      ${methodRows}
    </g>
  `;
}

function ribbon({ x1, y1, x2, y2, label, color = COLORS.blue }) {
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2 - 34;
  return `
    <g>
      <path d="M${x1} ${y1} C${midX} ${y1 - 110} ${midX} ${y2 + 70} ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="16" stroke-linecap="round" opacity="0.23"/>
      <path d="M${x1} ${y1} C${midX} ${y1 - 110} ${midX} ${y2 + 70} ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/>
      <rect x="${midX - 176}" y="${midY - 28}" width="352" height="52" rx="18" fill="#ffffff" stroke="${color}" stroke-width="3"/>
      <text x="${midX}" y="${midY + 7}" text-anchor="middle" font-size="22" font-weight="800" fill="${COLORS.ink}">${escapeXml(label)}</text>
    </g>
  `;
}

function header({ title, subtitle }) {
  return `
    <text x="72" y="84" font-size="44" font-weight="900" fill="${COLORS.ink}">${escapeXml(title)}</text>
    <text x="74" y="124" font-size="24" font-weight="600" fill="${COLORS.muted}">${escapeXml(subtitle)}</text>
  `;
}

function image({ title, subtitle, body }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="${escapeXml(title)}">
  <defs>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e1ddd4" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="${COLORS.background}"/>
  <rect x="0" y="0" width="${WIDTH}" height="${HEIGHT}" fill="url(#grid)" opacity="0.45"/>
  ${header({ title, subtitle })}
  ${body}
</svg>
`;
}

const images = [
  {
    fileName: "01-openai-goal-contract.agent-interaction.svg",
    svg: image({
      title: "openai-goal-contract.ts",
      subtitle: "모호한 목표를 Agent 출력 → Parser 검증 → Store 저장 계약으로 고정",
      body: `
        ${agentObject({
          x: 110,
          y: 210,
          name: "GoalContractAgent",
          role: "사람형 Agent 객체",
          color: COLORS.blue,
          fields: ["objective", "constraints", "deadline"],
          methods: ["strict JSON 작성"],
        })}
        ${agentObject({
          x: 650,
          y: 250,
          name: "Parser",
          role: "계약 검증 객체",
          color: COLORS.green,
          fields: ["GoalContract", "SuccessCriterion[]"],
          methods: ["parseGoalContractOutput()"],
        })}
        ${agentObject({
          x: 1160,
          y: 250,
          name: "Store",
          role: "상태 보존 객체",
          color: COLORS.amber,
          fields: ["Map<id, contract>", "persisted"],
          methods: ["put()", "get()", "list()"],
        })}
        ${ribbon({ x1: 382, y1: 450, x2: 642, y2: 455, label: "runner.run(agent, prompt)", color: COLORS.blue })}
        ${ribbon({ x1: 922, y1: 455, x2: 1138, y2: 455, label: "validated contract 저장", color: COLORS.green })}
        ${card({
          x: 78,
          y: 720,
          width: 1444,
          height: 190,
          title: "코드 독해 포인트",
          accent: COLORS.slate,
          lines: [
            "runOpenAiGoalContract()가 입력 기본값을 채우고 prompt를 만든 뒤 GoalContractAgent를 실행합니다.",
            "finalOutput은 바로 믿지 않고 toTextOutput()과 JSON.parse, readObject 계열 검증을 거쳐 GoalContract가 됩니다.",
            "persisted는 store.put() 뒤 store.get(contract.id)로 다시 확인한 결과입니다.",
          ],
        })}
      `,
    }),
  },
  {
    fileName: "02-openai-progress-monitor-loop.agent-interaction.svg",
    svg: image({
      title: "openai-progress-monitor-loop.ts",
      subtitle: "Generator Agent와 Monitor Agent가 bounded loop 안에서 draft와 verdict를 주고받음",
      body: `
        ${agentObject({
          x: 110,
          y: 220,
          name: "ProgressGeneratorAgent",
          role: "초안 작성 Agent",
          color: COLORS.purple,
          fields: ["objective", "criteria", "priorFeedback?"],
          methods: ["buildDraftPrompt()"],
        })}
        ${agentObject({
          x: 650,
          y: 220,
          name: "ProgressMonitorAgent",
          role: "판정 Agent",
          color: COLORS.teal,
          fields: ["draft", "missingCriteria", "confidence"],
          methods: ["parseMonitorVerdict()"],
        })}
        ${card({
          x: 1135,
          y: 250,
          width: 330,
          height: 330,
          title: "state",
          accent: COLORS.amber,
          lines: [
            "iterations[]",
            "finalDraft",
            "status:",
            "goals_met",
            "max_iterations_reached",
            "escalated",
          ],
        })}
        ${ribbon({ x1: 392, y1: 448, x2: 642, y2: 448, label: "draft 전달", color: COLORS.purple })}
        ${ribbon({ x1: 662, y1: 610, x2: 354, y2: 610, label: "decision === revise 면 feedback 재입력", color: COLORS.teal })}
        ${pill({ x: 630, y: 660, width: 130, height: 48, fill: "#e7f4ed", label: "met", color: COLORS.green })}
        ${pill({ x: 780, y: 660, width: 150, height: 48, fill: "#fff1d8", label: "revise", color: COLORS.amber })}
        ${pill({ x: 950, y: 660, width: 170, height: 48, fill: "#fae0dc", label: "escalate", color: COLORS.red })}
        ${card({
          x: 78,
          y: 740,
          width: 1444,
          height: 170,
          title: "코드 독해 포인트",
          accent: COLORS.slate,
          lines: [
            "MonitorVerdict.decision이 loop 상태 전이의 SSOT입니다.",
            "revise는 feedback을 다음 buildDraftPrompt()에 넣고, met/escalate는 즉시 멈춥니다.",
            "maxIterations가 무한 반복을 막고, 각 draft와 verdict는 ProgressIteration에 남습니다.",
          ],
        })}
      `,
    }),
  },
  {
    fileName: "03-openai-separate-reviewer-agent.agent-interaction.svg",
    svg: image({
      title: "openai-separate-reviewer-agent.ts",
      subtitle: "Producer Agent와 Reviewer Agent를 분리해 artifact, feedback, approval history를 보존",
      body: `
        ${agentObject({
          x: 100,
          y: 220,
          name: "ProducerAgent",
          role: "산출물 작성 Agent",
          color: COLORS.blue,
          fields: ["task", "criteria", "feedback?"],
          methods: ["buildProducerPrompt()"],
        })}
        ${agentObject({
          x: 640,
          y: 220,
          name: "ReviewerAgent",
          role: "검토 Agent",
          color: COLORS.red,
          fields: ["approved", "failedCriteria", "riskNotes"],
          methods: ["parseReviewerFeedback()"],
        })}
        ${card({
          x: 1120,
          y: 235,
          width: 360,
          height: 355,
          title: "SeparateReviewerState",
          accent: COLORS.purple,
          lines: [
            "artifacts[]: ArtifactVersion",
            "reviews[]: ReviewerFeedback",
            "approved가 true면 break",
            "false면 feedback이 다음 producer prompt로 이동",
          ],
        })}
        ${ribbon({ x1: 382, y1: 445, x2: 632, y2: 445, label: "artifact 검토 요청", color: COLORS.blue })}
        ${ribbon({ x1: 660, y1: 620, x2: 350, y2: 620, label: "feedback + failedCriteria", color: COLORS.red })}
        ${pill({ x: 535, y: 666, width: 210, height: 52, fill: "#fae0dc", label: "approved: false", color: COLORS.red })}
        ${pill({ x: 765, y: 666, width: 200, height: 52, fill: "#e7f4ed", label: "approved: true", color: COLORS.green })}
        ${card({
          x: 78,
          y: 750,
          width: 1444,
          height: 160,
          title: "코드 독해 포인트",
          accent: COLORS.slate,
          lines: [
            "두 Agent는 상태를 자동 공유하지 않습니다. workflow가 artifact와 feedback을 prompt에 명시해서 연결합니다.",
            "ReviewerFeedback.approved가 revision loop 종료 기준이고, failedCriteria는 다음 Producer 입력의 근거가 됩니다.",
          ],
        })}
      `,
    }),
  },
  {
    fileName: "04-openai-goal-risk_escalation.agent-interaction.svg",
    svg: image({
      title: "openai-goal-risk_escalation.ts",
      subtitle: "snapshot은 deterministic evaluator가 먼저 읽고, 위험할 때만 Escalation Agent를 호출",
      body: `
        ${card({
          x: 84,
          y: 230,
          width: 350,
          height: 350,
          title: "GoalProgressSnapshot[]",
          accent: COLORS.slate,
          lines: [
            "step",
            "score",
            "failedCriteria[]",
            "outputText",
            "예: score 0.42가 반복됨",
          ],
        })}
        ${agentObject({
          x: 515,
          y: 230,
          name: "RiskEvaluator",
          role: "규칙 판단 객체",
          color: COLORS.amber,
          fields: ["minimumScore", "stagnationWindow"],
          methods: ["evaluate()"],
        })}
        ${agentObject({
          x: 1040,
          y: 230,
          name: "GoalEscalationAgent",
          role: "권고 작성 Agent",
          color: COLORS.red,
          fields: ["signals", "snapshots"],
          methods: ["buildEscalationPrompt()"],
        })}
        ${ribbon({ x1: 435, y1: 445, x2: 505, y2: 445, label: "snapshots 입력", color: COLORS.slate })}
        ${ribbon({ x1: 798, y1: 445, x2: 1032, y2: 445, label: "shouldEscalate === true", color: COLORS.red })}
        ${pill({ x: 545, y: 670, width: 225, height: 52, fill: "#fae0dc", label: "high signal 있음", color: COLORS.red })}
        ${pill({ x: 790, y: 670, width: 205, height: 52, fill: "#e7f4ed", label: "없으면 continue", color: COLORS.green })}
        ${card({
          x: 78,
          y: 760,
          width: 1444,
          height: 150,
          title: "코드 독해 포인트",
          accent: COLORS.slate,
          lines: [
            "empty_output, failed_criteria, stagnation은 LLM 호출 전에 ThresholdGoalRiskEvaluator가 계산합니다.",
            "shouldEscalate가 false면 runner.run()은 호출되지 않고, true일 때만 recommendation 문자열을 받습니다.",
          ],
        })}
      `,
    }),
  },
  {
    fileName: "05-openai-goal-monitoring-log.agent-interaction.svg",
    svg: image({
      title: "openai-goal-monitoring-log.ts",
      subtitle: "각 workflow가 주입받은 logger로 state/request/response 한 줄 기록을 남기게 하는 공통 출력 경계",
      body: `
        ${agentObject({
          x: 130,
          y: 245,
          name: "Workflow 객체들",
          role: "goal / monitor / reviewer / risk",
          color: COLORS.blue,
          fields: ["state", "request", "response"],
          methods: ["logger?.(...)"],
        })}
        ${agentObject({
          x: 655,
          y: 245,
          name: "PreviewFormatter",
          role: "순수 변환 객체",
          color: COLORS.green,
          fields: ["unknown value", "maxLength = 140"],
          methods: ["toGoalMonitoringLogPreview()"],
        })}
        ${agentObject({
          x: 1160,
          y: 245,
          name: "Logger Sink",
          role: "출력 담당 사람 객체",
          color: COLORS.purple,
          fields: ["message: string"],
          methods: ["console / test array"],
        })}
        ${ribbon({ x1: 405, y1: 460, x2: 648, y2: 460, label: "긴 prompt/output 압축", color: COLORS.green })}
        ${ribbon({ x1: 930, y1: 460, x2: 1150, y2: 460, label: "한 줄 message 전달", color: COLORS.purple })}
        ${card({
          x: 78,
          y: 735,
          width: 1444,
          height: 175,
          title: "코드 독해 포인트",
          accent: COLORS.slate,
          lines: [
            "GoalMonitoringLogger는 (message: string) => void 타입입니다. 실제 출력 방식은 주입한 caller가 소유합니다.",
            "toGoalMonitoringLogPreview()는 공백을 압축하고 maxLength를 넘기면 ...로 자릅니다.",
            "spec은 writeGoalMonitoringLog 사용 없이 각 workflow가 logger?.(...)를 직접 호출하는지 검증합니다.",
          ],
        })}
      `,
    }),
  },
  {
    fileName: "06-openai-goal-setting-and-monitoring-spec.agent-interaction.svg",
    svg: image({
      title: "openai-goal-setting-and-monitoring.spec.ts",
      subtitle: "실제 네트워크 없이 FakeRunner, InMemoryStore, deterministic evaluator로 workflow 계약을 검증",
      body: `
        ${agentObject({
          x: 95,
          y: 225,
          name: "Test Runner",
          role: "검증을 지휘하는 사람 객체",
          color: COLORS.slate,
          fields: ["node:test", "assert"],
          methods: ["test(...)"],
        })}
        ${agentObject({
          x: 565,
          y: 225,
          name: "FakeRunner",
          role: "모델 호출 대역 객체",
          color: COLORS.teal,
          fields: ["agent.name 검사", "finalOutput 반환"],
          methods: ["run()"],
        })}
        ${agentObject({
          x: 1045,
          y: 225,
          name: "Workflow Under Test",
          role: "4개 예제 workflow",
          color: COLORS.amber,
          fields: ["persisted", "goalMet", "approved", "status"],
          methods: ["runOpenAi...()"],
        })}
        ${ribbon({ x1: 370, y1: 455, x2: 558, y2: 455, label: "network 차단", color: COLORS.teal })}
        ${ribbon({ x1: 838, y1: 455, x2: 1038, y2: 455, label: "계약 출력 주입", color: COLORS.amber })}
        ${pill({ x: 265, y: 665, width: 240, height: 52, fill: "#e7f4ed", label: "목표 저장 검증", color: COLORS.green })}
        ${pill({ x: 525, y: 665, width: 250, height: 52, fill: "#fff1d8", label: "반복 제한 검증", color: COLORS.amber })}
        ${pill({ x: 795, y: 665, width: 265, height: 52, fill: "#f0e9fb", label: "feedback revision", color: COLORS.purple })}
        ${pill({ x: 1080, y: 665, width: 270, height: 52, fill: "#fae0dc", label: "escalation 검증", color: COLORS.red })}
        ${card({
          x: 78,
          y: 755,
          width: 1444,
          height: 155,
          title: "코드 독해 포인트",
          accent: COLORS.slate,
          lines: [
            "테스트는 모델 품질이 아니라 TypeScript 계약과 상태 전이를 검증합니다.",
            "FakeRunner가 Agent 이름과 prompt를 확인하고, JSON finalOutput을 주입해 parser와 loop branch를 좁게 검증합니다.",
          ],
        })}
      `,
    }),
  },
];

await mkdir(OUTPUT_DIR, { recursive: true });

for (const { fileName, svg } of images) {
  await writeFile(join(OUTPUT_DIR, fileName), svg, "utf8");
}

console.log(`Rendered ${images.length} SVG images to ${OUTPUT_DIR}`);
