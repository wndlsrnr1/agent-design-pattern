# Chapter 9 Learning and Adaptation 학습 문제 30개

## 범위 확인

이 문제 세트는 루트 교과서 the Agentic Design Patterns book의 Chapter 9, "Learning and Adaptation" 범위만 근거로 작성했다. 사용 범위는 PDF 154쪽부터 165쪽까지이며, 학습/적응 개념, PPO와 DPO, 실제 적용 사례, SICA, AlphaEvolve, OpenEvolve, 핵심 요약과 결론을 포함한다.

## 핵심 개념 요약

- Learning은 agents가 경험과 데이터를 통해 사고, 행동, 지식을 바꾸는 과정이고, adaptation은 그 결과가 행동이나 지식의 변화로 드러나는 것이다.
- Chapter 9는 reinforcement, supervised, unsupervised, few-shot/zero-shot, online, memory-based learning을 agent 관점에서 구분한다.
- PPO는 policy를 작고 조심스럽게 갱신해 안정성을 확보하고, DPO는 reward model 없이 preference data를 직접 사용해 LLM policy를 조정한다.
- SICA는 과거 버전 archive와 benchmark 성능을 바탕으로 자기 코드를 수정하며 개선하는 self-improving coding agent 사례이다.
- SICA의 sub-agents, asynchronous overseer, structured context window, Docker isolation, observability는 장기 self-improvement를 통제하기 위한 설계 요소이다.
- AlphaEvolve와 OpenEvolve는 LLM 생성, 자동 평가, evolutionary selection을 결합해 알고리즘이나 코드 품질을 반복적으로 개선한다.
- 이 패턴은 변화가 잦고 불확실하거나 개인화와 지속적 성능 개선이 필요한 환경에서 특히 중요하다.

## 문제 세트

문제 번호: 1  
문제 유형: 4지선다 객관식  
난이도: 중급  
평가 역량: 이해  
문항: Chapter 9에서 learning과 adaptation의 관계를 가장 잘 설명한 것은 무엇인가?  
선택지:  
A. learning은 외부 도구 호출이고, adaptation은 도구 호출 결과를 로그에 저장하는 것이다.  
B. learning은 경험과 데이터를 통해 agent가 변하는 과정이고, adaptation은 그 learning이 행동이나 지식 변화로 드러나는 것이다.  
C. learning은 supervised learning에만 해당하고, adaptation은 reinforcement learning에만 해당한다.  
D. learning과 adaptation은 모두 agent가 처음부터 정해진 instruction만 반복하는 능력을 뜻한다.  
정답: B  
해설: 본문은 agents가 새 경험과 데이터를 바탕으로 사고, 행동, 지식을 바꾸며, adaptation은 learning으로부터 생기는 가시적 변화라고 설명한다.  
오답 해설: A는 본문 범위의 정의가 아니고, C는 Chapter 9의 여러 learning 방식 전체를 지나치게 좁힌 설명이다. D는 learning/adaptation이 predefined parameters를 넘어서는 능력이라는 본문 설명과 반대이다.  
출제 의도: Chapter 9의 핵심 용어 관계를 이해했는지 확인한다.

문제 번호: 2  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 기억  
문항: Chapter 9의 "The big picture"에서 agents가 learn and adapt하기 위해 바꿀 수 있다고 한 세 가지 대상은 무엇인가?  
정답: thinking, actions, knowledge이다.  
해설: 본문은 agents가 새로운 경험과 데이터를 바탕으로 thinking, actions, knowledge를 바꾼다고 설명한다.  
출제 의도: 장의 도입부에서 제시한 핵심 표현을 확인한다.

문제 번호: 3  
문제 유형: 4지선다 객관식  
난이도: 중급  
평가 역량: 적용  
문항: 로봇 관절 제어나 게임 캐릭터처럼 연속적인 행동 범위에서 보상과 패널티를 통해 최적 행동을 학습하는 방식으로 본문이 연결한 것은 무엇인가?  
선택지:  
A. Supervised Learning  
B. Unsupervised Learning  
C. Reinforcement Learning  
D. Memory-Based Learning  
정답: C  
해설: 본문은 reinforcement learning을 agents가 actions를 시도하고 positive outcomes에는 rewards, negative outcomes에는 penalties를 받으며 optimal behaviors를 배우는 방식으로 설명한다.  
오답 해설: A는 labeled examples를 통한 입력-출력 연결, B는 unlabeled data의 hidden pattern 발견, D는 과거 경험 recall을 통한 현재 action 조정이다.  
출제 의도: learning 유형을 사례에 적용해 구분한다.

