# Agentic Mission Control 설계

## 목적

`21-agentic-mission-control`은 the Agentic Design Patterns book의 후반부 패턴을 하나의 실전형 캡스톤으로 엮는 학습 프로젝트입니다. 사용자가 만들고 싶은 목표를 입력하면 시스템은 목표 계약, 작업 분해, 우선순위, 진행 평가, 사람 검토 요청, 최종 미션 리포트를 순서대로 생성합니다.

이 프로젝트의 목적은 여러 장의 예제를 단순히 나열하는 것이 아니라, agentic workflow가 실제 프로젝트 운영 흐름에서 어떻게 결합되는지 한 번에 읽히는 예제를 제공하는 것입니다.

## 핵심 사용자 흐름

1. 사용자가 자연어 목표를 입력합니다.
2. 시스템이 목표를 성공 기준과 관찰 신호를 가진 `MissionGoalContract`로 정규화합니다.
3. 목표 계약을 바탕으로 실행 가능한 `MissionTask` 목록을 만듭니다.
4. 각 작업에 우선순위, 담당 역할, 의존성, 위험도를 부여합니다.
5. 현재 진행 상태를 평가하고 막힌 작업이나 고위험 작업에 대해 `HumanReviewRequest`를 생성합니다.
6. 최종적으로 다음 행동, 위험 신호, 검토 요청, task snapshot을 포함한 `MissionControlReport`를 반환합니다.

## 학습 연결

- Chapter 11 Goal Setting and Monitoring: 목표 계약, 성공 기준, 진행 평가
- Chapter 13 Human-in-the-Loop: 사람 검토 요청, 승인 경계
- Chapter 16 Resource-Aware Optimization: 난이도와 위험도에 따른 실행 경로 선택
- Chapter 19 Evaluation and Monitoring: 결과 평가, 계약 준수 여부 확인
- Chapter 20 Prioritization: 작업 우선순위와 담당 역할 배정

## 아키텍처

프로젝트는 기존 장별 TypeScript 예제 구조를 따릅니다.

- Domain: `MissionGoalContract`, `MissionTask`, `PriorityDecision`, `ProgressAssessment`, `HumanReviewRequest`, `MissionControlReport`
- Application: 목표 정규화, 작업 분해, 우선순위 결정, 진행 평가, 리포트 조립을 순서대로 오케스트레이션하는 use case
- Infrastructure: OpenAI Agents SDK `Agent`, Codex OAuth runner, fake runner 주입 경계
- Presentation: CLI 실행 진입점과 사람이 읽는 리포트 formatter

도메인 규칙은 모델 출력 문자열이나 CLI 코드에 흩어지지 않고 명시적인 타입과 클래스에 보존합니다. 모델 실행은 판단 후보를 만드는 외부 실행 경계로만 다루며, 테스트는 fake runner로 네트워크 없이 상태와 계약을 검증합니다.

## 주요 타입

```ts
export type MissionGoalContract = {
  objective: string;
  successCriteria: Array<string>;
  monitoringSignals: Array<string>;
  constraints: Array<string>;
};

export type MissionTask = {
  id: string;
  title: string;
  description: string;
  priority: "P0" | "P1" | "P2";
  assignedRole: "Planner" | "Builder" | "Reviewer";
  dependencies: Array<string>;
  riskLevel: "low" | "medium" | "high";
};

export type MissionControlReport = {
  goalContract: MissionGoalContract;
  tasks: Array<MissionTask>;
  progressAssessment: ProgressAssessment;
  humanReviewRequests: Array<HumanReviewRequest>;
  nextActions: Array<string>;
  finalMessage: string;
};
```

구현 시 실제 타입은 필요한 필드를 더 정밀하게 나누되, 공개 결과는 위 흐름을 유지합니다.

## 데이터 흐름

```text
User Objective
  -> MissionGoalContract
  -> MissionTaskPlan
  -> PriorityDecision
  -> ProgressAssessment
  -> HumanReviewRequest[]
  -> MissionControlReport
```

각 단계는 이전 단계의 명시 타입을 입력으로 받습니다. 문자열 prompt는 단계 사이의 진실 공급원이 아니며, 도메인 객체가 다음 판단의 기준이 됩니다.

## 오류 처리

외부 입력인 사용자 목표는 빈 문자열을 허용하지 않습니다. 모델 출력이 비어 있거나 계약에 필요한 필드를 만들 수 없으면 명확한 오류를 던집니다. 도메인 내부에서는 이미 검증된 타입을 신뢰하고 반복적인 null 방어를 두지 않습니다.

고위험 작업, 실패한 성공 기준, 막힌 의존성은 예외가 아니라 `HumanReviewRequest`와 `ProgressAssessment`로 표현합니다. 실행을 계속할 수 없는 구조적 오류와 사람이 검토해야 하는 운영 신호를 분리합니다.

## 테스트 전략

테스트는 실제 모델 품질을 검증하지 않습니다. 대신 fake runner와 deterministic domain rule로 다음 행동을 검증합니다.

- 빈 목표 입력은 거부됩니다.
- 목표 계약에는 objective, success criteria, monitoring signals가 남습니다.
- urgent, blocked, security 같은 위험 신호는 P0 또는 human review로 이어집니다.
- task dependency가 있는 경우 dependent task가 먼저 실행되지 않습니다.
- 최종 리포트는 goal contract, task snapshot, assessment, next actions를 모두 포함합니다.
- 모델 출력이 비어 있으면 명확한 오류가 발생합니다.

## 비목표

- 웹 UI는 이번 범위에 포함하지 않습니다.
- 실제 파일 수정, shell 실행, 배포 자동화는 수행하지 않습니다.
- 실제 PDF 파싱이나 vector DB 기반 RAG는 포함하지 않습니다.
- 기존 1~20장 예제를 대규모로 리팩터링하지 않습니다.

## 검증 명령

```bash
npm run typecheck
node --test --experimental-strip-types ./21-agentic-mission-control/*.spec.ts
```

루트 `npm test`에는 구현 완료 후 새 spec 경로를 포함합니다.
