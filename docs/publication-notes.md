# Publication Notes

이 repository는 깔끔한 공개 portfolio 스냅샷으로 준비되었습니다.

## Included

- `01`부터 `21`까지의 Chapter 폴더.
- 대표적인 TypeScript/Python 예제.
- Pattern 설명, 학습 질문 및 deterministic 테스트.
- 테스트가 라이브 모델 호출을 대체할 수 있도록 하는 공유 런타임 seams.
- Placeholder 설정만 포함된 `.env.example`.

## Excluded

- 이전 Git 이력 및 원격 저장소 (remotes).
- 로컬 비밀 파일 및 API 키.
- 종속성 디렉터리 및 빌드 결과물 (artifacts).
- 로컬 agent workspace 디렉터리 및 에디터 상태.
- 생성된 이미지 및 임시 실험 출력 결과.
- 원본 저작권 책 PDF.

학습 자료는 repository에 복사되지 않고 링크로 참조됩니다: [Agentic Design Patterns, Springer](https://link.springer.com/book/10.1007/978-3-032-01402-3).

## Secret handling

실제 API 키가 원격 repository에 푸시된 적이 있다면, 워킹 트리를 정리하는 것만으로는 충분하지 않습니다. 해당 키를 폐기하거나 교체한 다음, 호스팅 제공자의 지침에 따라 원격 이력에서 민감한 데이터를 제거하세요.

유용한 참고 자료:

- [GitHub ignoring files](https://docs.github.com/en/get-started/git-basics/ignoring-files)
- [GitHub removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)

## Verification before publishing

```bash
npm ci
npm run typecheck
npm test
python3 -m compileall -q 01-prompts-chaining 02-routing-patterns 03-paralleization 04-reflection 05-tool
```

이러한 확인 과정을 거친 후, 깔끔한 초기 커밋을 생성하기 전에 비밀스러운 값이나 로컬 전용 artifacts가 있는지 최종 검사를 실행하세요.
