# 세션 이름표

세션을 새로 열면 이름이 바뀔 수 있다. 바뀌면 이 표를 먼저 고친다.
각 세션의 실제 이름은 그 세션에서 ListAgents를 실행했을 때 첫 줄("This session is ...")로 확인한다.

| 역할 | 세션 이름 | 권장 모델 |
|---|---|---|
| PM | cooking-pm | opus |
| ENGINE | cooking-engine | sonnet |
| UI | cooking-ui | sonnet |

## 지시 흐름
사용자 → PM →(SendMessage)→ ENGINE →(엔진 COMPLETED 시 SendMessage)→ UI
- PM은 ENGINE에게만 지시한다. UI만 고치는 수정 작업만 PM이 UI에게 직접 보낸다.
- ENGINE은 PM 지시 메시지의 `다음:` 줄에 적힌 UI 작업을 UI에게 넘긴다.
- 자동 전달이 되려면 세 세션이 모두 같은 폴더에서 동시에 떠 있어야 한다.


# claude 실행 방법
cd C:\xxxx\cooking    # 폴더 이동 

claude -n cooking-pm        # 1번 창
claude -n cooking-engine    # 2번 창
claude -n cooking-ui        # 3번 창

