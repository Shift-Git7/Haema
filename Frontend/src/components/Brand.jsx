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
          event.currentTarget.style.display = "none";
        }}
      />
    </a>
  );
}
