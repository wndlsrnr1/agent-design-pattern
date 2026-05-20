# Chapter 10 Model Context Protocol 학습 문제

## 범위 확인

이 문제 세트는 the Agentic Design Patterns book의 Chapter 10, 167-182쪽을 1차 근거로 작성했습니다. 보조 범위는 `10-model-context-protocol/README.md`, 10장 설명 문서 3개, 그리고 로컬 OpenAI TypeScript MCP 예제이며, 전체 30문제 중 24문제는 교재 내용 중심, 6문제는 코드 적용 중심으로 구성했습니다.

## 핵심 개념 요약

- MCP는 LLM 기반 agent가 외부 데이터, 소프트웨어, 운영 작업에 표준 방식으로 접근하도록 돕는 client-server protocol입니다.
- function calling은 특정 application 안의 미리 정의된 함수 호출에 가깝고, MCP는 외부 capability를 발견하고 재사용하는 더 넓은 통신 표준입니다.
- MCP server는 tools, resources, prompts를 공개하고, MCP client는 이를 발견하고 호출해 LLM의 의도를 외부 실행으로 연결합니다.
- MCP를 잘 쓰려면 단순히 기존 API를 감싸는 데서 멈추지 않고, agent가 이해할 수 있는 입력과 출력을 설계해야 합니다.
- 보안, 권한, 오류 처리, transport 방식, tool surface 제한은 MCP 기반 agent 시스템의 안정성과 안전성에 직접 연결됩니다.
- 10장 로컬 TypeScript 예제는 tool discovery, stdio filesystem server, Streamable HTTP greeting server를 통해 교재의 MCP 개념을 OpenAI Agents SDK 흐름으로 옮겨 보여줍니다.

## 문제 세트

문제 번호: 1

문제 유형: 5지선다 객관식

난이도: 중급

평가 역량: 이해

문항: Chapter 10에서 MCP가 필요한 이유를 가장 잘 설명한 것은 무엇인가?

선택지:

A. LLM의 응답을 항상 더 짧게 만들기 위해서이다.
B. LLM 기반 agent가 외부 데이터, 도구, 소프트웨어와 표준 방식으로 연결되게 하기 위해서이다.
C. 모든 API를 LLM 내부 기억으로 복사하기 위해서이다.
D. multimodal generation을 제거하고 text generation만 사용하기 위해서이다.
E. 모델 학습 데이터를 실시간으로 다시 학습시키기 위해서이다.

정답: B

해설: 본문은 agent가 효과적으로 동작하려면 현재 데이터 접근, 외부 소프트웨어 사용, 운영 작업 실행이 필요하며 MCP가 이를 위한 표준 인터페이스를 제공한다고 설명한다.

오답 해설: A는 응답 형식 문제이고, C는 MCP의 역할이 아니다. D는 본문 취지와 반대이며, E는 MCP가 모델 재학습 protocol이라는 뜻이 아니다.

출제 의도: MCP의 기본 목적을 이해했는지 확인한다.

문제 번호: 2

문제 유형: 단답형

난이도: 중급

평가 역량: 기억

문항: 본문에서 MCP가 표준화하려는 외부 capability의 세 가지 범주는 무엇인가?

정답: resources, prompts, tools이다.

해설: Chapter 10은 MCP server가 data resources, interactive prompt templates, actionable tools를 공개하고 MCP client가 이를 소비한다고 설명한다.

출제 의도: MCP server가 공개하는 핵심 구성요소를 확인한다.

문제 번호: 3

문제 유형: 5지선다 객관식

난이도: 중급

평가 역량: 분석

문항: 본문이 legacy API를 그대로 MCP server로 감싸는 방식에 대해 경고하는 이유로 가장 적절한 것은 무엇인가?

선택지:

A. MCP server는 legacy API를 기술적으로 호출할 수 없기 때문이다.
B. legacy API는 반드시 HTTP가 아니라 STDIO만 써야 하기 때문이다.
C. MCP는 항상 PDF만 반환해야 하기 때문이다.
D. 기존 API의 입력과 출력이 agent에게 적합하지 않으면 MCP로 감싸도 유용성이 낮을 수 있기 때문이다.
E. MCP client는 server가 공개한 tool을 발견할 수 없기 때문이다.

정답: D

