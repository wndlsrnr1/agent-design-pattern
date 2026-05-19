# Chapter 7 Study Questions: Multi-Agent Collaboration

## 범위 확인

이 문제 세트는 the Agentic Design Patterns book의 Chapter 7, PDF 113-131쪽만 기준으로 만들었습니다. 범위에는 multi-agent collaboration의 필요성, 협업 형태, 적용 사례, agent 간 관계 모델, CrewAI 및 Google ADK Hands-on 코드 설명, At a Glance, Key Takeaways, Conclusion이 포함됩니다.

## 핵심 개념 요약

- Multi-Agent Collaboration은 복잡한 목표를 여러 하위 문제로 나누고, 각 하위 문제를 전문 agent에게 맡기는 패턴입니다.
- 협업은 sequential handoff, parallel processing, debate and consensus, hierarchical structure, expert team, critic-reviewer처럼 여러 형태를 가질 수 있습니다.
- 효과적인 multi-agent system에는 역할과 책임, 통신 채널, task flow 또는 interaction protocol이 필요합니다.
- agent 관계 모델에는 single agent, network, supervisor, supervisor as a tool, hierarchical, custom 모델이 제시됩니다.
- CrewAI 예시는 researcher와 writer가 순차적으로 blog post를 만드는 crew를 보여줍니다.
- Google ADK 예시는 계층 구조, 반복 실행, 순차 파이프라인, 병렬 실행, agent-as-tool 구조를 보여줍니다.
- 이 패턴은 복잡한 연구, 소프트웨어 개발, 창작, 금융 분석, 고객 지원, 공급망, 네트워크 분석처럼 다양한 전문성이 필요한 문제에 적합합니다.

## 문제 세트

### 문제 1
**문제 유형:** 객관식
**난이도:** 중급
**평가 역량:** 기억

**문항**

Chapter 7에서 Multi-Agent Collaboration 패턴이 해결하려는 핵심 한계는 무엇인가?

**선택지**

- A. 단일 agent가 복잡하고 여러 영역이 섞인 task에서 제한될 수 있다는 점
- B. 모든 agent가 반드시 같은 도구를 사용해야 한다는 점
- C. LLM이 항상 병렬 처리만 수행한다는 점
- D. PDF 문서가 코드 실행을 지원하지 않는다는 점

**정답**

A

**해설**

본문은 monolithic agent가 복잡한 multi-domain task에서 한계를 갖기 때문에 여러 전문 agent로 나누는 패턴이 필요하다고 설명합니다.

**오답 해설**

B는 본문과 반대로 agent마다 다른 도구나 지식 기반을 가질 수 있습니다. C는 본문에서 협업 형태 중 하나일 뿐입니다. D는 Chapter 7의 학습 주제가 아닙니다.

**출제 의도**

이 장의 문제의식을 정확히 잡았는지 확인합니다.

---

### 문제 2
**문제 유형:** 객관식
**난이도:** 중급
**평가 역량:** 이해

**문항**

본문 기준으로 task decomposition이란 무엇에 가장 가까운가?

**선택지**

- A. 모든 agent의 출력을 삭제하고 처음부터 다시 실행하는 것
- B. 전체 목표를 작은 하위 문제로 나누고 알맞은 agent에게 배정하는 것
- C. 하나의 agent가 모든 역할을 순서대로 혼자 수행하는 것
- D. 모델 이름만 바꾸어 성능을 높이는 것

**정답**

B

**해설**

본문은 high-level objective를 discrete sub-problems로 나누고 각 문제를 적합한 도구, 데이터 접근, reasoning capability를 가진 agent에게 맡긴다고 설명합니다.

**오답 해설**

A, C, D는 본문에서 말하는 task decomposition의 의미가 아닙니다.

**출제 의도**

multi-agent collaboration의 기본 작동 원리를 이해했는지 확인합니다.

---

### 문제 3
**문제 유형:** 객관식
**난이도:** 중급
**평가 역량:** 이해

**문항**

본문에서 agent 간 communication이 중요한 이유로 가장 알맞은 것은?

**선택지**

- A. agent들이 서로 다른 언어를 쓰면 실행이 불가능하기 때문
- B. 통신이 많을수록 항상 비용이 줄어들기 때문
- C. agent들이 데이터를 교환하고, 하위 task를 위임하고, 행동을 조율해야 최종 결과가 coherent해지기 때문
- D. 통신이 있으면 tool이 전혀 필요 없어지기 때문

