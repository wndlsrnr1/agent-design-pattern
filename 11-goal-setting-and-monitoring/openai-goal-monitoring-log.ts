/**
 * 11장 workflow가 상태, 요청, 응답 흐름을 남기는 출력 경계입니다.
 *
 * 호출자/맥락: goal contract, progress monitor, separate reviewer, risk escalation 예제가 옵션으로 주입받습니다.
 *
 * 책임/계약: 이미 prefix가 포함된 한 줄 message를 받아 caller가 정한 출력 방식으로 전달합니다.
 *
 * 데이터 흐름: workflow 내부 로그 문자열 -> logger callback.
 *
 * 부작용: logger 구현에 따라 console 출력, 테스트 배열 기록, 외부 sink 전송이 발생할 수 있습니다.
 *
 * 상태 안전성: type 자체는 상태가 없으며, 저장 여부와 동시성은 주입한 logger 구현이 소유합니다.
 *
 * 설명: workflow는 `logger?.(...)`로 직접 호출합니다. logger가 없으면 로그 없이 같은 domain 흐름을 실행합니다.
 */
export type GoalMonitoringLogger = (message: string) => void;

/**
 * 긴 prompt와 output을 한 줄 로그에 맞게 압축합니다.
 *
 * 호출자/맥락: 11장 workflow runner들이 request, response, state 로그를 만들 때 호출합니다.
 *
 * 사용 시점/목적: prompt나 모델 출력이 길어도 테스트와 CLI에서 흐름만 빠르게 확인하려는 때 사용합니다.
 *
 * 책임/계약: 공백을 단일 공백으로 줄이고, 최대 길이를 넘으면 말줄임표로 자릅니다.
 *
 * 데이터 흐름: 외부 출력값 또는 prompt 문자열 -> compact preview 문자열.
 *
 * 부작용: 없음. 입력 객체를 mutate하지 않습니다.
 *
 * 상태 안전성: 공유 상태가 없는 순수 함수입니다. 같은 입력과 maxLength는 같은 문자열을 반환합니다.
 *
 * 예외/오류: JSON.stringify가 값을 문자열화할 수 없으면 런타임 오류가 전파될 수 있습니다.
 *
 * 반환값: 항상 문자열입니다. 직렬화 결과가 없으면 빈 문자열에서 압축을 시작합니다.
 *
 * 설명: preview는 원본 보존용이 아닙니다. 로그에서 request/response 흐름을 식별하기 위한 축약 표현입니다.
 *
 * @param value 미리보기로 바꿀 값입니다. 문자열이 아니면 JSON 직렬화를 시도합니다.
 * @param maxLength 반환 문자열의 최대 길이입니다. 기본값은 140자입니다.
 * @returns 한 줄 로그에 넣을 compact 문자열입니다.
 */
export function toGoalMonitoringLogPreview(
  value: unknown,
  maxLength: number = 140,
): string {
  const text: string =
    typeof value === "string" ? value : JSON.stringify(value, null, 2) ?? "";
  const compactText: string = text.replace(/\s+/g, " ").trim();
  if (compactText.length <= maxLength) {
    return compactText;
  }

  return `${compactText.slice(0, maxLength - 3)}...`;
}