해설: 본문은 MCP가 agentic interface의 계약을 제공하지만, API의 데이터 형태가 agent-friendly하지 않으면 실제 agent에게는 비효율적일 수 있다고 설명한다.

오답 해설: A와 E는 MCP의 기본 설명과 맞지 않는다. B는 transport를 과도하게 단정한다. C는 본문이 PDF 반환을 오히려 한계 사례로 든다.

출제 의도: MCP 연결 자체와 agent 친화적 API 설계를 구분하게 한다.

문제 번호: 4

문제 유형: 서술형

난이도: 중급

평가 역량: 평가

문항: 문서 저장소 MCP server가 파일을 PDF 그대로 반환하는 사례를 기준으로, agent-friendly API가 왜 중요한지 설명하라.

정답: MCP로 연결되더라도 agent가 반환 데이터를 읽고 처리할 수 없다면 실제 task 수행에는 도움이 적다. PDF 내용을 해석하지 못하는 agent에게 PDF 파일만 반환하는 것보다, Markdown처럼 텍스트로 읽을 수 있는 형태를 제공하는 API가 더 적합하다.

해설: 본문은 MCP가 연결 표준을 제공하지만 데이터의 이해 가능성을 보장하지는 않는다고 설명한다. 따라서 server가 어떤 capability를 공개하는지뿐 아니라, agent가 그 결과를 어떻게 사용할 수 있는지도 설계해야 한다.

출제 의도: MCP의 한계와 API 설계 책임을 함께 평가한다.

문제 번호: 5

문제 유형: 5지선다 객관식

난이도: 중급

평가 역량: 이해

문항: MCP와 tool/function calling의 차이를 가장 잘 설명한 것은 무엇인가?

선택지:

A. function calling은 특정 함수 호출 중심이고, MCP는 외부 capability의 발견과 통신까지 포함하는 표준 protocol이다.
B. MCP는 함수 호출을 전혀 할 수 없고 resources만 읽을 수 있다.
C. function calling은 항상 open standard이고 MCP는 vendor-specific 방식이다.
D. MCP는 LLM 없이도 스스로 user intent를 해석한다.
E. function calling은 client-server architecture이고 MCP는 one-to-one application callback이다.

정답: A

해설: 본문은 function calling을 특정 pre-defined function 실행에 가까운 방식으로, MCP를 discovery, communication, interoperability를 포함하는 더 넓은 protocol로 설명한다.

오답 해설: B는 tools 개념을 제외한다. C와 E는 본문 표의 구분을 뒤집었다. D는 MCP server가 LLM 역할을 대신한다는 뜻이 아니다.

출제 의도: function calling과 MCP의 추상화 수준 차이를 이해한다.

문제 번호: 6

문제 유형: 단답형

난이도: 중급

평가 역량: 이해

문항: 본문 기준으로 function calling이 주로 적합한 상황과 MCP가 더 적합한 상황을 각각 간단히 설명하라.

정답: function calling은 고정된 소수의 특정 함수만 필요한 단순 application에 적합하다. MCP는 다양한 외부 도구와 데이터 소스를 발견하고 재사용해야 하는 복잡하고 상호 연결된 agentic system에 더 적합하다.

해설: Chapter 10은 simple applications에는 specific tools가 충분할 수 있지만, 복잡한 AI system에는 MCP 같은 universal standard가 중요하다고 정리한다.

출제 의도: 두 접근의 사용 맥락을 구분한다.

문제 번호: 7

문제 유형: 5지선다 객관식

난이도: 중급

평가 역량: 분석

문항: 본문 표에서 MCP의 discovery 특징으로 맞는 것은 무엇인가?

선택지:

A. LLM은 대화 시작 전에 hard-coded tool만 사용할 수 있다.
B. MCP server는 client가 capability를 묻지 못하도록 설계된다.
C. MCP client가 server에 질의해 어떤 capability를 제공하는지 동적으로 확인할 수 있다.
D. discovery는 tool/function calling에서만 가능하고 MCP에서는 불가능하다.
E. discovery는 prompt template에만 적용되고 tool에는 적용되지 않는다.

정답: C

해설: 본문은 MCP client가 server를 query해 어떤 tools와 resources를 제공하는지 알 수 있는 just-in-time discovery를 MCP의 장점으로 설명한다.

오답 해설: A는 function calling 쪽 설명에 가깝고, B와 D는 MCP의 핵심 장점과 반대이다. E는 discovery 범위를 지나치게 좁힌다.