**정답**

C

**해설**

본문은 standardized communication protocol과 shared ontology가 있어야 data exchange, delegation, coordination이 가능하다고 설명합니다.

**오답 해설**

A, B, D는 본문에서 단정하지 않은 내용입니다.

**출제 의도**

협업의 품질이 단순 agent 수가 아니라 통신 구조에 달려 있음을 확인합니다.

---

### 문제 4
**문제 유형:** 객관식
**난이도:** 중급
**평가 역량:** 기억

**문항**

다음 중 Chapter 7에 제시된 협업 형태가 아닌 것은?

**선택지**

- A. Sequential Handoffs
- B. Parallel Processing
- C. Debate and Consensus
- D. Single Token Compression

**정답**

D

**해설**

본문은 sequential handoffs, parallel processing, debate and consensus, hierarchical structures, expert teams, critic-reviewer 등을 제시합니다.

**오답 해설**

A, B, C는 모두 본문에 나온 협업 형태입니다.

**출제 의도**

주요 협업 형태 목록을 구분하는지 확인합니다.

---

### 문제 5
**문제 유형:** 객관식
**난이도:** 중급
**평가 역량:** 분석

**문항**

Critic-Reviewer 협업 형태의 핵심 설명으로 가장 적절한 것은?

**선택지**

- A. 모든 agent가 동시에 같은 문장을 반복 생성한다.
- B. 초기 산출물을 만든 뒤 다른 agent가 정책, 보안, 정확성, 품질 등을 비판적으로 검토하고 수정에 반영한다.
- C. supervisor agent가 모든 worker를 사용하지 않고 혼자 최종 결과를 만든다.
- D. tool이 없는 agent만 골라서 병렬로 실행한다.

**정답**

B

**해설**

본문은 critic-reviewer가 plan, draft, answer 같은 초기 산출물을 평가하고, creator 또는 final agent가 feedback을 반영한다고 설명합니다.

**오답 해설**

A, C, D는 critic-reviewer 구조와 맞지 않습니다.

**출제 의도**

품질 향상과 오류 감소를 위한 협업 구조를 이해했는지 확인합니다.

---

### 문제 6
**문제 유형:** 객관식
**난이도:** 중급
**평가 역량:** 적용

**문항**

고객 지원에서 front-line agent가 기본 문의를 처리하고 복잡한 문제를 billing specialist agent에게 넘기는 상황은 어떤 협업 형태와 가장 가깝나?

**선택지**

- A. Custom model only
- B. Single agent
- C. Sequential handoff
- D. Debate and consensus

**정답**

C

**해설**

본문의 고객 지원 예시는 문제 복잡도에 따라 specialist agent로 escalation하는 sequential handoff 사례로 설명됩니다.

**오답 해설**

A와 B는 여러 agent가 없고, D는 토론과 합의가 중심인 구조입니다.

**출제 의도**

개념을 적용 사례에 연결하는 능력을 확인합니다.

---

### 문제 7
**문제 유형:** 객관식
**난이도:** 중급
**평가 역량:** 기억

**문항**

본문에서 multi-agent system의 기본 구성 요소로 설명한 것에 해당하지 않는 것은?

**선택지**

- A. agent roles and responsibilities
- B. communication channels
- C. task flow 또는 interaction protocol
- D. 모든 agent의 동일한 backstory

**정답**

D

**해설**

본문은 역할과 책임, 통신 채널, task flow 또는 interaction protocol을 기본 요소로 설명합니다.

**오답 해설**

A, B, C는 모두 본문에서 확인됩니다.

**출제 의도**

시스템 설계 요소를 기억하는지 확인합니다.

---

### 문제 8
**문제 유형:** 객관식
**난이도:** 중급
**평가 역량:** 분석

**문항**

Supervisor 모델의 장점과 위험을 가장 균형 있게 설명한 것은?

**선택지**

- A. 중앙 조율로 관리가 쉬워질 수 있지만 supervisor가 병목이나 단일 실패 지점이 될 수 있다.
- B. 중앙 agent가 없으므로 모든 통신 비용이 사라진다.
- C. worker agent가 존재하지 않아 task allocation이 필요 없다.
- D. 모든 문제에서 custom 모델보다 항상 우월하다.

