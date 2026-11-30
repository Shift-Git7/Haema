import Brand from "./Brand.jsx";

// 상단 로고, 주요 페이지 메뉴, 마이페이지 이동 버튼을 표시합니다.
export default function Header({ page, onNavigate }) {
  return (
    <header className="topbar">
      <div className="topbar__inner">
        <Brand onHome={() => onNavigate("board")} />
        <nav className="topbar__nav" aria-label="주요 메뉴">
          {/* 현재 화면에 해당하는 메뉴에 활성화 표시를 붙입니다. */}
          <button
            className={page === "board" ? "is-active" : ""}
            onClick={() => onNavigate("board")}
          >
            모집 공고
          </button>
          <button
            className={page === "create" ? "is-active" : ""}
            onClick={() => onNavigate("create")}
          >
            공고 작성
          </button>
        </nav>
        {/* 페이지 이동은 부모 App의 공통 이동 함수에 맡깁니다. */}
        <button
          className="account-pill"
          onClick={() => onNavigate("mypage")}
          aria-label="마이페이지 열기"
        >
          <span className="account-pill__avatar">계</span>
          <span>마이페이지</span>
          <span aria-hidden="true">›</span>
        </button>
      </div>
    </header>
  );
}