문제 번호: 4  
문제 유형: 서술형  
난이도: 중급  
평가 역량: 분석  
문항: supervised learning과 unsupervised learning을 agent 학습 관점에서 비교하라.  
정답: supervised learning은 labeled examples를 통해 inputs와 desired outputs를 연결하며 decision-making이나 pattern recognition에 쓰인다. unsupervised learning은 labeled data 없이 hidden connections와 patterns를 발견해 insight, organization, environment에 대한 mental map 형성에 도움을 준다.  
해설: 본문은 두 학습 방식을 label의 유무와 agent가 얻는 결과의 차이로 구분한다.  
출제 의도: 비슷해 보이는 학습 유형을 데이터 조건과 용도로 분석하게 한다.

문제 번호: 5  
문제 유형: 4지선다 객관식  
난이도: 중급  
평가 역량: 기억  
문항: LLM 기반 agents가 최소한의 예시나 명확한 instruction만으로 새 task에 빠르게 적응하는 방식은 무엇인가?  
선택지:  
A. Few-Shot/Zero-Shot Learning  
B. Trading Optimization  
C. Docker Containerization  
D. Program Database Sampling  
정답: A  
해설: 본문은 LLM-based agents가 minimal examples 또는 clear instructions로 새 명령이나 상황에 빠르게 반응하는 능력을 few-shot/zero-shot learning으로 설명한다.  
오답 해설: B는 적용 사례 중 하나이고, C는 SICA의 보안 조치이며, D는 OpenEvolve architecture 구성과 관련된다.  
출제 의도: LLM 기반 빠른 적응의 명칭과 의미를 확인한다.

문제 번호: 6  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 이해  
문항: online learning이 dynamic environments에서 중요한 이유를 본문 기준으로 한 문장으로 설명하라.  
정답: agents가 new data로 knowledge를 continuously update해야 real-time reactions와 ongoing adaptation이 가능하기 때문이다.  
해설: 본문은 online learning을 continuous data streams를 처리하는 agents에게 critical하다고 설명한다.  
출제 의도: online learning의 필요성을 상황과 연결한다.

문제 번호: 7  
문제 유형: 4지선다 객관식  
난이도: 중급  
평가 역량: 분석  
문항: PPO의 "clipping" mechanism에 대한 설명으로 가장 적절한 것은 무엇인가?  
선택지:  
A. reward model을 완전히 제거하고 preference data를 직접 policy에 반영한다.  
B. agent가 과거 benchmark archive에서 가장 낮은 점수의 버전을 선택하게 한다.  
C. current policy 주변에 trust region 또는 safe zone을 만들어 너무 큰 policy update를 막는다.  
D. 모든 candidate code file을 Docker container 밖에서 실행하게 한다.  
정답: C  
해설: 본문은 PPO의 clipping이 current policy 주변의 safe zone을 만들고, 너무 다른 update를 막아 stability를 제공한다고 설명한다.  
오답 해설: A는 DPO 설명이고, B는 SICA archive 선택과 반대이며, D는 SICA의 보안 설명과 반대이다.  
출제 의도: PPO 안정성의 핵심 장치를 분석한다.

문제 번호: 8  
문제 유형: 서술형  
난이도: 중급  
평가 역량: 이해  
문항: PPO가 policy를 "small, careful updates"로 갱신하려는 이유를 설명하라.  
정답: PPO는 performance를 개선하면서도 이미 작동하는 strategy에서 너무 멀리 벗어나지 않도록 하려 한다. 급격한 변경은 performance collapse나 catastrophic failures를 일으킬 수 있으므로, clipping을 통해 안정적인 learning을 유도한다.  
해설: 본문은 PPO가 improving performance와 staying close to a known, working strategy 사이의 균형을 잡는다고 설명한다.  
출제 의도: PPO의 설계 의도를 단순 절차가 아니라 안정성 관점으로 이해하게 한다.