**정답**

A

**해설**

본문은 supervisor가 communication, task allocation, conflict resolution의 허브가 되지만 single point of failure와 bottleneck 위험을 갖는다고 설명합니다.

**오답 해설**

B와 C는 supervisor 모델 설명과 반대입니다. D는 본문에서 단정하지 않습니다.

**출제 의도**

모델별 trade-off를 이해했는지 확인합니다.

---

### 문제 9
**문제 유형:** 객관식
**난이도:** 중급
**평가 역량:** 이해

**문항**

Network 모델의 특징으로 가장 적절한 것은?

**선택지**

- A. 반드시 한 supervisor가 모든 요청을 승인한다.
- B. 여러 agent가 peer-to-peer로 정보, 자원, task를 공유할 수 있다.
- C. 단일 agent가 외부와 통신하지 않는다.
- D. 계층이 여러 단계로 고정되어 있다.

**정답**

B

**해설**

Network 모델은 decentralized fashion으로 agent들이 직접 상호작용하는 구조로 설명됩니다.

**오답 해설**

A는 supervisor 모델, C는 single agent, D는 hierarchical 모델에 가깝습니다.

**출제 의도**

interrelationship model을 구분하는 능력을 확인합니다.

---

### 문제 10
**문제 유형:** 객관식
**난이도:** 중급
**평가 역량:** 이해

**문항**

Custom 모델이 필요한 상황으로 본문에 가장 가까운 것은?

**선택지**

- A. 항상 가장 단순한 구조만 필요할 때
- B. agent가 하나뿐이고 외부 통신이 전혀 없을 때
- C. 특정 문제 요구사항에 맞춰 기존 모델을 섞거나 새로운 구조를 설계해야 할 때
- D. communication protocol을 고려할 필요가 없을 때

**정답**

C

**해설**

본문은 custom model이 문제나 application 요구사항에 맞춰 unique interrelationship and communication structures를 만들 수 있다고 설명합니다.

**오답 해설**

A와 B는 custom 모델의 동기와 거리가 있고, D는 본문에서 custom 모델일수록 communication protocol과 coordination을 신중히 고려해야 한다고 설명합니다.

**출제 의도**

custom 구조의 필요성을 이해했는지 확인합니다.

---

### 문제 11
**문제 유형:** 객관식
**난이도:** 중급
**평가 역량:** 적용

**문항**

소프트웨어 개발에서 requirements analyst, code generator, tester, documentation writer가 서로 산출물을 넘기는 구조는 본문 기준으로 어떤 장점과 연결되는가?

**선택지**

- A. 코드 생성 agent 하나만 있으면 항상 충분하다.
- B. 문서화 agent는 task flow에 포함될 수 없다.
- C. 테스트 agent는 critic-reviewer와 관련이 없다.
- D. 다양한 전문 역할을 분리해 복잡한 결과물을 만들고 검증할 수 있다.

**정답**

D

**해설**

본문은 software development 예시에서 여러 역할의 agent가 출력을 주고받아 component를 만들고 검증할 수 있다고 설명합니다.

**오답 해설**

A, B, C는 본문 내용과 맞지 않습니다.

**출제 의도**

적용 사례와 패턴의 장점을 연결합니다.

---

### 문제 12
**문제 유형:** 객관식
**난이도:** 중급
**평가 역량:** 이해

**문항**

Chapter 7의 rule of thumb에 따르면 이 패턴을 쓰기 좋은 상황은?

**선택지**

- A. task가 single agent에게 너무 복잡하고, 전문 skill이나 tool이 필요한 distinct sub-task로 나뉠 수 있을 때
- B. task가 하나의 매우 단순한 문자열 변환일 때
- C. 어떤 agent도 서로 결과를 주고받을 필요가 없을 때
- D. 전문 역할이 오히려 방해가 될 때

**정답**

A

**해설**

At a Glance의 rule of thumb은 복잡한 task, 분해 가능한 sub-task, specialized skills or tools, parallel processing, structured workflow를 기준으로 제시합니다.

**오답 해설**

B, C, D는 패턴이 필요한 조건과 반대에 가깝습니다.

**출제 의도**

패턴 적용 기준을 확인합니다.

---

