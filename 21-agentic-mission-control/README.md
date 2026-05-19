# 21 Agentic Mission Control

이 capstone은 후반부 agentic pattern을 하나의 프로젝트 운영 흐름으로 묶습니다. 사용자가 목표를 입력하면 goal contract, task board, priority/risk decision, progress assessment, human review request, final mission report가 순서대로 만들어집니다.

## 학습 순서

1. 먼저 `MissionGoalContractFactory`가 자연어 목표를 성공 기준과 monitoring signal이 있는 계약으로 바꾸는 흐름을 봅니다.
2. 그다음 `MissionTaskPlanner`가 목표 계약을 Planner, Builder, Reviewer 역할의 task board로 나누는 방식을 확인합니다.
3. 이어서 `MissionProgressAssessor`가 blocked/high-risk task를 human review request와 next action으로 바꾸는 과정을 읽습니다.
4. 마지막으로 `runOpenAiAgenticMissionControl()`이 typed state를 OpenAI agent input으로 넘기고 fake runner로 검증 가능한 final report를 만드는 경계를 확인합니다.

## 연결되는 패턴

- Chapter 11 Goal Setting and Monitoring: goal contract, success criteria, monitoring signal
- Chapter 13 Human-in-the-Loop: human review request, approval gate
- Chapter 16 Resource-Aware Optimization: risk와 blocker를 실행 경로 선택 신호로 다룸
- Chapter 19 Evaluation and Monitoring: final report와 progress assessment
- Chapter 20 Prioritization: P0/P1 priority와 역할 배정

## 실행

실행 설정은 로컬 Codex 인증 파일을 선택적으로 사용하는 공유 runner 흐름을 따릅니다. 테스트는 fake runner를 주입하므로 네트워크나 실제 모델 호출이 필요 없습니다.

```bash
node --env-file=.env --experimental-strip-types ./21-agentic-mission-control/openai-agentic-mission-control.ts
node --test --experimental-strip-types ./21-agentic-mission-control/*.spec.ts
```

## 단원 핵심

- 목표는 prompt 문자열이 아니라 성공 기준과 관찰 신호를 가진 계약으로 다룹니다.
- task board는 priority, role, dependency, risk, status를 함께 보존합니다.
- high-risk 또는 blocked task는 조용히 넘어가지 않고 human review request로 드러냅니다.
- 테스트는 모델 품질이 아니라 workflow contract와 상태 변환을 검증합니다.