출제 의도: MCP의 동적 capability 발견 개념을 확인한다.

문제 번호: 8

문제 유형: 서술형

난이도: 중급

평가 역량: 평가

문항: "MCP는 function calling을 더 복잡하게 이름만 바꾼 것이다"라는 주장에 대해 본문 기준으로 평가하라.

정답: 부정확하다. 둘 다 LLM이 외부 capability를 사용하게 한다는 공통점은 있지만, function calling은 특정 application tool-handling logic에 연결된 직접 호출에 가깝고 MCP는 reusable server, client-server architecture, discovery, standardized communication을 포함한다.

해설: 본문은 MCP가 vendor-specific function calling보다 interoperability와 reusability를 높이는 open standard라고 설명한다. 따라서 MCP를 단순한 함수 호출 wrapper로만 이해하면 핵심을 놓친다.

출제 의도: 두 개념의 공통점과 차이를 균형 있게 설명하게 한다.

문제 번호: 9

문제 유형: 5지선다 객관식

난이도: 중급

평가 역량: 기억

문항: MCP client-server 구조에서 MCP server의 역할로 가장 적절한 것은 무엇인가?

선택지:

A. 사용자의 자연어 요청을 최종적으로 생성하는 core intelligence이다.
B. LLM의 intent를 protocol 요청으로 바꾸는 host application이다.
C. 모델 파라미터를 저장하고 업데이트하는 학습 장치이다.
D. 모든 third-party service를 제거하는 보안 계층이다.
E. 외부 세계로 가는 gateway로서 tools, resources, prompts를 authorized client에게 공개한다.

정답: E

해설: 본문은 MCP server를 external world로 향하는 gateway로 설명하며, 특정 domain의 tools, resources, prompts를 MCP client에게 노출한다고 설명한다.

오답 해설: A는 LLM, B는 MCP client의 역할에 가깝다. C와 D는 본문 범위의 MCP server 역할이 아니다.

출제 의도: MCP 구조에서 server 책임을 구분한다.

문제 번호: 10

문제 유형: 단답형

난이도: 중급

평가 역량: 이해

문항: MCP client는 LLM과 MCP server 사이에서 어떤 중간 역할을 하는가?

정답: LLM의 의도를 MCP 표준에 맞는 요청으로 변환하고, server discovery, connection, communication을 담당한다.

해설: 본문은 MCP client를 LLM을 둘러싼 application 또는 wrapper로 설명한다. client는 LLM의 tool 사용 의도를 formal request로 바꾸고 MCP server와 통신한다.

출제 의도: LLM, client, server의 책임 분리를 이해한다.

문제 번호: 11

문제 유형: 5지선다 객관식

난이도: 중급

평가 역량: 분석

문항: 본문이 설명하는 MCP interaction 흐름으로 가장 적절한 것은 무엇인가?

선택지:

A. third-party service가 LLM에게 직접 prompt를 쓰고, LLM은 server 없이 결과를 저장한다.
B. LLM이 필요를 판단하고, MCP client가 표준 요청을 server에 보내며, server가 실행 후 응답을 돌려준다.
C. MCP server가 사용자 요청을 먼저 생성하고, client가 이를 사람이 읽는 문서로 변환한다.
D. MCP는 tool 실행 결과를 client에게 돌려주지 않고 server 내부에만 저장한다.
E. MCP는 discovery 단계 없이 항상 모든 tool을 실행한다.

정답: B

해설: 본문은 LLM이 외부 action 필요성을 판단하고 request를 만들며, MCP client가 이를 server에 전달하고, server가 인증과 검증 후 실행해 표준 응답을 돌려준다고 설명한다.

오답 해설: A와 C는 책임 방향이 다르다. D는 response and context update 단계를 빠뜨린다. E는 discovery와 선택적 tool 사용을 무시한다.

출제 의도: MCP 실행 흐름을 순서와 책임 기준으로 이해한다.

문제 번호: 12

문제 유형: 서술형

난이도: 중급

평가 역량: 분석

문항: MCP interaction에서 response and context update 단계가 중요한 이유를 설명하라.

정답: server가 action 실행 결과를 표준 응답으로 돌려주면 client는 그 결과를 LLM의 context에 반영할 수 있다. 그래야 LLM이 외부 실행의 성공 여부, 출력값, 다음 단계 판단에 필요한 정보를 바탕으로 task를 이어갈 수 있다.