### 문제 13
**문제 유형:** 단답형
**난이도:** 중급
**평가 역량:** 기억

**문항**

Chapter 7에서 예시로 든 복잡한 research query의 세 agent 역할을 쓰시오.

**정답**

Research Agent, Data Analysis Agent, Synthesis Agent

**해설**

본문은 정보 검색, 통계 처리, 최종 보고서 생성을 각각 맡는 agent 예시를 제시합니다.

**출제 의도**

역할 분리의 구체적 예시를 기억하는지 확인합니다.

---

### 문제 14
**문제 유형:** 단답형
**난이도:** 중급
**평가 역량:** 이해

**문항**

multi-agent collaboration에서 shared ontology가 필요한 이유를 한 문장으로 설명하시오.

**정답**

agent들이 같은 의미 체계를 기준으로 데이터를 교환하고 task를 위임하며 행동을 조율해 coherent한 최종 결과를 만들기 위해 필요하다.

**해설**

본문은 standardized communication protocol과 shared ontology가 agent 간 exchange, delegation, coordination을 가능하게 한다고 설명합니다.

**출제 의도**

통신 구조의 필요성을 자기 말로 설명하게 합니다.

---

### 문제 15
**문제 유형:** 단답형
**난이도:** 중급
**평가 역량:** 이해

**문항**

Parallel Processing 협업 형태를 간단히 정의하시오.

**정답**

여러 agent가 문제의 서로 다른 부분을 동시에 처리하고, 이후 각 결과를 결합하는 협업 방식이다.

**해설**

본문은 multiple agents가 different parts of a problem을 simultaneously 처리하고 later combined된다고 설명합니다.

**출제 의도**

병렬 협업의 핵심을 확인합니다.

---

### 문제 16
**문제 유형:** 단답형
**난이도:** 중급
**평가 역량:** 기억

**문항**

CrewAI Hands-on 코드에서 두 agent의 역할 이름을 쓰시오.

**정답**

Senior Research Analyst, Technical Content Writer

**해설**

PDF의 CrewAI 코드 설명과 코드 블록은 researcher와 writer agent를 이 두 역할로 정의합니다.

**출제 의도**

코드 예시의 agent 분리를 확인합니다.

---

### 문제 17
**문제 유형:** 단답형
**난이도:** 중급
**평가 역량:** 분석

**문항**

CrewAI 코드에서 writing_task가 research_task의 결과에 의존한다는 것을 보여주는 설정은 무엇인가?

**정답**

writing_task의 context에 research_task가 들어간다.

**해설**

코드 설명은 writing task가 research task output에 의존한다고 말하고, 코드에는 context=[research_task]가 제시됩니다.

**출제 의도**

sequential collaboration이 코드에서 어떻게 표현되는지 확인합니다.

---

### 문제 18
**문제 유형:** 단답형
**난이도:** 중급
**평가 역량:** 기억

**문항**

Google ADK 계층 구조 예시에서 parent agent 이름과 두 sub-agent 이름을 쓰시오.

**정답**

parent agent는 Coordinator이고, sub-agent는 Greeter와 TaskExecutor이다.

**해설**

코드 설명과 코드 블록은 Coordinator가 Greeter와 TaskExecutor를 sub_agents로 갖는 구조를 보여줍니다.

**출제 의도**

계층 구조 예시의 구성 요소를 확인합니다.

---

### 문제 19
**문제 유형:** 단답형
**난이도:** 중급
**평가 역량:** 이해

**문항**

LoopAgent 예시에서 ConditionChecker가 loop 종료를 신호하는 조건은 무엇인가?

**정답**

session state의 status 값이 "completed"일 때이다.

**해설**

코드 설명은 ConditionChecker가 context.session.state의 status를 확인하고 completed이면 loop 종료를 위한 escalate event를 낸다고 설명합니다.

**출제 의도**

반복 workflow의 종료 조건을 이해했는지 확인합니다.

---

### 문제 20
**문제 유형:** 단답형
**난이도:** 중급
**평가 역량:** 이해

**문항**

SequentialAgent 예시에서 step1의 output_key="data"는 어떤 의미인가?

**정답**

step1의 출력이 session.state["data"]에 저장되어 다음 step이 사용할 수 있다는 의미이다.

**해설**

