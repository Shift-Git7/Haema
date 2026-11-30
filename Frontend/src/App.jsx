"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import RecruitmentCard from "./components/RecruitmentCard.jsx";
import RecruitmentModal from "./components/RecruitmentModal.jsx";
import ApplyModal from "./components/ApplyModal.jsx";
import ApplicantDetailModal from "./components/ApplicantDetailModal.jsx";
import AccountActionModal from "./components/AccountActionModal.jsx";
import Brand from "./components/Brand.jsx";
import { categoryClassName } from "./data/recruitments.js";
import {
  API_BASE_URL,
  ACCESS_TOKEN_KEY,
  USER_ID_KEY,
  apiRequest,
  clearAuthStorage,
  getApplicationStatusLabel,
  getRecruitmentForm,
  mapBoard,
  readRawStorage,
} from "./api.js";

// 페이지의 작은 제목과 큰 제목, 오른쪽 작업 버튼을 공통으로 보여줍니다.
function PageHeading({ eyebrow, title, children }) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
      </div>
      {children}
    </div>
  );
}

// 검색, 정렬, 더보기 기능과 함께 모집 공고 목록을 보여줍니다.
function BoardPage({
  recruitments,
  onCreate,
  onOpen,
  onLogin,
  error,
  loading,
  authenticated,
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("latest");
  const [visibleCount, setVisibleCount] = useState(6);
  // 검색어가 바뀌면 더보기로 늘어난 목록을 처음 표시 개수로 되돌립니다.
  useEffect(() => setVisibleCount(6), [query]);
  // 검색어나 정렬 방식이 바뀔 때만 공고 목록을 다시 계산합니다.
  const visibleRecruitments = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return recruitments
      .filter(
        (item) =>
          !normalizedQuery ||
          `${item.title} ${item.organizer}`
            .toLocaleLowerCase()
            .includes(normalizedQuery),
      )
      .sort((a, b) =>
        sort === "deadline"
          ? a.daysLeft - b.daysLeft
          : b.createdAt - a.createdAt,
      );
  }, [recruitments, query, sort]);
  // 더보기로 지정한 개수까지만 실제 카드 목록에 표시합니다.
  const shownRecruitments = visibleRecruitments.slice(0, visibleCount);

  return (
    <main className="main-content" id="board" aria-busy={loading}>
      <PageHeading eyebrow="RECRUITMENT BOARD" title="모집 공고">
        <button className="button button--primary" onClick={onCreate}>
          <span>＋</span> 공고 작성
        </button>
      </PageHeading>
      <section className="filter-bar" aria-label="공고 검색">
        <label className="search-box">
          <span aria-hidden="true">⌕</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="대회명 또는 공고 제목으로 검색"
            aria-label="대회명 또는 공고 제목으로 검색"
          />
        </label>
      </section>
      <div className="results-row">
        <span>
          전체 <strong>{visibleRecruitments.length}개</strong>의 공고
        </span>
        <label>
          <span className="sr-only">정렬 순서</span>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="latest">최신 등록순</option>
            <option value="deadline">마감 임박순</option>
          </select>
        </label>
      </div>
      {/* 오류, 로딩, 결과 있음, 결과 없음 상태를 구분해 안내합니다. */}
      {error ? (
        <div className="empty-state">
          <strong>공고를 불러오지 못했어요.</strong>
          <span>{error}</span>
          <button className="button button--outline" onClick={onLogin}>
            로그인 화면으로
          </button>
        </div>
      ) : loading ? (
        <div className="empty-state" role="status" aria-live="polite">
          <strong>공고를 불러오는 중이에요.</strong>
        </div>
      ) : shownRecruitments.length ? (
        <div className="recruitment-grid">
          {shownRecruitments.map((item) => (
            <RecruitmentCard key={item.id} recruitment={item} onOpen={onOpen} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <strong>
            {authenticated
              ? "등록된 모집 공고가 없어요."
              : "공고를 보려면 로그인해 주세요."}
          </strong>
          <span>
            {authenticated
              ? "백엔드에 공고가 등록되면 이곳에 표시됩니다."
              : "학교 계정으로 로그인하면 백엔드의 공고를 불러옵니다."}
          </span>
          {!authenticated && (
            <button className="button button--outline" onClick={onLogin}>
              로그인
            </button>
          )}
        </div>
      )}
      {visibleRecruitments.length > shownRecruitments.length && (
        <div className="board-more">
          <button onClick={() => setVisibleCount((count) => count + 6)}>
            모집 공고 더 보기 <b aria-hidden="true">→</b>
          </button>
        </div>
      )}
    </main>
  );
}

// 모집 공고 작성 또는 수정 폼을 보여주고 제출을 처리합니다.
function CreatePage({ initialRecruitment, onSave, onCancel }) {
  // 수정 대상이 있으면 기존 값을, 없으면 빈 입력값을 폼의 시작값으로 사용합니다.
  const isEditing = Boolean(initialRecruitment);
  const [form, setForm] = useState(() =>
    getRecruitmentForm(initialRecruitment),
  );
  const [error, setError] = useState("");
  // busy는 버튼 표시용이며, ref는 빠른 연속 제출을 즉시 차단하는 데 사용합니다.
  const [busy, setBusy] = useState(false);
  const submittingRef = useRef(false);

  // 입력한 값을 해당 이름의 폼 항목에 반영합니다.
  function update(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  // 입력값을 검사한 뒤 부모에게 공고 저장을 요청합니다.
  async function submit(event) {
    event.preventDefault();
    // 버튼을 빠르게 여러 번 눌러도 공고 저장 요청은 한 번만 보냅니다.
    if (submittingRef.current) return;
    // URL과 날짜 형식은 서버 요청 전에 검사해 입력 오류를 바로 알려줍니다.
    if (!/^https?:\/\//i.test(form.url)) {
      setError("http:// 또는 https://로 시작하는 대회 URL을 입력해 주세요.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.deadline)) {
      setError("마감일을 확인해 주세요.");
      return;
    }
    submittingRef.current = true;
    setBusy(true);
    setError("");
    try {
      // 입력창의 모집 인원은 문자열이므로 숫자로 바꿔 저장 함수에 전달합니다.
      await onSave({ ...form, people: Number(form.people) });
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      // 저장 성공 여부와 관계없이 잠금을 풀어 다음 제출이 가능하게 합니다.
      submittingRef.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="form-page">
      <div className="form-intro">
        <p className="eyebrow">
          {isEditing ? "EDIT RECRUITMENT" : "NEW RECRUITMENT"}
        </p>
        <h1>{isEditing ? "모집 공고 수정" : "모집 공고 작성"}</h1>
        <p>함께 도전할 팀원에게 필요한 정보를 알려주세요.</p>
      </div>
      <form className="recruitment-form" onSubmit={submit}>
        <section className="form-section">
          <div className="section-title">
            <span>01</span>
            <div>
              <h2>대회 정보</h2>
              <p>참여하려는 대회의 기본 정보를 입력해 주세요.</p>
            </div>
          </div>
          <label>
            대회명
            <input
              required
              maxLength="200"
              name="organizer"
              value={form.organizer}
              onChange={update}
              placeholder="대회명을 입력해 주세요"
            />
          </label>
          <div className="form-columns">
            <label>
              모집 마감일
              <input
                required
                name="deadline"
                type="date"
                value={form.deadline}
                onChange={update}
              />
            </label>
            <label>
              원문 대회 URL
              <input
                required
                maxLength="2048"
                name="url"
                type="url"
                value={form.url}
                onChange={update}
                placeholder="https://example.com/event"
              />
            </label>
          </div>
        </section>
        <section className="form-section">
          <div className="section-title">
            <span>02</span>
            <div>
              <h2>모집 정보</h2>
              <p>공고를 보는 팀원이 필요한 내용을 작성해 주세요.</p>
            </div>
          </div>
          <label>
            공고 제목
            <input
              required
              name="title"
              maxLength="200"
              value={form.title}
              onChange={update}
              placeholder="지원자가 한눈에 이해할 수 있는 제목을 작성해 주세요"
            />
          </label>
          <div className="form-columns">
            <label>
              모집 인원
              <input
                required
                name="people"
                type="number"
                min="1"
                max="100"
                step="1"
                value={form.people}
                onChange={update}
                placeholder="1~100명"
              />
            </label>
            <label>
              연락 이메일
              <input
                required
                name="contact"
                type="email"
                maxLength="254"
                value={form.contact}
                onChange={update}
                placeholder="team@example.com"
              />
            </label>
          </div>
          <label>
            모집 내용
            <textarea
              required
              maxLength="10000"
              name="content"
              value={form.content}
              onChange={update}
              placeholder="프로젝트 소개, 필요한 역할, 활동 계획 등을 자유롭게 작성해 주세요."
            />
          </label>
        </section>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button
            type="button"
            className="button button--outline"
            onClick={onCancel}
          >
            취소
          </button>
          <button className="button button--primary" disabled={busy}>
            {busy
              ? "저장 중..."
              : isEditing
                ? "수정 내용 저장"
                : "공고 등록하기"}{" "}
            <span>→</span>
          </button>
        </div>
      </form>
    </main>
  );
}

// 내 공고, 지원 내역, 프로필과 계정 관리 메뉴를 보여줍니다.
function MyPage({
  recruitments,
  applications,
  profile,
  onSaveProfile,
  onDelete,
  onOpenPost,
  onEditPost,
  onDecideApplication,
  onLogout,
  onWithdraw,
}) {
  const [tab, setTab] = useState("profile");
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [accountAction, setAccountAction] = useState(null);
  const [selectedApplicant, setSelectedApplicant] = useState(null);
  const [dashboardError, setDashboardError] = useState("");
  // 내 공고 탭과 지원 내역 탭에 필요한 항목만 각각 골라 둡니다.
  const mine = recruitments.filter((item) => item.owner === "me");
  const myApplications = applications.filter(
    (application) => application.applicantId === "me",
  );

  // 선택한 로그아웃 또는 회원 탈퇴 작업을 실행합니다.
  async function runAction(action) {
    setDashboardError("");
    try {
      // 삭제, 지원 수락·거절처럼 비동기로 처리되는 계정 작업을 공통 실행합니다.
      await action();
    } catch (error) {
      // 작업이 실패하면 공통 오류 상태에 담아 화면에 표시합니다.
      setDashboardError(error.message);
    }
  }

  // 프로필 수정 폼 제출 후 저장을 요청합니다.
  function submitProfile(event) {
    event.preventDefault();
    // 브라우저 새로고침을 막고, 저장 오류는 runAction에서 처리하게 합니다.
    void runAction(() => onSaveProfile(profile));
  }

  return (
    <main className="dashboard">
      <aside className="sidebar">
        <div className="profile-summary">
          <div className="profile-avatar">계</div>
          <span>내 계정</span>
          <strong>{profile.email || "로그인 계정"}</strong>
        </div>
        <nav aria-label="마이페이지 메뉴">
          {[
            ["profile", "프로필 관리"],
            ["posts", `내가 작성한 공고  ${mine.length}`],
            ["applications", `내가 지원한 공고  ${myApplications.length}`],
          ].map(([key, label]) => (
            <button
              key={key}
              className={tab === key ? "is-selected" : ""}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="account-actions">
          <span>계정</span>
          <button onClick={() => setAccountAction("logout")}>로그아웃</button>
          <button
            className="account-actions__withdraw"
            onClick={() => setAccountAction("withdraw")}
          >
            회원 탈퇴
          </button>
        </div>
      </aside>
      <section className="dashboard-content">
        <p className="eyebrow">MY HAEMA</p>
        <div className="dashboard-heading">
          <h1>
            {tab === "profile"
              ? "프로필 관리"
              : tab === "posts"
                ? "내가 작성한 공고"
                : "내가 지원한 공고"}
          </h1>
          <p>작성한 공고와 지원 현황을 관리해요.</p>
        </div>
        {dashboardError && (
          <p className="form-error" role="alert">
            {dashboardError}
          </p>
        )}
        {/* 프로필 탭에서는 입력을 받고, 게시글·지원 탭에서는 목록을 표시합니다. */}
        {tab === "profile" ? (
          <form className="profile-form" onSubmit={submitProfile}>
            <div className="profile-avatar profile-avatar--large">계</div>
            <div className="profile-fields">
              <label>
                전공
                <input
                  value={profile.major}
                  onChange={(event) =>
                    onSaveProfile(
                      { ...profile, major: event.target.value },
                      false,
                    )
                  }
                />
              </label>
              <label>
                수상 경력
                <textarea
                  value={profile.awards}
                  onChange={(event) =>
                    onSaveProfile(
                      { ...profile, awards: event.target.value },
                      false,
                    )
                  }
                />
              </label>
              <button className="button button--primary">변경사항 저장</button>
            </div>
          </form>
        ) : tab === "posts" ? (
          <div className="owned-list">
            {mine.length ? (
              mine.map((item) => {
                // 각 공고 카드에는 해당 공고에 지원한 사람만 연결합니다.
                const applicants = applications.filter(
                  (application) =>
                    application.recruitmentId === item.id &&
                    application.applicantId !== "me",
                );
                return (
                  <article
                    className="owned-card owned-card--post"
                    key={item.id}
                  >
                    <div className="owned-card__details">
                      <span
                        className={`category ${categoryClassName(item.category)}`}
                      >
                        {item.category} · D-{item.daysLeft}
                      </span>
                      <button
                        className="owned-card__open owned-card__post-title"
                        onClick={() => onOpenPost(item)}
                      >
                        <strong>{item.title}</strong>
                        <span>공고 상세 보기 →</span>
                      </button>
                      <p>{item.organizer}</p>
                      <section className="applicant-section">
                        <h3>
                          지원서 목록 <span>{applicants.length}건</span>
                        </h3>
                        {applicants.length ? (
                          applicants.map((application) => (
                            <article
                              className="applicant-row"
                              key={application.id}
                            >
                              <div className="applicant-row__info">
                                <button
                                  className="applicant-name-button"
                                  onClick={() =>
                                    setSelectedApplicant(application)
                                  }
                                >
                                  지원서 내용 보기
                                </button>
                                <p>{application.introduction}</p>
                              </div>
                              <div className="applicant-row__actions">
                                {application.status === "pending" ? (
                                  <>
                                    <button
                                      className="button button--outline button--danger"
                                      onClick={() =>
                                        runAction(() =>
                                          onDecideApplication(
                                            application.id,
                                            "rejected",
                                          ),
                                        )
                                      }
                                    >
                                      탈락
                                    </button>
                                    <button
                                      className="button button--primary"
                                      onClick={() =>
                                        runAction(() =>
                                          onDecideApplication(
                                            application.id,
                                            "accepted",
                                          ),
                                        )
                                      }
                                    >
                                      합격
                                    </button>
                                  </>
                                ) : (
                                  <span
                                    className={`application-status application-status--${application.status}`}
                                  >
                                    {getApplicationStatusLabel(
                                      application.status,
                                    )}
                                  </span>
                                )}
                              </div>
                            </article>
                          ))
                        ) : (
                          <p className="applicant-empty">
                            아직 지원서가 없어요.
                          </p>
                        )}
                      </section>
                    </div>
                    <div className="owned-card__actions">
                      <button
                        className="button button--outline"
                        onClick={() => onEditPost(item)}
                      >
                        수정
                      </button>
                      <button
                        className="button button--outline button--danger"
                        onClick={() => runAction(() => onDelete(item.id))}
                      >
                        삭제
                      </button>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="empty-state">
                <strong>아직 작성한 공고가 없어요.</strong>
                <span>새 공고를 작성하면 이곳에서 관리할 수 있어요.</span>
              </div>
            )}
          </div>
        ) : (
          <div className="owned-list">
            {myApplications.length ? (
              myApplications.map((item) => (
                <article className="owned-card" key={item.id}>
                  <div>
                    <span
                      className={`application-status application-status--${item.status}`}
                    >
                      {getApplicationStatusLabel(item.status)}
                    </span>
                    <h2>{item.title}</h2>
                  </div>
                  <button
                    className="button button--outline"
                    onClick={() => setSelectedApplication(item)}
                  >
                    지원 결과 보기 →
                  </button>
                </article>
              ))
            ) : (
              <div className="empty-state">
                <strong>아직 지원한 공고가 없어요.</strong>
                <span>관심 있는 공고를 찾아 지원해 보세요.</span>
              </div>
            )}
          </div>
        )}
      </section>
      <ApplicantDetailModal
        applicant={selectedApplicant}
        onClose={() => setSelectedApplicant(null)}
      />
      {accountAction && (
        <AccountActionModal
          mode={accountAction}
          onClose={() => setAccountAction(null)}
          onConfirm={() =>
            accountAction === "logout" ? onLogout() : onWithdraw()
          }
        />
      )}
      {selectedApplication && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget)
              setSelectedApplication(null);
          }}
        >
          <section
            className="application-detail"
            role="dialog"
            aria-modal="true"
            aria-labelledby="application-title"
          >
            <button
              className="modal-close modal-close--light"
              onClick={() => setSelectedApplication(null)}
              aria-label="닫기"
            >
              ×
            </button>
            <p className="eyebrow">APPLICATION RESULT</p>
            <h2 id="application-title">지원 결과</h2>
            <p className="form-context">{selectedApplication.title}</p>
            <span
              className={`application-status application-status--${selectedApplication.status}`}
            >
              {getApplicationStatusLabel(selectedApplication.status)}
            </span>
            <button
              className="button button--outline"
              onClick={() => setSelectedApplication(null)}
            >
              닫기
            </button>
          </section>
        </div>
      )}
    </main>
  );
}

// 로그인과 회원가입 화면을 함께 처리하는 인증 페이지입니다.
function AuthPage({ mode, onSwitch, onSubmit, onHome }) {
  const isSignup = mode === "signup";
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  // 인증 입력값을 부모 컴포넌트에 전달하고 요청 결과를 표시합니다.
  async function submit(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    // 현재 로그인/회원가입 폼의 입력값을 읽어 API에 전달할 객체로 만듭니다.
    const form = new FormData(event.currentTarget);
    try {
      // 회원가입일 때만 학교 이메일과 비밀번호 정책을 검사합니다.
      const payload = Object.fromEntries(form.entries());
      if (isSignup) {
        const emailDomain = payload.email
          .trim()
          .toLowerCase()
          .split("@")
          .at(-1);
        if (
          emailDomain !== "dsm.hs.kr" &&
          !emailDomain.endsWith(".dsm.hs.kr")
        ) {
          throw new Error(
            "대덕소프트웨어마이스터고등학교 학교 이메일을 입력해 주세요.",
          );
        }
        if (payload.password !== payload.passwordConfirm) {
          throw new Error("비밀번호와 비밀번호 확인이 일치하지 않아요.");
        }
        if (
          !/(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[!@#$%^&*]).{10,}/.test(
            payload.password,
          )
        ) {
          throw new Error(
            "비밀번호는 10자 이상이며 대문자, 소문자, 숫자, !@#$%^&* 중 특수기호를 포함해야 해요.",
          );
        }
      }
      // API 호출은 부모 App에 맡기고 이 컴포넌트는 응답에 따라 안내 문구를 갱신합니다.
      const result = await onSubmit(isSignup ? "signup" : "login", payload);
      if (result?.message) setNotice(result.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-brand-panel" aria-labelledby="auth-promise">
        <Brand onHome={onHome} />
        <p className="eyebrow">DSM STUDENT TEAM BUILDING</p>
        <h1 id="auth-promise">
          좋은 도전에는,
          <br />
          <strong>좋은 팀</strong>이 필요하니까.
        </h1>
        <p>
          대덕소프트웨어마이스터고등학교 학생들과 해커톤 · 공모전 · 프로젝트
          팀원을 찾아보세요.
        </p>
      </section>
      <form className="auth-form" onSubmit={submit}>
        <p className="eyebrow">{isSignup ? "JOIN HAEMA" : "WELCOME BACK"}</p>
        <h2>
          {isSignup ? "새로운 도전을 시작해요." : "다시 만나서 반가워요."}
        </h2>
        <p>
          {isSignup
            ? "학교 이메일로 가입하고 바로 로그인할 수 있어요."
            : "학교 이메일로 로그인해 주세요."}
        </p>
        <label>
          이메일
          <input
            required
            name="email"
            type="email"
            autoComplete="email"
            placeholder="name@dsm.hs.kr"
          />
          {isSignup && (
            <small className="field-hint">
              @dsm.hs.kr 학교 이메일을 사용해 주세요.
            </small>
          )}
        </label>
        <label>
          비밀번호
          <input
            required
            name="password"
            type="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            minLength={isSignup ? 10 : 1}
            placeholder="비밀번호를 입력해 주세요"
          />
          {isSignup && (
            <small className="field-hint">
              10자 이상, 대문자·소문자·숫자·특수기호 !@#$%^&amp;* 포함
            </small>
          )}
        </label>
        {isSignup && (
          <>
            <label>
              비밀번호 확인
              <input
                required
                name="passwordConfirm"
                type="password"
                autoComplete="new-password"
                minLength={10}
                placeholder="비밀번호를 다시 입력해 주세요"
              />
            </label>
            <label>
              전공
              <input name="major" maxLength="5000" placeholder="전공 (선택)" />
            </label>
            <label>
              기술 스택
              <input
                name="skills"
                maxLength="5000"
                placeholder="예: Java, React, Python (선택)"
              />
            </label>
            <label>
              수상 경력
              <textarea
                name="awards"
                maxLength="5000"
                placeholder="수상 경력 (선택)"
              />
            </label>
          </>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {notice && (
          <p className="form-context" role="status">
            {notice}
          </p>
        )}
        <button className="button button--primary auth-submit" disabled={busy}>
          {busy ? "처리 중…" : isSignup ? "회원가입" : "로그인"} <span>→</span>
        </button>
        <p className="auth-switch">
          {isSignup ? "이미 계정이 있나요?" : "아직 계정이 없나요?"}
          <button type="button" onClick={onSwitch}>
            {isSignup ? "로그인" : "회원가입"}
          </button>
        </p>
      </form>
    </main>
  );
}

// 앱의 페이지 상태와 백엔드 데이터 요청을 관리하고 화면을 연결합니다.
export default function App() {
  // 페이지 상태와 서비스 데이터는 이 최상위 컴포넌트에서 관리합니다.
  const [page, setPage] = useState("login");
  const [recruitments, setRecruitments] = useState([]);
  const [applications, setApplications] = useState([]);
  const [profile, setProfile] = useState(() => ({
    email: readRawStorage("haema-account-email"),
    major: "",
    awards: "",
  }));
  // 토큰과 사용자 ID가 모두 저장되어 있을 때만 로그인 상태로 시작합니다.
  const [authenticated, setAuthenticated] = useState(() =>
    Boolean(readRawStorage(ACCESS_TOKEN_KEY) && readRawStorage(USER_ID_KEY)),
  );
  const [loading, setLoading] = useState(false);
  const [boardError, setBoardError] = useState("");
  const [boardRefreshKey, setBoardRefreshKey] = useState(0);
  const savingRecruitmentRef = useRef(false);
  const [selected, setSelected] = useState(null);
  const [applying, setApplying] = useState(null);
  const [editingRecruitment, setEditingRecruitment] = useState(null);
  // 브라우저에 저장된 인증 정보를 API 요청에 사용합니다.
  const userId = readRawStorage(USER_ID_KEY);
  const accessToken = readRawStorage(ACCESS_TOKEN_KEY);

  useEffect(() => {
    if (!authenticated || !accessToken || !userId) return;
    // 페이지 이동이나 재요청으로 이전 응답이 늦게 도착해도 상태를 덮어쓰지 않게 합니다.
    let cancelled = false;
    setLoading(true);
    setBoardError("");
    // 첫 화면에 필요한 공고·마이페이지·프로필 데이터를 병렬로 요청합니다.
    Promise.all([
      apiRequest("/api/common/board?limit=100&offset=0", {
        token: accessToken,
      }),
      apiRequest(`/api/common/mypage/${userId}`, { token: accessToken }),
      apiRequest("/api/common/record", { token: accessToken }),
    ])
      .then(async ([boardData, myPageData, recordData]) => {
        if (cancelled) return;
        // 작성자 ID를 모아 각 공고가 현재 사용자의 공고인지 구분합니다.
        const ownBoardIds = new Set(
          (myPageData.createdBoards ?? []).map((board) => board.id),
        );
        setRecruitments(
          (boardData.items ?? []).map((board) => ({
            ...mapBoard(board),
            owner: ownBoardIds.has(board.id) ? "me" : undefined,
          })),
        );
        // 내가 지원한 항목을 화면에서 사용하는 공통 형태로 변환합니다.
        const appliedBoards = (myPageData.appliedBoards ?? []).map((item) => ({
          id: item.applicationId,
          recruitmentId: item.board?.id,
          title: item.board?.title ?? "삭제된 공고",
          status: item.status,
          statusLabel: item.statusLabel,
          introduction: "",
          applicantId: "me",
        }));
        // 내가 만든 각 공고의 지원자 목록을 동시에 조회합니다.
        const receivedResults = await Promise.all(
          [...ownBoardIds].map((boardId) =>
            apiRequest(
              `/api/host/app/list?boardId=${encodeURIComponent(boardId)}&limit=100&offset=0`,
              { token: accessToken },
            ),
          ),
        );
        const receivedApplications = receivedResults
          .flatMap((result) => result.items ?? [])
          .map((item) => ({
            id: item.id,
            recruitmentId: item.boardId,
            status: item.status,
            statusLabel: item.statusLabel,
            introduction: item.content,
            // 모집자가 지원서 상세에서 볼 수 있도록 API가 돌려준 프로필 항목도 보관합니다.
            major: item.major ?? "",
            awards: item.awards ?? "",
          }));
        setApplications([...appliedBoards, ...receivedApplications]);
        setProfile((current) => ({
          ...current,
          major: recordData.record?.major ?? "",
          awards: recordData.record?.awards ?? "",
        }));
      })
      .catch((error) => {
        if (cancelled) return;
        setBoardError(error.message);
        // 인증 오류라면 만료된 토큰이 남지 않도록 로그인 정보를 정리합니다.
        if (/인증|로그인|token/i.test(error.message)) {
          clearAuthStorage();
          setAuthenticated(false);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    // 컴포넌트 상태가 바뀐 뒤 도착한 이전 요청 응답은 무시합니다.
    return () => {
      cancelled = true;
    };
  }, [authenticated, accessToken, userId, boardRefreshKey]);

  // 공고를 새로 등록하거나 수정한 뒤 게시판 목록을 갱신합니다.
  async function saveRecruitment(form) {
    // 화면 버튼 잠금과 별개로 저장 함수에서도 중복 호출을 막습니다.
    if (savingRecruitmentRef.current) return;
    savingRecruitmentRef.current = true;
    try {
      // 화면 폼의 이름을 백엔드가 받는 필드명으로 변환합니다.
      const payload = {
        eventName: form.organizer,
        title: form.title,
        sourceUrl: form.url,
        recruitingContent: form.content,
        recruitmentCount: Number(form.people),
        contactEmail: form.contact,
        deadline: form.deadline,
      };
      // 수정 대상이 있으면 PATCH, 새 글이면 POST 요청을 사용합니다.
      if (editingRecruitment) {
        await apiRequest(`/api/host/board/${editingRecruitment.id}`, {
          method: "PATCH",
          token: accessToken,
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/api/host/board", {
          method: "POST",
          token: accessToken,
          body: JSON.stringify(payload),
        });
      }
      // 저장에 성공했으므로 작성 화면을 닫고 게시판으로 돌아갑니다.
      setEditingRecruitment(null);
      setPage("board");
      try {
        const [boardData, myPageData] = await Promise.all([
          apiRequest("/api/common/board?limit=100&offset=0", {
            token: accessToken,
          }),
          apiRequest(`/api/common/mypage/${userId}`, { token: accessToken }),
        ]);
        const ownBoardIds = new Set(
          (myPageData.createdBoards ?? []).map((board) => board.id),
        );
        setRecruitments(
          (boardData.items ?? []).map((board) => ({
            ...mapBoard(board),
            owner: ownBoardIds.has(board.id) ? "me" : undefined,
          })),
        );
        setBoardError("");
      } catch (refreshError) {
        // 공고 저장은 끝났지만 목록 조회가 실패했을 때 중복 저장을 피하도록 알립니다.
        setBoardError(
          `저장은 완료됐지만 목록을 갱신하지 못했습니다. 중복 등록하지 말고 해마 로고를 눌러 다시 불러오세요. (${refreshError.message})`,
        );
      }
    } finally {
      savingRecruitmentRef.current = false;
    }
  }

  // 새 공고 작성 화면을 빈 폼으로 엽니다.
  function startNewRecruitment() {
    setEditingRecruitment(null);
    setPage("create");
  }

  // 선택한 공고를 수정할 수 있도록 작성 화면에 전달합니다.
  function startEditingRecruitment(recruitment) {
    setSelected(null);
    setEditingRecruitment(recruitment);
    setPage("create");
  }

  // 지원 내용을 백엔드에 저장하고 내 지원 목록을 다시 불러옵니다.
  async function submitApplication(form) {
    // 지원서를 전송한 뒤 성공하면 지원 모달을 닫고 마이페이지 지원 목록을 갱신합니다.
    await apiRequest(`/api/app/record/${applying.id}`, {
      method: "POST",
      token: accessToken,
      body: JSON.stringify({ content: form.content }),
    });
    setApplying(null);
    const myPageData = await apiRequest(`/api/common/mypage/${userId}`, {
      token: accessToken,
    });
    setApplications((current) => [
      ...current.filter((item) => item.applicantId !== "me"),
      ...(myPageData.appliedBoards ?? []).map((item) => ({
        id: item.applicationId,
        recruitmentId: item.board?.id,
        title: item.board?.title ?? "삭제된 공고",
        status: item.status,
        statusLabel: item.statusLabel,
        introduction: "",
        applicantId: "me",
      })),
    ]);
  }

  // 공고 삭제를 요청하고 화면의 공고 목록에서도 제거합니다.
  async function deleteRecruitment(id) {
    // 서버에서 삭제가 성공한 뒤에만 화면 목록에서도 공고를 제거합니다.
    await apiRequest(`/api/host/board/${id}`, {
      method: "DELETE",
      token: accessToken,
    });
    setRecruitments((items) => items.filter((item) => item.id !== id));
  }

  // 지원자의 상태를 수락 또는 거절로 변경하고 목록에 반영합니다.
  async function decideApplication(id, status) {
    // 선택한 수락·거절 상태를 저장하고 해당 지원자의 표시 상태를 갱신합니다.
    await apiRequest(`/api/host/app/${id}`, {
      method: "PATCH",
      token: accessToken,
      body: JSON.stringify({ status }),
    });
    setApplications((items) =>
      items.map((item) =>
        item.id === id
          ? { ...item, status, statusLabel: getApplicationStatusLabel(status) }
          : item,
      ),
    );
  }

  // 저장된 인증 정보와 사용자 데이터를 초기화하고 로그인 화면으로 이동합니다.
  function logOut() {
    clearAuthStorage();
    setAuthenticated(false);
    setRecruitments([]);
    setApplications([]);
    setProfile({ email: "", major: "", awards: "" });
    setPage("login");
  }

  // 회원 탈퇴를 백엔드에 요청한 뒤 로그아웃 처리합니다.
  async function withdrawAccount() {
    await apiRequest("/api/common/account", {
      method: "DELETE",
      token: accessToken,
    });
    logOut();
  }

  // 선택된 모드에 따라 회원가입 또는 로그인 API를 호출합니다.
  async function handleAuth(mode, values) {
    if (mode === "signup") {
      return apiRequest("/api/common/sign-up", {
        method: "POST",
        body: JSON.stringify(values),
      });
    }
    // 로그인 성공 응답에서 받은 토큰과 사용자 ID를 이후 요청에 재사용합니다.
    const result = await apiRequest("/api/common/log-in", {
      method: "POST",
      body: JSON.stringify(values),
    });
    window.localStorage.setItem(ACCESS_TOKEN_KEY, result.accessToken);
    window.localStorage.setItem(USER_ID_KEY, result.userId);
    window.localStorage.setItem("haema-account-email", values.email);
    setProfile((current) => ({ ...current, email: values.email }));
    setAuthenticated(true);
    setPage("board");
    return result;
  }

  // 로그인 여부를 확인하고 필요한 초기화와 함께 페이지를 이동합니다.
  function navigateTo(nextPage) {
    // 인증이 필요한 화면은 로그인 전에는 열지 않습니다.
    if ((nextPage === "mypage" || nextPage === "create") && !authenticated) {
      setPage("login");
      return;
    }
    if (nextPage === "board") {
      // 로고를 눌러 게시판으로 돌아올 때 최신 공고를 다시 불러옵니다.
      setBoardError("");
      setBoardRefreshKey((key) => key + 1);
    }
    // 작성 화면을 벗어나면 이전에 선택한 수정 대상이 남지 않게 초기화합니다.
    if (nextPage !== "create") setEditingRecruitment(null);
    setPage(nextPage);
  }

  // 프로필 변경을 화면에 반영하고 저장이 필요한 경우 백엔드에 전송합니다.
  async function saveProfile(nextProfile, shouldSave = true) {
    setProfile(nextProfile);
    // 입력 중에는 화면만 갱신하고, 저장을 요청받았을 때 서버에 PATCH를 보냅니다.
    if (!shouldSave) return;
    const result = await apiRequest(`/api/common/record/${userId}`, {
      method: "PATCH",
      token: accessToken,
      body: JSON.stringify({
        major: nextProfile.major,
        awards: nextProfile.awards,
      }),
    });
    setProfile((current) => ({
      ...current,
      major: result.record.major,
      awards: result.record.awards,
    }));
  }

  return (
    <div className="app-shell">
      {page !== "login" && page !== "signup" && (
        <Header page={page} onNavigate={navigateTo} />
      )}
      {page === "board" && (
        <BoardPage
          recruitments={recruitments}
          onCreate={startNewRecruitment}
          onOpen={setSelected}
          onLogin={() => setPage("login")}
          loading={loading}
          error={boardError}
          authenticated={authenticated}
        />
      )}
      {page === "create" && (
        <CreatePage
          initialRecruitment={editingRecruitment}
          onSave={saveRecruitment}
          onCancel={() => navigateTo(editingRecruitment ? "mypage" : "board")}
        />
      )}
      {page === "mypage" && authenticated && (
        <MyPage
          recruitments={recruitments.filter((item) => item.owner)}
          applications={applications}
          profile={profile}
          onSaveProfile={saveProfile}
          onDelete={deleteRecruitment}
          onOpenPost={setSelected}
          onEditPost={startEditingRecruitment}
          onDecideApplication={decideApplication}
          onLogout={logOut}
          onWithdraw={withdrawAccount}
        />
      )}
      {(page === "login" || page === "signup") && (
        <AuthPage
          mode={page}
          onSwitch={() => setPage(page === "login" ? "signup" : "login")}
          onSubmit={handleAuth}
          onHome={() => navigateTo("board")}
        />
      )}
      <Footer onNavigate={navigateTo} />
      <RecruitmentModal
        recruitment={selected}
        isOwner={selected?.owner === "me"}
        onClose={() => setSelected(null)}
        onApply={(item) => {
          if (item.owner !== "me") {
            setSelected(null);
            setApplying(item);
          }
        }}
      />
      <ApplyModal
        recruitment={applying}
        onClose={() => setApplying(null)}
        onSubmit={submitApplication}
      />
    </div>
  );
}
