import { useState } from "react";

// 로그아웃 또는 회원 탈퇴를 확인하고 처리 결과를 모달에 표시합니다.
export default function AccountActionModal({ mode, onClose, onConfirm }) {
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  // mode 값으로 로그아웃 확인과 회원 탈퇴 확인 화면을 구분합니다.
  const isWithdraw = mode === "withdraw";

  // 확인 버튼을 눌렀을 때 계정 작업을 요청하고 실패 메시지를 표시합니다.
  async function submit(event) {
    event.preventDefault();
    setError("");
    // 처리 중에는 확인 버튼과 바깥 클릭 닫기를 막아 중복 동작을 방지합니다.
    setIsSubmitting(true);
    try {
      // 부모 컴포넌트의 로그아웃 또는 탈퇴 요청을 실행합니다.
      await onConfirm();
    } catch (requestError) {
      setError(requestError.message || "요청을 처리하지 못했어요.");
      // 실패 시 다시 시도할 수 있도록 제출 잠금을 해제합니다.
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        // 요청 처리 중에는 바깥 영역 클릭으로 모달이 닫히지 않게 합니다.
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <section
        className="detail-modal account-action-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-action-title"
      >
        <header className="detail-modal__banner">
          <button
            className="modal-close"
            onClick={onClose}
            aria-label="닫기"
            disabled={isSubmitting}
          >
            ×
          </button>
          <p className="eyebrow">ACCOUNT</p>
          <h2 id="account-action-title">
            {isWithdraw ? "회원 탈퇴" : "로그아웃"}
          </h2>
          <p>
            {isWithdraw
              ? "탈퇴하면 계정과 활동 정보를 복구할 수 없어요."
              : "현재 계정에서 로그아웃할까요?"}
          </p>
        </header>
        <form className="account-action-body" onSubmit={submit}>
          {isWithdraw ? (
            <p className="account-action-message">
              회원 탈퇴 후에는 계정과 활동 정보를 복구할 수 없어요.
            </p>
          ) : (
            <p className="account-action-message">
              다시 이용하려면 로그인해야 해요.
            </p>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button
              type="button"
              className="button button--outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              취소
            </button>
            <button
              className={`button ${isWithdraw ? "button--outline button--danger" : "button--primary"}`}
              disabled={isSubmitting}
            >
              {isSubmitting ? "처리 중…" : isWithdraw ? "탈퇴하기" : "로그아웃"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