본문은 step1 response가 data key 아래 state에 저장되고 step2가 이를 사용한다고 설명합니다.

**출제 의도**

state를 통한 단계 간 데이터 전달을 이해했는지 확인합니다.

---

### 문제 21
**문제 유형:** 단답형
**난이도:** 중급
**평가 역량:** 이해

**문항**

ParallelAgent 예시에서 weather_fetcher와 news_fetcher의 결과는 각각 어떤 key에 저장되는가?

**정답**

weather_data와 news_data

**해설**

코드 설명과 코드 블록은 각 agent의 output_key를 weather_data, news_data로 둡니다.

**출제 의도**

병렬 결과가 state에 분리 저장되는 방식을 확인합니다.

---

### 문제 22
**문제 유형:** 단답형
**난이도:** 중급
**평가 역량:** 이해

**문항**

Agent as a Tool 예시에서 AgentTool의 역할을 한 문장으로 설명하시오.

**정답**

한 agent의 능력을 다른 parent agent가 tool처럼 호출할 수 있도록 연결하는 bridge 역할을 한다.

**해설**

본문은 AgentTool이 artist_agent가 image_generator_agent를 tool처럼 사용하게 해주는 bridge라고 설명합니다.

**출제 의도**

agent-as-tool 구조의 핵심을 확인합니다.

---

### 문제 23
**문제 유형:** 서술형
**난이도:** 중급
**평가 역량:** 분석

**문항**

monolithic agent architecture와 multi-agent collaboration architecture를 본문 기준으로 비교하시오.

**정답**

강한 답안은 monolithic agent가 잘 정의된 문제에는 효과적일 수 있지만 복잡한 multi-domain task에서는 한계가 있음을 설명해야 한다. 반면 multi-agent collaboration은 목표를 하위 문제로 나누고 specialized agent에게 배정하며, 통신 프로토콜과 shared ontology로 결과를 조율한다. 또한 modularity, scalability, robustness를 높일 수 있음을 포함해야 한다.

**해설**

본문 도입부는 두 구조의 차이를 명확히 제시합니다.

**출제 의도**

이 장의 전체 문제의식과 해결 방식을 통합적으로 설명하게 합니다.

---

### 문제 24
**문제 유형:** 서술형
**난이도:** 중급
**평가 역량:** 분석

**문항**

Critic-Reviewer 구조가 코드 생성이나 연구 writing에 효과적인 이유를 본문 근거로 설명하시오.

**정답**

강한 답안은 초기 산출물을 만든 뒤 다른 agent 그룹이 정책, 보안, compliance, correctness, quality, organizational alignment를 평가한다는 점을 포함해야 한다. 그 feedback을 creator 또는 final agent가 반영하므로 robustness와 quality가 향상되고 hallucination이나 error 가능성이 줄어든다는 점도 설명해야 한다.

**해설**

본문은 critic-reviewer가 특히 code generation, research writing, logic checking, ethical alignment에 효과적이라고 말합니다.

**출제 의도**

품질 검토 패턴의 목적과 효과를 이해했는지 확인합니다.

---

### 문제 25
**문제 유형:** 서술형
**난이도:** 중급
**평가 역량:** 비교

**문항**

Network 모델과 Supervisor 모델의 차이를 본문 기준으로 비교하시오.

**정답**

강한 답안은 Network가 decentralized peer-to-peer interaction을 통해 정보, 자원, task를 공유하며 resilience가 있지만 communication overhead와 coherent decision-making 관리가 어렵다는 점을 포함해야 한다. Supervisor는 중앙 agent가 communication, task allocation, conflict resolution을 맡아 관리가 쉬워지지만 single point of failure와 bottleneck 위험이 있다는 점을 포함해야 한다.

**해설**

두 모델은 agent 간 통신의 중심성이 다릅니다.

**출제 의도**

관계 모델별 장단점을 비교하게 합니다.

---

### 문제 26
**문제 유형:** 서술형
**난이도:** 중급
**평가 역량:** 적용

**문항**

복잡한 마케팅 캠페인을 multi-agent collaboration으로 설계한다면 본문 예시에 근거해 어떤 agent들을 둘 수 있는지 설명하시오.

**정답**