문제 번호: 9  
문제 유형: 4지선다 객관식  
난이도: 중급  
평가 역량: 분석  
문항: LLM alignment에서 본문이 설명한 DPO의 특징으로 맞는 것은 무엇인가?  
선택지:  
A. human preference를 reward score로 바꾼 뒤 별도 reward model을 학습시키는 두 단계 방식이다.  
B. preference data를 직접 사용해 preferred response의 확률을 높이고 disfavored response의 확률을 낮추도록 policy를 갱신한다.  
C. continuous action control을 위해 robot joints에만 적용되는 reinforcement learning 알고리즘이다.  
D. labeled examples 없이 hidden pattern을 찾아 mental map을 만드는 방식이다.  
정답: B  
해설: 본문은 DPO가 reward model을 건너뛰고 preference data를 직접 사용해 LLM policy를 update한다고 설명한다.  
오답 해설: A는 PPO-based alignment의 two-step process이고, C는 PPO의 일반적 적용 예시이며, D는 unsupervised learning 설명이다.  
출제 의도: PPO 기반 alignment와 DPO를 구분한다.

문제 번호: 10  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 기억  
문항: PPO 기반 alignment의 two-step process에서 첫 번째 단계로 학습하는 별도 모델은 무엇인가?  
정답: reward model이다.  
해설: 본문은 human feedback data로 human이 새 response에 줄 score를 예측하는 reward model을 먼저 학습한다고 설명한다.  
출제 의도: PPO 기반 alignment 절차의 구성 요소를 확인한다.

문제 번호: 11  
문제 유형: 4지선다 객관식  
난이도: 중급  
평가 역량: 적용  
문항: 개인 사용자의 장기 행동을 분석해 interaction protocols와 response generation을 개선하는 적용 사례는 무엇인가?  
선택지:  
A. Game AI agents  
B. Fraud detection agents  
C. Personalized assistant agents  
D. Robotic and autonomous vehicle agents  
정답: C  
해설: 본문은 personalized assistant agents가 individual user behaviors의 longitudinal analysis를 통해 interaction protocols를 refine한다고 설명한다.  
오답 해설: A는 전략 알고리즘을 동적으로 조정해 game challenge를 높이는 사례이고, B는 fraudulent patterns로 anomaly detection을 개선하는 사례이며, D는 sensor data와 historical action analysis로 navigation과 response를 개선하는 사례이다.  
출제 의도: practical applications를 설명과 연결한다.

문제 번호: 12  
문제 유형: 서술형  
난이도: 중급  
평가 역량: 분석  
문항: Knowledge Base Learning Agents가 RAG를 활용해 새 상황에 더 잘 적응하는 과정을 설명하라.  
정답: Knowledge Base Learning Agents는 RAG를 활용해 problem descriptions와 proven solutions를 담은 dynamic knowledge base를 유지한다. 성공 전략과 겪었던 challenges를 저장하면, 이후 decision-making 때 이를 참조해 이전에 성공한 pattern을 적용하거나 known pitfalls를 피할 수 있다.  
해설: 본문은 Chapter 14의 RAG와 연결해 knowledge base learning이 과거 문제 해결 경험을 재사용하는 방식을 설명한다.  
출제 의도: memory/knowledge 기반 adaptation을 실제 decision-making 흐름으로 해석하게 한다.

문제 번호: 13  
문제 유형: 4지선다 객관식  
난이도: 중급  
평가 역량: 기억  
문항: SICA에 대한 본문 설명으로 맞는 것은 무엇인가?  
선택지:  
A. 한 agent가 다른 agent만 훈련시키고 자기 코드는 바꾸지 않는 전통적 구조이다.  
B. SICA는 modifier이면서 modified entity로서 자신의 source code를 반복적으로 수정한다.  
C. SICA는 reward model 없이 human preference pair만 직접 사용하는 LLM alignment 알고리즘이다.  
D. SICA는 Program Database, Evaluator Pool, LLM Ensembles만으로 구성된 OpenEvolve controller이다.  
정답: B  
해설: 본문은 SICA가 traditional approaches와 달리 modifier와 modified entity를 겸하며 own source code를 수정한다고 설명한다.  
오답 해설: A는 본문에서 대비되는 전통적 접근이고, C는 DPO 설명이며, D는 OpenEvolve architecture 설명이다.  
출제 의도: SICA의 self-improvement 정체성을 파악한다.

