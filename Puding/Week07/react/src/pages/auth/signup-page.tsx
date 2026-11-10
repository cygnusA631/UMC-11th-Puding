import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { getMemberRequestError } from "../../api/api-client";
import { checkDuplicate, signup } from "../../api/members/member-requests";
import { AuthShell } from "./auth-shell";
import { buttonStyle, inputStyle, secondaryButtonStyle } from "./form-styles";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*])[A-Za-z0-9!@#$%^&*]{8,}$/;
const EMPTY_FORM = { email: "", nickname: "", password: "", passwordConfirm: "" };
type Field = keyof typeof EMPTY_FORM;
type DuplicateField = "email" | "nickname";
type CheckState = { status: "idle" | "checking" | "available" | "unavailable" | "error"; value: string; message: string };
const EMPTY_CHECK: CheckState = { status: "idle", value: "", message: "" };

export function SignupPage() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [checks, setChecks] = useState({ email: EMPTY_CHECK, nickname: EMPTY_CHECK });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isComplete, setIsComplete] = useState(false);
  const checkVersions = useRef({ email: 0, nickname: 0 });
  const submitting = useRef(false);
  const valid = {
    email: EMAIL_REGEX.test(form.email.trim()) && form.email.trim().length <= 254,
    nickname: form.nickname.trim().length >= 2 && form.nickname.trim().length <= 12,
    password: PASSWORD_REGEX.test(form.password),
    passwordConfirm: form.passwordConfirm.length > 0 && form.password === form.passwordConfirm,
  };
  const canSubmit = Object.values(valid).every(Boolean)
    && checks.email.status === "available" && checks.email.value === form.email.trim()
    && checks.nickname.status === "available" && checks.nickname.value === form.nickname.trim()
    && !isSubmitting;
  const hints = {
    email: "올바른 이메일 주소를 입력해 주세요.",
    nickname: "닉네임은 2~12자로 입력해 주세요.",
    password: "영문 대소문자, 숫자, 특수문자(!@#$%^&*)를 포함해 8자 이상 입력해 주세요.",
    passwordConfirm: "비밀번호가 일치하지 않아요.",
  };

  function changeField(field: Field, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrorMessage("");
    if (field === "email" || field === "nickname") {
      checkVersions.current[field] += 1;
      setChecks((current) => ({ ...current, [field]: EMPTY_CHECK }));
    }
  }

  async function checkField(field: DuplicateField) {
    if (!valid[field] || isSubmitting || checks[field].status === "checking") return;
    const value = form[field].trim();
    const version = ++checkVersions.current[field];
    setChecks((current) => ({ ...current, [field]: { status: "checking", value, message: "중복을 확인하고 있어요…" } }));
    try {
      const result = await checkDuplicate(field, value);
      if (version !== checkVersions.current[field]) return;
      const label = field === "email" ? "이메일" : "닉네임";
      setChecks((current) => ({ ...current, [field]: {
        status: result.available ? "available" : "unavailable", value,
        message: result.available ? `사용할 수 있는 ${label}이에요.` : `이미 사용 중인 ${label}이에요.`,
      } }));
    } catch (error) {
      if (version !== checkVersions.current[field]) return;
      setChecks((current) => ({ ...current, [field]: { status: "error", value, message: getMemberRequestError(error).message } }));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit || submitting.current) return;
    submitting.current = true;
    setIsSubmitting(true);
    setErrorMessage("");
    try {
      await signup({ email: form.email.trim(), nickname: form.nickname.trim(), password: form.password });
      setForm(EMPTY_FORM);
      setChecks({ email: EMPTY_CHECK, nickname: EMPTY_CHECK });
      setIsComplete(true);
    } catch (error) {
      const failure = getMemberRequestError(error);
      setErrorMessage(failure.message);
      const field = failure.code === "MEMBER4091" ? "email" : failure.code === "MEMBER4092" ? "nickname" : null;
      if (field) setChecks((current) => ({ ...current, [field]: { status: "unavailable", value: form[field].trim(), message: failure.message } }));
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <AuthShell title="회원가입" description="취향에 맞는 영화를 찾는 여정, 함께 시작해요.">
      {isComplete ? (
        <div className="space-y-5">
          <p role="status" className="rounded-xl border border-[#bce4cf] bg-[#eaf7f0] p-5 text-sm leading-6 text-[#247349]">회원가입이 완료됐어요. 로그인 화면으로 이동해 주세요.</p>
          <Link to="/login" className={`${buttonStyle} w-full`}>로그인 화면으로</Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-5" aria-busy={isSubmitting}>
          {(["email", "nickname", "password", "passwordConfirm"] as const).map((field) => {
            const label = { email: "이메일", nickname: "닉네임", password: "비밀번호", passwordConfirm: "비밀번호 확인" }[field];
            const isDuplicateField = field === "email" || field === "nickname";
            const hasError = form[field].length > 0 && !valid[field];
            const check = isDuplicateField ? checks[field] : null;
            return (
              <div key={field}>
                <label className="mb-2 block text-sm font-semibold text-[#394358]" htmlFor={`signup-${field}`}>{label}</label>
                <div className="flex gap-2">
                  <input id={`signup-${field}`} className={inputStyle} value={form[field]} onChange={(event) => changeField(field, event.target.value)} type={field.startsWith("password") ? "password" : field === "email" ? "email" : "text"} autoComplete={field.startsWith("password") ? "new-password" : field === "email" ? "email" : "nickname"} disabled={isSubmitting} aria-invalid={hasError} aria-describedby={`signup-${field}-hint`} />
                  {isDuplicateField && <button type="button" className={secondaryButtonStyle} aria-label={`${label} 중복 확인`} disabled={!valid[field] || isSubmitting || check?.status === "checking"} onClick={() => void checkField(field)}>{check?.status === "checking" ? "확인 중…" : "중복 확인"}</button>}
                </div>
                <p id={`signup-${field}-hint`} className={`mt-2 text-xs leading-5 ${hasError ? "text-[#b93434]" : "text-[#7c8493]"}`}>{hasError || field === "nickname" || field === "password" ? hints[field] : field === "passwordConfirm" ? "비밀번호를 한 번 더 입력해 주세요." : "사용할 이메일을 입력하고 중복을 확인해 주세요."}</p>
                {check?.message && <p role={check.status === "error" || check.status === "unavailable" ? "alert" : "status"} className={`mt-2 text-xs ${check.status === "available" ? "text-[#247349]" : check.status === "checking" ? "text-[#3861e9]" : "text-[#b93434]"}`}>{check.message}</p>}
              </div>
            );
          })}
          {errorMessage && <p role="alert" className="rounded-lg border border-[#efc8ce] bg-[#fff0f0] p-3 text-sm leading-6 text-[#b93434]">{errorMessage}</p>}
          <button className={`${buttonStyle} w-full`} type="submit" disabled={!canSubmit}>{isSubmitting ? "가입 중…" : "가입하기"}</button>
          <p className="text-center text-xs leading-5 text-[#747c8a]">이미 계정이 있나요? <Link to="/login" className="ml-1 font-semibold text-[#3861e9] underline underline-offset-4">로그인</Link></p>
        </form>
      )}
    </AuthShell>
  );
}