강한 답안은 market research agent, copywriter agent, graphic design agent, social media scheduling agent처럼 본문에 나온 역할을 포함하고, 각 agent가 조사, 문안 작성, 이미지 생성 도구 사용, 게시 일정 관리를 맡는다고 설명해야 한다.

**해설**

본문의 creative content generation 적용 사례를 실제 설계로 풀어보는 문제입니다.

**출제 의도**

개념을 domain-specific agent 설계로 바꿔보게 합니다.

---

### 문제 27
**문제 유형:** 서술형
**난이도:** 중급
**평가 역량:** 분석

**문항**

Google ADK의 LoopAgent 예시가 단순 sequential pipeline과 다른 점을 설명하시오.

**정답**

강한 답안은 LoopAgent가 sub-agent들을 순서대로 실행하되 조건이 충족될 때까지 반복한다는 점을 포함해야 한다. ConditionChecker가 session state의 status를 확인하고 completed이면 escalate event로 loop를 종료하며, max_iterations=10 같은 반복 제한도 있다는 점을 설명해야 한다.

**해설**

Chapter 7의 LoopAgent 예시는 조건 기반 반복 workflow를 보여줍니다.

**출제 의도**

순차 실행과 반복 실행의 차이를 구분하게 합니다.

---

### 문제 28
**문제 유형:** 서술형
**난이도:** 중급
**평가 역량:** 분석

**문항**

SequentialAgent와 ParallelAgent 예시의 데이터 흐름 차이를 설명하시오.

**정답**

강한 답안은 SequentialAgent에서는 step1의 결과가 session.state["data"]에 저장되고 step2가 이후 그 값을 사용한다고 설명해야 한다. ParallelAgent에서는 weather_fetcher와 news_fetcher가 동시에 실행될 수 있고 각 결과가 weather_data, news_data처럼 별도 key에 저장된다고 설명해야 한다.

**해설**

두 예시는 모두 state를 사용하지만 실행 순서와 결과 수집 방식이 다릅니다.

**출제 의도**

코드 예시를 통해 협업 형태의 차이를 이해했는지 확인합니다.

---

### 문제 29
**문제 유형:** 서술형
**난이도:** 중급
**평가 역량:** 평가

**문항**

Supervisor 모델이 항상 최선이라고 말할 수 없는 이유를 본문 근거로 설명하시오.

**정답**

강한 답안은 supervisor가 중앙 허브로 관리와 통제를 단순화할 수 있지만, 동시에 single point of failure가 되고 많은 subordinates나 complex tasks가 몰리면 bottleneck이 될 수 있다는 점을 설명해야 한다. 따라서 task complexity, number of agents, autonomy, robustness requirements에 따라 적절한 모델을 골라야 한다.

**해설**

본문은 모델 선택이 critical design decision이라고 설명합니다.

**출제 의도**

특정 구조를 무조건적으로 선택하지 않고 trade-off를 판단하게 합니다.

---

### 문제 30
**문제 유형:** 서술형
**난이도:** 중급
**평가 역량:** 종합

**문항**

Chapter 7의 Key Takeaways를 바탕으로 multi-agent collaboration을 한 문단으로 요약하시오.

**정답**

강한 답안은 여러 agent가 common goal을 위해 협력한다는 점, specialized roles와 distributed tasks와 inter-agent communication을 활용한다는 점, sequential handoff, parallel processing, debate, hierarchical structures 같은 형태가 있다는 점, diverse expertise 또는 multiple distinct stages가 필요한 complex problems에 적합하다는 점을 포함해야 한다.

**해설**

이 문제는 Chapter 7의 핵심 정리를 한 번에 재구성하게 합니다.

**출제 의도**

장 전체의 핵심을 자신의 말로 압축하는 능력을 확인합니다.

## 총평

이 문제 세트는 Chapter 7의 핵심 개념 기억, 협업 형태 구분, 관계 모델 비교, Hands-on 코드 예시의 데이터 흐름 이해, 적용 사례 설계 능력을 함께 점검합니다. 복습할 때는 먼저 monolithic agent의 한계와 task decomposition을 정리하고, 그다음 sequential, parallel, hierarchical, critic-reviewer 구조가 각각 어떤 문제에 맞는지 비교해보면 좋습니다. 추가 자료가 있다면 CrewAI와 Google ADK의 실제 실행 예제를 함께 보며 코드와 개념을 연결해보면 이해가 더 단단해집니다.
