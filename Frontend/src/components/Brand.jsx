// 공용 해마 로고를 표시하고, 클릭 시 지정된 홈 이동 동작을 실행합니다.
export default function Brand({ footer = false, onHome }) {
  return (
    <a
      className={`brand${footer ? " brand--footer" : ""}`}
      href="#board"
      aria-label="해마 홈"
      onClick={
        onHome
          ? (event) => {
              // 기본 앵커 이동 대신 부모가 제공한 SPA 화면 이동을 사용합니다.
              event.preventDefault();
              onHome();
            }
          : undefined
      }
    >
      <img
        src="/images/logo.svg"
        alt="해마 로고"
        onError={(event) => {
          // 이미지 경로가 잘못된 경우 깨진 이미지 아이콘을 남기지 않습니다.
          event.currentTarget.style.display = "none";
        }}
      />
    </a>
  );
}