문제 번호: 14  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 이해  
문항: SICA가 self-improvement cycle에서 과거 버전 archive를 검토한 뒤 선택하는 버전은 어떤 기준으로 정해지는가?  
정답: benchmark tests에서 가장 높은 performance score를 가진 version을 선택하며, score는 success, time, computational cost를 고려한 weighted formula로 계산된다.  
해설: 본문은 SICA가 archive의 과거 버전과 성능을 검토하고, success/time/cost 기반 weighted score가 가장 높은 버전을 다음 self-modification에 사용한다고 설명한다.  
출제 의도: archive 기반 선택과 benchmark 평가의 관계를 확인한다.

문제 번호: 15  
문제 유형: 4지선다 객관식  
난이도: 중급  
평가 역량: 분석  
문항: SICA의 코드 편집 기능 발전 흐름으로 본문과 가장 잘 맞는 것은 무엇인가?  
선택지:  
A. basic file-overwriting approach에서 Smart Editor, Diff-Enhanced Smart Editor, Quick Overwrite Tool, diff/AST 기반 최적화로 발전했다.  
B. 처음부터 OpenEvolve controller를 사용해 Program Database와 Evaluator Pool만 갱신했다.  
C. reward model hacking을 막기 위해 DPO만 적용하고 코드 편집 도구는 사용하지 않았다.  
D. Smart Editor를 제거하고 모든 변경을 사람이 직접 작성하는 방식으로 되돌아갔다.  
정답: A  
해설: 본문은 SICA가 basic file-overwriting에서 Smart Editor, Diff-Enhanced Smart Editor, Quick Overwrite Tool, Minimal Diff Output Optimization, Context-Sensitive Diff Minimization 등으로 발전했다고 설명한다.  
오답 해설: B는 OpenEvolve와 관련되고, C는 DPO 설명을 잘못 연결한 것이며, D는 self-improvement 사례와 맞지 않는다.  
출제 의도: SICA의 반복 개선 결과를 구조적으로 파악한다.

문제 번호: 16  
문제 유형: 서술형  
난이도: 중급  
평가 역량: 분석  
문항: SICA에서 specialized sub-agents가 필요한 이유를 본문 기준으로 설명하라.  
정답: SICA는 coding, problem-solving, reasoning sub-agents를 호출해 complex tasks를 분해한다. 이 sub-agents는 긴 improvement cycles 동안 LLM의 context length를 관리하고, main agent가 모든 작업을 한 context 안에서 처리하는 부담을 줄이는 데 도움을 준다.  
해설: 본문은 sub-agents를 tool calls처럼 main agent가 호출하며 task decomposition과 context length 관리에 쓰인다고 설명한다.  
출제 의도: SICA architecture에서 multi-agent 구조의 역할을 분석하게 한다.

문제 번호: 17  
문제 유형: 4지선다 객관식  
난이도: 중급  
평가 역량: 이해  
문항: SICA의 asynchronous overseer가 수행하는 역할로 맞는 것은 무엇인가?  
선택지:  
A. labeled examples를 생성해 supervised dataset을 자동으로 확장한다.  
B. SICA의 behavior를 감시해 loops, stagnation, inefficient patterns를 찾고 필요하면 execution을 중단할 수 있다.  
C. Gemini Flash와 Pro 중 어떤 모델이 code proposal을 만들지 무작위로 선택한다.  
D. trading bot의 market data를 실시간으로 수집해 financial returns를 계산한다.  
정답: B  
해설: 본문은 asynchronous overseer가 또 다른 LLM으로서 SICA의 행동을 모니터링하고 loops나 stagnation을 식별하며, notification 또는 cancellation으로 개입할 수 있다고 설명한다.  
오답 해설: A는 supervised learning과 관련되고, C는 AlphaEvolve 모델 ensemble 설명을 잘못 연결한 것이며, D는 trading bot 적용 사례이다.  
출제 의도: self-improving system에서 통제 장치의 필요성을 이해한다.

