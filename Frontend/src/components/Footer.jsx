import Brand from "./Brand.jsx";

// 페이지 하단 안내와 로고를 표시하고 로고 클릭 시 게시판으로 이동합니다.
export default function Footer({ onNavigate }) {
  return (
    <footer className="footer">
      <div className="footer__inner">
        {/* 공용 로고 컴포넌트를 재사용하고 클릭하면 게시판으로 돌아갑니다. */}
        <Brand footer onHome={() => onNavigate("board")} />
        <p>대덕소프트웨어마이스터고등학교 학생의 도전이 좋은 팀을 만나는 곳</p>
        <small>© {new Date().getFullYear()} 해마</small>
      </div>
    </footer>
  );
}