해설: 본문은 server response가 성공 여부와 관련 출력을 포함하고, client가 이를 LLM에게 전달해 context를 update한다고 설명한다.

출제 의도: MCP가 단순 실행 요청이 아니라 agent loop의 다음 판단과 연결된다는 점을 확인한다.

문제 번호: 13

문제 유형: 5지선다 객관식

난이도: 중급

평가 역량: 기억

문항: 본문 기준으로 resource, tool, prompt의 구분으로 맞는 것은 무엇인가?

선택지:

A. resource는 실행 함수, tool은 정적 데이터, prompt는 transport protocol이다.
B. resource와 tool은 같은 개념이며 prompt만 별도 개념이다.
C. prompt는 인증 정책이고 resource는 server lifecycle이다.
D. resource는 정적 데이터, tool은 action을 수행하는 실행 함수, prompt는 LLM 상호작용을 안내하는 template이다.
E. tool은 오직 database record만 의미한다.

정답: D

해설: Chapter 10은 resource를 static data, tool을 executable function, prompt를 resource나 tool과의 interaction을 구조화하는 template로 설명한다.

오답 해설: A는 resource와 tool을 뒤섞었다. B는 세 개념을 구분하지 않는다. C와 E는 본문 정의와 맞지 않는다.

출제 의도: MCP의 세 구성요소를 정확히 구분한다.

문제 번호: 14

문제 유형: 단답형

난이도: 중급

평가 역량: 이해

문항: MCP의 discoverability가 agent에게 주는 장점을 한 문장으로 설명하라.

정답: agent가 redeploy 없이도 MCP server가 제공하는 새로운 capability를 필요 시점에 발견하고 사용할 수 있게 해 준다.

해설: 본문은 MCP client가 server를 동적으로 query해 available tools와 resources를 알 수 있고, 이 just-in-time discovery가 변화하는 capability에 적응하는 데 유용하다고 설명한다.

출제 의도: 동적 발견이 agent 적응성에 주는 의미를 이해한다.

문제 번호: 15

문제 유형: 5지선다 객관식

난이도: 중급

평가 역량: 적용

문항: MCP security 관점에서 가장 적절한 설계는 무엇인가?

선택지:

A. client별 인증과 권한을 두고, 어떤 server와 action에 접근할 수 있는지 제한한다.
B. 모든 MCP server를 인증 없이 공개해 discovery를 쉽게 만든다.
C. tool 설명만 자세히 쓰면 authorization은 필요 없다.
D. local STDIO transport를 쓰면 모든 보안 문제가 사라진다.
E. server가 가진 모든 tool을 항상 agent에게 공개한다.

정답: A

해설: 본문은 MCP 구현에 authentication과 authorization이 필요하며, 어떤 client가 어떤 server와 action에 접근할 수 있는지 통제해야 한다고 설명한다.

오답 해설: B와 E는 tool/data 노출 위험을 키운다. C는 설명과 권한 통제를 혼동한다. D는 transport 선택만으로 보안이 해결된다는 뜻이 아니다.

출제 의도: MCP capability 노출에서 보안 경계가 필요한 이유를 적용하게 한다.

문제 번호: 16

문제 유형: 서술형

난이도: 중급

평가 역량: 분석

문항: MCP transport mechanism에서 STDIO와 Streamable HTTP/SSE가 각각 어떤 연결 상황에 적합한지 설명하라.

정답: STDIO는 local interaction에서 process 간 통신에 적합하고, Streamable HTTP나 SSE는 remote connection에서 web-friendly하고 지속적인 client-server 통신에 적합하다.

해설: 본문은 local interaction에는 JSON-RPC over STDIO를, remote connection에는 Streamable HTTP와 Server-Sent Events를 transport 예로 든다.

출제 의도: MCP가 capability 계약과 transport 방식을 함께 고려해야 함을 이해한다.

문제 번호: 17

문제 유형: 5지선다 객관식

난이도: 중급

평가 역량: 적용

문항: 본문의 practical use case 중 "agent가 고객 데이터를 조회하고, 개인화 이미지를 만들고, 이메일 초안을 작성해 발송한다"는 사례와 가장 가까운 것은 무엇인가?

선택지:

A. 단일 정적 PDF resource 조회
B. 모델 파라미터 압축
C. complex workflow orchestration
D. prompt 문장 길이 최적화
E. tokenizer vocabulary 교체

정답: C

해설: 본문은 여러 MCP-exposed tools와 data sources를 결합해 고객 데이터 조회, 이미지 생성, 이메일 작성과 발송을 수행하는 예를 complex workflow orchestration으로 설명한다.

오답 해설: A는 일부 resource 조회에 불과하다. B, D, E는 본문 use case의 MCP workflow와 다르다.

출제 의도: MCP가 여러 외부 capability를 조합하는 방식으로 확장됨을 이해한다.

문제 번호: 18

문제 유형: 단답형

난이도: 중급

평가 역량: 기억

문항: 본문에서 MCP practical use case로 제시한 외부 시스템 범주를 세 가지 이상 쓰라.

정답: database integration, generative media orchestration, external API interaction, IoT device control, financial services automation 등이 있다.

해설: Chapter 10은 MCP가 database, generative media service, external API, IoT, financial system 등 다양한 외부 시스템과 agent를 연결할 수 있다고 설명한다.

출제 의도: MCP 적용 범위가 단일 도구 호출보다 넓다는 점을 확인한다.

문제 번호: 19

문제 유형: 5지선다 객관식

난이도: 중급

평가 역량: 이해

문항: MCP가 standardized LLM-to-application communication에 기여하는 방식으로 가장 적절한 것은 무엇인가?

선택지:

A. LLM provider별로 완전히 다른 tool 규격을 더 많이 만들게 한다.
B. LLM과 application 사이의 통신을 사람이 수동으로 매번 번역하게 한다.
C. agent가 외부 시스템과 상호작용하지 못하게 막는다.
D. 모든 application 코드를 MCP server 내부로 복사한다.
E. 외부 capability를 발견하고 사용하는 공통 layer를 제공해 integration overhead를 줄인다.

정답: E

해설: 본문은 MCP가 LLM과 application 사이의 consistent communication layer를 제공해 integration overhead를 줄이고 interoperability를 높인다고 설명한다.

오답 해설: A와 B는 표준화의 방향과 반대이다. C는 MCP의 목적과 맞지 않는다. D는 MCP가 코드 복사 mechanism이라는 뜻이 아니다.

출제 의도: MCP의 표준화 가치와 재사용성을 이해한다.

문제 번호: 20

문제 유형: 서술형

난이도: 중급

평가 역량: 평가

문항: MCP가 database integration이나 financial services automation에 쓰일 때 보안과 오류 처리가 특히 중요한 이유를 설명하라.

정답: 이런 use case는 민감한 데이터 조회, 기록 변경, 거래 실행, 규제 보고처럼 실제 외부 시스템에 영향을 줄 수 있다. 따라서 인증과 권한으로 접근 범위를 제한하고, 실패와 부분 성공을 명확히 처리해 agent가 잘못된 context로 다음 action을 이어가지 않게 해야 한다.

해설: 본문은 MCP가 database, finance 같은 실제 시스템과 연결될 수 있다고 설명하면서 security와 comprehensive error-handling strategy의 필요성을 함께 강조한다.

출제 의도: MCP의 확장성과 운영 위험을 함께 평가한다.

문제 번호: 21

문제 유형: 5지선다 객관식

난이도: 중급

평가 역량: 이해

문항: 교재의 filesystem MCP 예제에서 target folder path를 지정하는 이유로 가장 적절한 것은 무엇인가?

선택지:

A. agent가 모델 이름을 자동으로 바꾸게 하기 위해서이다.
B. filesystem server가 접근할 root directory를 정해 파일 작업 범위를 제한하기 위해서이다.
C. prompt template을 Python package로 변환하기 위해서이다.
D. HTTP server port를 무작위로 고르기 위해서이다.
E. MCP server가 tool discovery를 하지 못하게 하기 위해서이다.

정답: B

해설: 본문 예제는 filesystem MCP server에 absolute folder path를 넘기며, 이 directory가 agent의 file system operations root가 된다고 설명한다.

오답 해설: A, C, D는 folder boundary와 무관하다. E는 MCP discovery의 목적과 반대이다.

출제 의도: filesystem capability에서 접근 범위 제한의 의미를 이해한다.

문제 번호: 22