문제 번호: 18  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 기억  
문항: SICA의 context window 구조에서 System Prompt, Core Prompt, Assistant Messages가 각각 담는 정보의 예를 하나씩 쓰라.  
정답: System Prompt는 agent goals, tool/sub-agent documentation, system instructions를 담는다. Core Prompt는 problem statement나 instruction, open files 내용, directory map을 담는다. Assistant Messages는 reasoning, tool/sub-agent calls와 results, overseer communications를 기록한다.  
해설: 본문은 SICA가 context window를 구조적으로 조직해 efficient information flow와 cost/time reduction을 돕는다고 설명한다.  
출제 의도: context organization의 구성 요소를 정확히 기억하게 한다.

문제 번호: 19  
문제 유형: 4지선다 객관식  
난이도: 중급  
평가 역량: 적용  
문항: SICA처럼 shell commands 실행 능력을 가진 self-improving agent를 host machine과 격리하기 위한 본문상의 보안 조치는 무엇인가?  
선택지:  
A. Docker containerization  
B. Few-shot prompting  
C. Matrix multiplication optimization  
D. Preference pair collection  
정답: A  
해설: 본문은 SICA project가 security를 위해 Docker containerization을 강조하며, host machine으로부터 격리해 inadvertent file system manipulation 같은 위험을 줄인다고 설명한다.  
오답 해설: B는 LLM adaptation 방식, C는 AlphaEvolve 연구 성과, D는 DPO/PPO alignment에 쓰이는 데이터와 관련된다.  
출제 의도: self-modifying agent의 보안 요구를 본문 사례에 적용한다.

문제 번호: 20  
문제 유형: 서술형  
난이도: 중급  
평가 역량: 평가  
문항: SICA 구현에서 observability가 중요한 이유를 event bus와 callgraph를 포함해 설명하라.  
정답: SICA는 interactive webpage를 통해 event bus의 events와 agent callgraph를 시각화한다. 사용자는 individual events, overseer messages, sub-agent traces를 확인하거나 접어 볼 수 있으므로, agent가 어떤 행동을 했는지 투명하게 추적하고 비효율이나 반복 작업을 이해할 수 있다.  
해설: 본문은 transparency와 control을 위해 observability가 필요하다고 설명한다.  
출제 의도: self-improvement에서 감시 가능성과 통제 가능성의 의미를 평가하게 한다.

문제 번호: 21  
문제 유형: 4지선다 객관식  
난이도: 중급  
평가 역량: 기억  
문항: AlphaEvolve에 대한 설명으로 본문과 맞는 것은 무엇인가?  
선택지:  
A. Google이 개발한 AI agent로, Gemini models, automated evaluation systems, evolutionary algorithm framework를 결합해 algorithms를 discover and optimize한다.  
B. Maxime Robeyns 등이 개발한 agent로, 자신의 source code만 수정하고 알고리즘 발견에는 사용되지 않는다.  
C. reward model을 학습하지 않기 위해 preference data를 직접 사용하는 DPO의 다른 이름이다.  
D. labeled examples만 사용해 email sorting을 수행하는 supervised learning framework이다.  
정답: A  
해설: 본문은 AlphaEvolve를 Google의 AI agent로 소개하며 LLMs, automated evaluation, evolutionary algorithm framework를 결합한다고 설명한다.  
오답 해설: B는 SICA 설명이고, C는 DPO 설명이며, D는 supervised learning의 예시에 가깝다.  
출제 의도: AlphaEvolve의 구성과 목적을 확인한다.

문제 번호: 22  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 이해  
문항: AlphaEvolve에서 Gemini Flash와 Gemini Pro의 역할 차이는 무엇인가?  
정답: Flash는 다양한 initial algorithm proposals를 생성하는 데 사용되고, Pro는 더 깊은 analysis와 refinement를 제공한다.  
해설: 본문은 AlphaEvolve가 Gemini model ensemble을 사용하며 Flash와 Pro의 역할을 이처럼 구분한다고 설명한다.  
출제 의도: model ensemble 안의 역할 분담을 이해한다.

