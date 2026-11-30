import { categoryClassName, formatPeople } from "../data/recruitments.js";

// 공고 한 건의 요약 정보를 카드로 표시하고 클릭 시 상세 화면을 엽니다.
export default function RecruitmentCard({ recruitment, onOpen }) {
  return (
    <article className="recruitment-card">
      <div className="recruitment-card__top">
        <span className={`category ${categoryClassName(recruitment.category)}`}>
          {recruitment.category}
        </span>
        <span className="days-left">D-{recruitment.daysLeft}</span>
      </div>
      {/* 선택한 공고 객체를 부모에게 전달해 상세 모달을 엽니다. */}
      <button
        className="recruitment-card__title"
        onClick={() => onOpen(recruitment)}
      >
        {recruitment.title}
      </button>
      <p className="recruitment-card__organizer">{recruitment.organizer}</p>
      <p className="recruitment-card__description">{recruitment.description}</p>
      <div className="recruitment-card__bottom">
        <span>♧ &nbsp;{formatPeople(recruitment.people)} 모집</span>
        <button
          className="round-arrow"
          aria-label="공고 상세 보기"
          onClick={() => onOpen(recruitment)}
        >
          →
        </button>
      </div>
    </article>
  );
}