문제 유형: 단답형

난이도: 중급

평가 역량: 기억

문항: 교재에서 `npx`를 MCP server 실행과 함께 설명하는 이유는 무엇인가?

정답: `npx`가 npm registry의 Node.js package를 global install 없이 직접 실행할 수 있어 community MCP server를 실행하는 데 자주 쓰이기 때문이다.

해설: 본문은 `npx`를 npm package runner로 설명하며, `@modelcontextprotocol/server-filesystem` 같은 MCP server package를 실행하는 예를 제시한다.

출제 의도: 교재 filesystem MCP 예제의 실행 방식과 도구 선택을 이해한다.

문제 번호: 23

문제 유형: 서술형

난이도: 중급

평가 역량: 분석

문항: FastMCP가 MCP server 개발에서 제공하는 장점을 본문 기준으로 설명하라.

정답: FastMCP는 protocol boilerplate를 줄이고, Python decorator로 tools, resources, prompts를 빠르게 정의하게 해 준다. 또한 function signature, type hint, docstring을 이용해 schema를 자동 생성하므로 사람이 직접 interface specification을 작성할 때 생기는 설정 부담과 오류를 줄인다.

해설: 본문은 FastMCP를 high-level Python framework로 설명하며, core logic에 집중하게 하고 schema generation을 자동화한다는 점을 강조한다.

출제 의도: MCP server 구현 편의성과 schema 생성의 의미를 이해한다.

문제 번호: 24

문제 유형: 단답형

난이도: 중급

평가 역량: 이해

문항: FastMCP greeting 예제에서 agent가 `greet` tool을 사용하기 위해 필요한 client-side 설정의 핵심은 무엇인가?

정답: 실행 중인 FastMCP server의 URL을 HttpServerParameters에 설정하고, 필요하면 `tool_filter`로 `greet`처럼 사용할 tool을 제한하는 것이다.

해설: 본문은 ADK agent가 FastMCP server 주소에 연결하고, `tool_filter=['greet']`로 노출 tool을 제한할 수 있다고 설명한다.

출제 의도: HTTP 기반 MCP server 소비 흐름과 tool 제한을 이해한다.

문제 번호: 25

문제 유형: 5지선다 객관식

난이도: 중급

평가 역량: 적용

문항: 로컬 `openai-mcp-tool-discovery.ts` 예제가 교재의 MCP discovery 개념을 코드로 옮긴 방식으로 가장 적절한 것은 무엇인가?

선택지:

A. MCP server 내부 함수를 모두 모델 context에 복사한다.
B. filesystem folder의 모든 파일을 미리 읽어 prompt에 붙인다.
C. HTTP endpoint를 열지 않으면 tool 목록을 만들 수 없게 한다.
D. MCP server가 `listTools()`로 공개한 tool schema를 읽고, OpenAI Agents SDK에서 agent가 사용할 tool surface로 변환한다.
E. function calling과 MCP를 동일한 이름의 함수로 합친다.

정답: D

해설: 로컬 discovery 예제는 fake MCP server가 공개한 tool definition을 조회하고, 이를 OpenAI agent에서 사용할 수 있는 function tool 형태로 연결하는 흐름을 보여준다. 이는 교재의 dynamic discovery와 standardized capability exposure를 코드로 확인하는 예제이다.

오답 해설: A는 내부 구현 전체 공개라는 오해이다. B는 filesystem 예제와도 다르다. C는 discovery가 반드시 HTTP transport에만 의존한다는 뜻이 아니다. E는 두 개념의 차이를 지운다.

출제 의도: 교재의 discovery 개념이 코드에서 어떤 책임으로 표현되는지 적용한다.

문제 번호: 26

문제 유형: 단답형

난이도: 중급

평가 역량: 분석

문항: 로컬 코드에서 raw capability와 agent-visible tool surface를 구분하는 이유를 교재의 security/discoverability 관점으로 설명하라.

정답: raw capability는 server가 제공할 수 있는 전체 tool 범위이고, agent-visible tool surface는 현재 run에서 모델에게 실제로 노출할 범위이다. 둘을 구분하면 server capability는 발견하되 목적과 권한에 맞게 필요한 tool만 노출할 수 있어 보안과 제어가 쉬워진다.