문제 번호: 23  
문제 유형: 4지선다 객관식  
난이도: 중급  
평가 역량: 분석  
문항: AlphaEvolve의 반복 개선을 가능하게 하는 feedback source는 무엇인가?  
선택지:  
A. user의 장기 interaction protocol만 수동으로 읽은 결과  
B. proposed algorithms에 대한 automatic evaluation과 predefined criteria 기반 score  
C. Docker container 밖의 file system manipulation 기록  
D. unlabeled data 안의 hidden pattern만으로 만든 mental map  
정답: B  
해설: 본문은 proposed algorithms가 predefined criteria에 따라 자동 평가되고 score를 받으며, 그 evaluation feedback이 solutions를 반복적으로 개선하는 데 쓰인다고 설명한다.  
오답 해설: A는 personalized assistant 사례와 혼동한 것이고, C는 보안 위험이며, D는 unsupervised learning 설명이다.  
출제 의도: evolutionary optimization의 feedback loop를 분석한다.

문제 번호: 24  
문제 유형: 서술형  
난이도: 중급  
평가 역량: 적용  
문항: AlphaEvolve가 practical computing과 fundamental research에 기여한 예를 각각 하나 이상 들어 설명하라.  
정답: practical computing에서는 Google infrastructure 안에서 data center scheduling을 개선해 global compute resource usage를 0.7% 줄였고, TPU용 Verilog code 최적화, Gemini architecture core kernel 23% speed improvement, FlashAttention low-level GPU instructions 최대 32.5% optimization에 기여했다. fundamental research에서는 4x4 complex-valued matrices를 48 scalar multiplications로 처리하는 matrix multiplication 방법을 발견했고, 50개가 넘는 open problems에서 75%는 기존 state-of-the-art를 재발견하고 20%는 기존 solution을 개선했다.  
해설: 본문은 AlphaEvolve의 응용 성과와 연구 성과를 수치와 함께 제시한다.  
출제 의도: 사례를 단순 암기보다 영역별로 분류해 설명하게 한다.

문제 번호: 25  
문제 유형: 4지선다 객관식  
난이도: 중급  
평가 역량: 이해  
문항: OpenEvolve의 특징으로 맞는 것은 무엇인가?  
선택지:  
A. single function만 바꿀 수 있고 전체 code file은 evolve하지 못한다.  
B. LLM-driven code generation, evaluation, selection pipeline을 orchestrate해 programs를 반복적으로 개선한다.  
C. human preference data만 사용하고 evaluator는 포함하지 않는다.  
D. robot joints 제어를 위한 continuous action range 전용 알고리즘이다.  
정답: B  
해설: 본문은 OpenEvolve를 LLM 기반 evolutionary coding agent로 설명하며, code generation, evaluation, selection pipeline을 통해 programs를 지속적으로 개선한다고 한다.  
오답 해설: A는 본문과 반대로 OpenEvolve가 entire code files를 evolve할 수 있다고 설명한다. C는 DPO와 혼동한 것이고, D는 PPO 적용 예시에 가깝다.  
출제 의도: OpenEvolve의 핵심 작동 방식을 이해한다.

문제 번호: 26  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 기억  
문항: OpenEvolve의 internal architecture에서 controller가 orchestrate한다고 본문에 나온 네 구성 요소는 무엇인가?  
정답: program sampler, Program Database, Evaluator Pool, LLM Ensembles이다.  
해설: Fig. 3 설명은 OpenEvolve 내부 architecture가 controller에 의해 관리되며 이 네 요소를 조율한다고 설명한다.  
출제 의도: OpenEvolve architecture의 주요 구성 요소를 기억하게 한다.

문제 번호: 27  
문제 유형: 4지선다 객관식  
난이도: 중급  
평가 역량: 적용  
문항: 본문 속 OpenEvolve 코드 snippet에서 `evolve.run(iterations=1000)`의 의미로 가장 적절한 것은 무엇인가?  
선택지:  
A. 1000개의 reward model을 먼저 학습한다.  
B. 1000개의 labeled examples를 수동으로 분류한다.  
C. evolutionary process를 1000 iterations 실행해 개선된 program version을 찾는다.  
D. SICA overseer가 1000개의 callgraph를 삭제한다.  
정답: C  
해설: 본문은 `evolve.run(iterations=1000)`이 evolutionary process를 시작하고 1000 iterations 동안 더 나은 program version을 찾는다고 설명한다.  
오답 해설: A는 PPO alignment의 reward model과 혼동한 것이고, B는 supervised learning과 혼동한 것이며, D는 본문에 없는 동작이다.  
출제 의도: 코드 snippet의 의미를 본문 설명과 연결한다.

