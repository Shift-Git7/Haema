import { categoryClassName, formatPeople } from "../data/recruitments.js";

// 선택한 모집 공고의 상세 정보와 지원 버튼을 모달로 보여줍니다.
export default function RecruitmentModal({
  recruitment,
  onClose,
  onApply,
  isOwner = false,
}) {
  // 선택된 공고가 없으면 모달 자체를 렌더링하지 않습니다.
  if (!recruitment) return null;
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        // 모달 바깥 배경을 눌렀을 때만 닫고, 내용 영역 클릭은 유지합니다.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
      >
        <div className="detail-modal__banner">
          <button className="modal-close" onClick={onClose} aria-label="닫기">
            ×
          </button>
          <span
            className={`category ${categoryClassName(recruitment.category)}`}
          >
            {recruitment.category} · D-{recruitment.daysLeft}
          </span>
          <h2 id="detail-title">{recruitment.title}</h2>
          <p>{recruitment.organizer}</p>
        </div>
        <div className="detail-modal__body">
          <div>
            <h3>모집 내용</h3>
            <p>{recruitment.content}</p>
            <h3>원문 대회 URL</h3>
            <a
              className="text-link"
              href={recruitment.url}
              target="_blank"
              rel="noreferrer"
            >
              대회 공식 페이지 바로가기 ↗
            </a>
            <h3>연락 수단</h3>
            <p>{recruitment.contact}</p>
          </div>
          <aside className="apply-panel">
            <p>
              모집 인원 <strong>{formatPeople(recruitment.people)}</strong>
            </p>
            <p>
              모집 마감 <strong>D-{recruitment.daysLeft}</strong>
            </p>
            {/* 작성자는 본인 공고에 지원할 수 없도록 버튼을 막습니다. */}
            <button
              className="button button--primary"
              disabled={isOwner}
              onClick={() => onApply(recruitment)}
            >
              {isOwner ? (
                "내가 작성한 공고예요"
              ) : (
                <>
                  지원하기 <span>→</span>
                </>
              )}
            </button>
            {isOwner && (
              <p className="owner-note">작성한 공고에는 지원할 수 없어요.</p>
            )}
          </aside>
        </div>
      </section>
    </div>
  );
}