해설: 교재는 MCP discovery의 장점과 security/authorization의 필요성을 함께 설명한다. 로컬 코드의 filtered tool surface는 이 두 요구를 동시에 보여준다.

출제 의도: discovery와 권한 제한이 상충하지 않고 함께 설계되어야 함을 이해한다.

문제 번호: 27

문제 유형: 서술형

난이도: 중급

평가 역량: 적용

문항: 로컬 stdio filesystem 예제의 folder boundary가 교재의 filesystem MCP 예제와 어떻게 연결되는지 설명하라.

정답: 교재는 filesystem MCP server에 absolute folder path를 넘겨 해당 directory를 파일 작업의 root로 삼는다고 설명한다. 로컬 TypeScript 예제도 filesystem MCP server를 command와 args로 구성하면서 관리 대상 folder를 명시해 agent의 파일 접근 범위를 제한한다.

해설: 이 연결은 MCP가 강력한 외부 capability를 제공하더라도 server가 접근할 resource boundary를 명확히 해야 한다는 교재의 설계 의도를 코드에서 보여준다.

출제 의도: filesystem MCP의 안전한 범위 제한을 교재와 코드 사이에서 연결한다.

문제 번호: 28

문제 유형: 단답형

난이도: 중급

평가 역량: 이해

문항: 로컬 MCP 예제들이 `connect()`와 `close()` lifecycle을 명시적으로 다루는 이유는 무엇인가?

정답: MCP server는 local process나 remote endpoint 같은 외부 연결일 수 있으므로 agent 실행 전 연결을 준비하고, 성공이나 실패와 관계없이 실행 후 resource를 정리해야 하기 때문이다.

해설: 교재는 STDIO와 HTTP 같은 transport mechanism을 설명하고, 로컬 코드는 server 연결과 정리를 실행 흐름에 포함해 MCP가 단순 in-process 함수가 아니라 외부 통신 상대임을 보여준다.

출제 의도: MCP server lifecycle을 외부 resource 관리 관점에서 이해한다.

문제 번호: 29

문제 유형: 서술형

난이도: 중급

평가 역량: 분석

문항: 로컬 Streamable HTTP greeting 예제에서 provider와 consumer를 구분해야 하는 이유를 교재의 FastMCP server/client 예제와 연결해 설명하라.

정답: 교재의 FastMCP 예제에서는 server가 `greet` tool을 HTTP로 제공하고, agent는 server URL을 설정해 그 tool을 소비한다. 로컬 TypeScript 예제도 MCP SDK server는 tool을 제공하는 쪽이고, OpenAI Agents SDK의 Streamable HTTP server wrapper는 agent가 endpoint에 연결해 tool을 쓰는 소비자 쪽이다. 이 구분을 해야 tool 구현 책임과 agent 연결 책임을 혼동하지 않는다.

해설: MCP는 client-server architecture이므로 server 구현과 client wrapper를 같은 객체처럼 보면 transport, endpoint, tool registration, agent execution 책임이 흐려진다.

출제 의도: HTTP MCP 연결에서 제공자와 소비자 책임을 구분한다.

문제 번호: 30

문제 유형: 단답형

난이도: 중급

평가 역량: 평가

문항: 로컬 테스트가 실제 외부 MCP server 없이 fake server나 fake runner로 검증하는 계약은 무엇인가?

정답: agent에 MCP server가 올바르게 연결되는지, discovery/filtering 결과가 의도한 tool surface를 만드는지, 그리고 `connect -> run -> close` lifecycle 순서가 지켜지는지 같은 통합 계약이다.

해설: 교재의 MCP 예제는 외부 system 연결을 다루지만, 로컬 테스트는 실제 filesystem process나 HTTP listener를 항상 띄우지 않고도 중요한 agent-server wiring과 lifecycle을 검증한다.

출제 의도: 외부 의존성 없이도 MCP integration의 핵심 계약을 테스트할 수 있음을 이해한다.

## 총평

이 문제 세트는 Chapter 10의 MCP 개념을 먼저 이해하고, 그 개념이 로컬 OpenAI TypeScript 예제에서 어떻게 구현 책임으로 옮겨졌는지 확인하도록 구성했습니다. 복습할 때는 MCP와 function calling의 차이, client-server 구조, tools/resources/prompts 구분, agent-friendly API 설계, security와 transport, filesystem/FastMCP 예제의 연결 방식을 중점적으로 보면 좋습니다.