문제 번호: 28  
문제 유형: 서술형  
난이도: 중급  
평가 역량: 평가  
문항: Chapter 9의 "Rule of thumb"을 바탕으로 learning and adaptation pattern을 사용해야 하는 상황을 설명하라.  
정답: 이 패턴은 dynamic, uncertain, evolving environments에서 agents가 동작해야 할 때 사용해야 한다. 특히 personalization, continuous performance improvement, novel situations를 autonomously 처리하는 능력이 필요한 applications에 중요하다.  
해설: 본문은 pre-programmed logic만으로는 새 상황에서 성능이 떨어질 수 있으므로, learning/adaptation mechanisms를 통합해 static agents를 dynamic, evolving systems로 바꾸어야 한다고 설명한다.  
출제 의도: 패턴 적용 조건을 시스템 설계 판단으로 옮기게 한다.

문제 번호: 29  
문제 유형: 4지선다 객관식  
난이도: 중급  
평가 역량: 분석  
문항: Chapter 9 결론에서 multi-agent systems의 coordinated improvement를 위해 tuning data가 반영해야 한다고 한 것은 무엇인가?  
선택지:  
A. final answer만 남기고 각 agent의 중간 입력과 출력은 제거해야 한다.  
B. complete interaction trajectory를 정확히 반영하고, 참여 agent 각각의 inputs와 outputs를 포착해야 한다.  
C. reward model score만 저장하면 interaction trajectory는 필요 없다.  
D. Docker container 내부 파일 목록만 저장하면 충분하다.  
정답: B  
해설: 결론은 multi-agent systems의 coordinated improvement를 위해 tuning data가 complete interaction trajectory와 각 participating agent의 individual inputs and outputs를 capture해야 한다고 설명한다.  
오답 해설: A, C, D는 본문 결론이 강조하는 상호작용 전체 기록의 중요성을 놓친 설명이다.  
출제 의도: learning principles를 multi-agent improvement에 연결한다.

문제 번호: 30  
문제 유형: 서술형  
난이도: 중급  
평가 역량: 종합  
문항: SICA, AlphaEvolve, OpenEvolve를 "생성, 평가, 선택 또는 개선" 관점에서 비교하라.  
정답: SICA는 과거 버전 archive와 benchmark 결과를 보고 가장 성능이 높은 버전을 선택한 뒤 자기 codebase를 수정하고 다시 benchmark에 기록한다. AlphaEvolve는 Gemini Flash/Pro를 포함한 LLM ensemble이 algorithm proposals를 만들고, automated evaluation과 evolutionary framework를 통해 더 나은 algorithms를 찾는다. OpenEvolve는 LLM-driven code generation, evaluation, selection pipeline을 통해 whole code files까지 evolve할 수 있으며 controller가 sampler, database, evaluator pool, LLM ensembles를 조율한다. 세 사례 모두 단순 생성이 아니라 평가 결과를 다음 개선에 연결한다는 공통점이 있다.  
해설: 본문은 learning/adaptation의 고급 사례를 self-modification과 evolutionary optimization의 반복 loop로 제시한다.  
출제 의도: Chapter 9의 대표 사례들을 하나의 adaptation loop 관점으로 통합하게 한다.

## 총평

이 문제 세트는 Chapter 9의 learning/adaptation 정의, 학습 방식 구분, PPO와 DPO의 차이, SICA의 self-improvement 구조, AlphaEvolve와 OpenEvolve의 evolutionary optimization 흐름을 점검한다. 복습할 때는 learning과 adaptation의 차이, PPO의 clipping, DPO의 direct preference use, SICA의 archive/benchmark/overseer, OpenEvolve의 controller 구성 요소를 중심으로 다시 읽으면 좋다. 추가 자료가 있다면 SICA 논문이나 AlphaEvolve/OpenEvolve 자료를 함께 보며 본문 사례의 실제 구현 세부를 확장해 학습할 수 있다.
