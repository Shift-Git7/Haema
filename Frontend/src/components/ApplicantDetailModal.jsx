// 지원자의 자기소개와 현재 지원 상태를 상세 모달로 보여줍니다.
export default function ApplicantDetailModal({ applicant, onClose }) {
  // 선택된 지원자가 없으면 상세 모달을 그리지 않습니다.
  if (!applicant) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        // 바깥 배경을 눌렀을 때만 닫아 상세 내용 클릭과 구분합니다.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="detail-modal applicant-profile-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="applicant-detail-title"
      >
        <header className="detail-modal__banner">
          <button className="modal-close" onClick={onClose} aria-label="닫기">
            ×
          </button>
          <p className="eyebrow">APPLICATION</p>
          <h2 id="applicant-detail-title">지원서 내용</h2>
          <p>{applicant.statusLabel ?? applicant.status}</p>
        </header>
        <div className="applicant-profile-body">
          <section>
            <h3>지원 자기소개</h3>
            <p className="applicant-profile-body__intro">
              {applicant.introduction || "작성한 내용이 없습니다."}
            </p>
          </section>
          <section>
            <h3>전공</h3>
            <p>{applicant.major || "회원가입 시 입력하지 않았습니다."}</p>
          </section>
          <section>
            <h3>수상 경력</h3>
            <p>{applicant.awards || "회원가입 시 입력하지 않았습니다."}</p>
          </section>
          <button className="button button--outline" onClick={onClose}>
            닫기
          </button>
        </div>
      </section>
    </div>
  );
}
