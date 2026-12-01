import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  CopyCheck,
  FileQuestion,
  PackageX,
} from 'lucide-react';
import { Button, Modal, Notice } from '../../components/ui';
import {
  fetchSurveyQuestionsApi,
  submitSurveyResponseApi,
} from '../../services/sessionApi';
import type {
  MockSession,
  SurveyAnswer,
  SurveyQuestion,
  SurveyResponseItem,
  SurveyTarget,
} from '../../types/session';
import {
  getSurveyCompletionStatus,
  upsertSurveyResponseInList,
} from './workflow';

interface SessionSurveyModalProps {
  session: MockSession;
  target: SurveyTarget;
  initialStep?: SurveyTarget;
  onComplete: (
    surveyResponse?: SurveyResponseItem,
    allResponses?: SurveyResponseItem[],
  ) => void;
}

function hydrateAnswersFromResponse(
  list: SurveyQuestion[],
  existingResponse?: SurveyResponseItem,
): {
  answers: Record<string, string | string[]>;
  otherTexts: Record<string, string>;
} {
  const initial: Record<string, string | string[]> = {};
  const initialOthers: Record<string, string> = {};

  const existingMap = new Map<string, string | string[]>();
  if (existingResponse?.answers) {
    for (const a of existingResponse.answers) {
      existingMap.set(a.questionId, a.answer);
    }
  }

  for (const q of list) {
    const saved = existingMap.get(q.id);
    if (q.questionType === 'MULTIPLE_CHOICE') {
      if (Array.isArray(saved)) {
        const uiArr: string[] = [];
        for (const item of saved) {
          if (item.startsWith('อื่น ๆ: ')) {
            uiArr.push('OTHER');
            initialOthers[q.id] = item.slice(8);
          } else {
            uiArr.push(item);
          }
        }
        initial[q.id] = uiArr;
      } else {
        initial[q.id] = [];
      }
    } else if (q.questionType === 'SINGLE_CHOICE') {
      if (typeof saved === 'string' && saved.startsWith('อื่น ๆ: ')) {
        initial[q.id] = 'OTHER';
        initialOthers[q.id] = saved.slice(8);
      } else if (typeof saved === 'string') {
        initial[q.id] = saved;
      } else {
        initial[q.id] = '';
      }
    } else {
      initial[q.id] = typeof saved === 'string' ? saved : '';
    }
  }

  return { answers: initial, otherTexts: initialOthers };
}

function buildFormattedAnswers(
  questions: SurveyQuestion[],
  answers: Record<string, string | string[]>,
  otherTexts: Record<string, string>,
): SurveyAnswer[] {
  return questions.map((q) => {
    let finalAnswer: string | string[];
    const raw = answers[q.id];
    if (q.questionType === 'MULTIPLE_CHOICE') {
      const list = (raw as string[]) || [];
      finalAnswer = list.map((item) =>
        item === 'OTHER'
          ? `อื่น ๆ: ${(otherTexts[q.id] || '').trim()}`
          : item,
      );
    } else {
      finalAnswer =
        raw === 'OTHER'
          ? `อื่น ๆ: ${(otherTexts[q.id] || '').trim()}`
          : (raw as string) || '';
    }
    return {
      questionId: q.id,
      questionTitle: q.title,
      questionType: q.questionType,
      answer: finalAnswer,
    };
  });
}

export function SessionSurveyModal({
  session,
  target,
  initialStep,
  onComplete,
}: SessionSurveyModalProps) {
  const [recordedResponses, setRecordedResponses] = useState<
    SurveyResponseItem[]
  >(session.surveyResponses ?? []);

  const completion = useMemo(
    () =>
      getSurveyCompletionStatus({
        ...session,
        surveyResponses: recordedResponses,
      }),
    [session, recordedResponses],
  );

  const {
    unboughtProducts,
    isDual: isDualSurvey,
    buyDone: buyCompleted,
    notBuyDone: notBuyCompleted,
    notBuyCompletedCount,
    notBuyTotalCount,
    completedProducts,
    partialProducts,
    remainingProducts,
  } = completion;

  const [currentTarget, setCurrentTarget] = useState<SurveyTarget>(() => {
    if (initialStep) return initialStep;
    if (isDualSurvey) {
      if (buyCompleted && !notBuyCompleted) return 'NOT_BUY';
      return 'BUY';
    }
    return target;
  });

  const [activeProductIndex, setActiveProductIndex] = useState<number>(() => {
    if (unboughtProducts.length === 0) return 0;
    const firstPendingIdx = unboughtProducts.findIndex(
      (p) => !completedProducts.includes(p),
    );
    return firstPendingIdx >= 0 ? firstPendingIdx : 0;
  });

  const isPerProductNotBuy =
    currentTarget === 'NOT_BUY' && unboughtProducts.length > 0;
  const activeProductName = isPerProductNotBuy
    ? (unboughtProducts[activeProductIndex] ?? unboughtProducts[0] ?? null)
    : null;

  const activeDraftKey =
    currentTarget === 'BUY'
      ? 'BUY'
      : activeProductName
        ? `NOT_BUY::${activeProductName}`
        : 'NOT_BUY::GENERAL';

  const [questionsByTarget, setQuestionsByTarget] = useState<
    Partial<Record<SurveyTarget, SurveyQuestion[]>>
  >({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // In-memory drafts per tab/product so switching tabs never loses typed/clicked answers
  const [draftAnswersByKey, setDraftAnswersByKey] = useState<
    Record<string, Record<string, string | string[]>>
  >({});
  const [draftOtherTextsByKey, setDraftOtherTextsByKey] = useState<
    Record<string, Record<string, string>>
  >({});

  const topAnchorRef = useRef<HTMLDivElement | null>(null);

  const questions = questionsByTarget[currentTarget] ?? [];

  // Load questions once per SurveyTarget and cache them for instant product tab switching
  useEffect(() => {
    let active = true;
    const cached = questionsByTarget[currentTarget];
    if (cached) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    fetchSurveyQuestionsApi(currentTarget, false)
      .then((list) => {
        if (active) {
          setQuestionsByTarget((prev) => ({ ...prev, [currentTarget]: list }));
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'โหลดแบบสำรวจไม่สำเร็จ',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentTarget, questionsByTarget]);

  // Hydrate draft for the currently active step/product once questions are available
  useEffect(() => {
    const list = questionsByTarget[currentTarget];
    if (!list) return;
    if (draftAnswersByKey[activeDraftKey] !== undefined) return;

    const existingResponse = recordedResponses.find(
      (r) =>
        r.target === currentTarget &&
        (r.productName?.trim() || null) === activeProductName,
    );
    const hydrated = hydrateAnswersFromResponse(list, existingResponse);
    setDraftAnswersByKey((prev) => ({
      ...prev,
      [activeDraftKey]: hydrated.answers,
    }));
    setDraftOtherTextsByKey((prev) => ({
      ...prev,
      [activeDraftKey]: hydrated.otherTexts,
    }));
  }, [
    questionsByTarget,
    currentTarget,
    activeDraftKey,
    activeProductName,
    recordedResponses,
    draftAnswersByKey,
  ]);

  // Scroll modal content smoothly to top when changing step or product tab
  useEffect(() => {
    topAnchorRef.current?.scrollIntoView({
      block: 'start',
      behavior: 'instant' as ScrollBehavior,
    });
  }, [currentTarget, activeProductIndex]);

  const answers = draftAnswersByKey[activeDraftKey] ?? {};
  const otherTexts = draftOtherTextsByKey[activeDraftKey] ?? {};

  const isQuestionAnswered = (q: SurveyQuestion): boolean => {
    const val = answers[q.id];
    if (q.questionType === 'MULTIPLE_CHOICE') {
      if (!Array.isArray(val) || val.length === 0) return false;
      if (val.includes('OTHER') && !otherTexts[q.id]?.trim()) return false;
      return true;
    }
    if (val === 'OTHER') {
      return Boolean(otherTexts[q.id]?.trim());
    }
    return typeof val === 'string' && val.trim().length > 0;
  };

  const allAnswered = questions.every(
    (q) => !q.required || isQuestionAnswered(q),
  );
  const requiredNowQuestions = questions.filter((q) => q.requiredNow);
  const allRequiredNowAnswered = requiredNowQuestions.every((q) =>
    isQuestionAnswered(q),
  );

  const otherRemainingProducts = useMemo(() => {
    if (!isPerProductNotBuy || !activeProductName) return [];
    return remainingProducts.filter((p) => p !== activeProductName);
  }, [isPerProductNotBuy, activeProductName, remainingProducts]);

  const handleToggleMultipleChoice = (qId: string, opt: string) => {
    const current = (answers[qId] as string[]) || [];
    const next = current.includes(opt)
      ? current.filter((x) => x !== opt)
      : [...current, opt];
    setDraftAnswersByKey((prev) => ({
      ...prev,
      [activeDraftKey]: {
        ...(prev[activeDraftKey] ?? {}),
        [qId]: next,
      },
    }));
  };

  const handleSingleChoice = (qId: string, opt: string) => {
    setDraftAnswersByKey((prev) => ({
      ...prev,
      [activeDraftKey]: {
        ...(prev[activeDraftKey] ?? {}),
        [qId]: opt,
      },
    }));
  };

  const handleTextChange = (qId: string, text: string) => {
    setDraftAnswersByKey((prev) => ({
      ...prev,
      [activeDraftKey]: {
        ...(prev[activeDraftKey] ?? {}),
        [qId]: text,
      },
    }));
  };

  const handleOtherTextChange = (qId: string, text: string) => {
    setDraftOtherTextsByKey((prev) => ({
      ...prev,
      [activeDraftKey]: {
        ...(prev[activeDraftKey] ?? {}),
        [qId]: text,
      },
    }));
  };

  const handlePostpone = async () => {
    if (!session.id) {
      onComplete(undefined, recordedResponses);
      return;
    }

    const answeredQuestions = questions.filter((q) => isQuestionAnswered(q));

    // D203: In per-product NOT_BUY mode, allow postponing immediately if staff hasn't started
    // answering the current product yet (already-completed products stay saved).
    if (isPerProductNotBuy && answeredQuestions.length === 0) {
      onComplete(undefined, recordedResponses);
      return;
    }

    if (!allRequiredNowAnswered) {
      setError(
        isPerProductNotBuy && activeProductName
          ? `กรุณาตอบคำถามที่จำเป็นต้อง "ตอบทันที" สำหรับสินค้า "${activeProductName}" ให้ครบก่อนกดไว้ทำทีหลัง`
          : 'กรุณาตอบคำถามที่จำเป็นต้อง "ตอบทันที" ให้ครบก่อนกดไว้ทำทีหลัง',
      );
      return;
    }

    setBusy(true);
    setError('');
    try {
      if (answeredQuestions.length > 0) {
        const formattedAnswers = buildFormattedAnswers(
          answeredQuestions,
          answers,
          otherTexts,
        );

        const res = await submitSurveyResponseApi({
          sessionId: session.id,
          target: currentTarget,
          productName: activeProductName,
          answers: formattedAnswers,
          completed: false,
          unboughtProducts:
            currentTarget === 'NOT_BUY'
              ? activeProductName
                ? [activeProductName]
                : unboughtProducts
              : undefined,
        });

        const nextResponses = upsertSurveyResponseInList(
          recordedResponses,
          res,
        );
        onComplete(res, nextResponses);
      } else {
        onComplete(undefined, recordedResponses);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกคำตอบไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  const advanceAfterSave = (
    savedRes: SurveyResponseItem,
    nextResponses: SurveyResponseItem[],
  ) => {
    const nextStatus = getSurveyCompletionStatus({
      ...session,
      surveyResponses: nextResponses,
    });

    if (isDualSurvey && currentTarget === 'BUY' && !nextStatus.notBuyDone) {
      setCurrentTarget('NOT_BUY');
      const firstPendingIdx = unboughtProducts.findIndex((p) =>
        nextStatus.remainingProducts.includes(p),
      );
      setActiveProductIndex(firstPendingIdx >= 0 ? firstPendingIdx : 0);
      return;
    }

    if (
      currentTarget === 'NOT_BUY' &&
      isPerProductNotBuy &&
      nextStatus.remainingProducts.length > 0
    ) {
      const nextIdx = unboughtProducts.findIndex((p) =>
        nextStatus.remainingProducts.includes(p),
      );
      if (nextIdx >= 0) {
        setActiveProductIndex(nextIdx);
        return;
      }
    }

    if (isDualSurvey && !nextStatus.buyDone) {
      setCurrentTarget('BUY');
      return;
    }

    onComplete(savedRes, nextResponses);
  };

  const handleSubmit = async () => {
    if (!session.id) {
      onComplete(undefined, recordedResponses);
      return;
    }

    if (!allAnswered) {
      setError('กรุณาตอบคำถามให้ครบทุกข้อก่อนดำเนินการต่อ');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const formattedAnswers = buildFormattedAnswers(
        questions,
        answers,
        otherTexts,
      );

      const res = await submitSurveyResponseApi({
        sessionId: session.id,
        target: currentTarget,
        productName: activeProductName,
        answers: formattedAnswers,
        completed: true,
        unboughtProducts:
          currentTarget === 'NOT_BUY'
            ? activeProductName
              ? [activeProductName]
              : unboughtProducts
            : undefined,
      });

      const nextResponses = upsertSurveyResponseInList(recordedResponses, res);
      setRecordedResponses(nextResponses);
      advanceAfterSave(res, nextResponses);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกแบบสำรวจไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyToRemaining = async () => {
    if (!session.id || !isPerProductNotBuy || !activeProductName) return;

    if (!allAnswered) {
      setError('กรุณาตอบคำถามของสินค้าปัจจุบันให้ครบก่อนคัดลอกไปยังสินค้าที่เหลือ');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const formattedAnswers = buildFormattedAnswers(
        questions,
        answers,
        otherTexts,
      );
      const productsToSave = [activeProductName, ...otherRemainingProducts];
      let nextResponses = recordedResponses;
      let lastRes: SurveyResponseItem | undefined;

      for (const pName of productsToSave) {
        const res = await submitSurveyResponseApi({
          sessionId: session.id,
          target: 'NOT_BUY',
          productName: pName,
          answers: formattedAnswers,
          completed: true,
          unboughtProducts: [pName],
        });
        nextResponses = upsertSurveyResponseInList(nextResponses, res);
        lastRes = res;
      }

      setRecordedResponses(nextResponses);

      // Update drafts for those copied products in case staff jumps back before closing
      setDraftAnswersByKey((prev) => {
        const next = { ...prev };
        for (const pName of otherRemainingProducts) {
          next[`NOT_BUY::${pName}`] = { ...answers };
        }
        return next;
      });
      setDraftOtherTextsByKey((prev) => {
        const next = { ...prev };
        for (const pName of otherRemainingProducts) {
          next[`NOT_BUY::${pName}`] = { ...otherTexts };
        }
        return next;
      });

      if (lastRes) {
        advanceAfterSave(lastRes, nextResponses);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'บันทึกคำตอบไปยังสินค้าที่เหลือไม่สำเร็จ',
      );
    } finally {
      setBusy(false);
    }
  };

  const titleText = isDualSurvey
    ? 'แบบสำรวจความคิดเห็นของลูกค้า (2 ขั้นตอน)'
    : unboughtProducts.length > 1
      ? `แบบสำรวจสินค้าที่ไม่ได้ซื้อ (${unboughtProducts.length} รายการ)`
      : 'แบบสำรวจความคิดเห็นของลูกค้า';

  const submitButtonLabel = busy
    ? 'กำลังบันทึก...'
    : isDualSurvey && currentTarget === 'BUY' && !notBuyCompleted
      ? 'บันทึกและไปขั้นตอนถัดไป (2/2)'
      : isPerProductNotBuy && otherRemainingProducts.length > 0
        ? 'บันทึกและไปสินค้าถัดไป'
        : isDualSurvey && currentTarget === 'NOT_BUY' && !buyCompleted
          ? 'บันทึกและไปขั้นตอนการซื้อ'
          : 'บันทึก';

  const modalFooter =
    !loading && questions.length > 0 ? (
      <div
        className="survey-modal-footer"
        style={{ flexWrap: 'wrap', gap: '8px' }}
      >
        <Button variant="secondary" onClick={handlePostpone} disabled={busy}>
          ไว้ทำทีหลัง
        </Button>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            justifyContent: 'flex-end',
          }}
        >
          {isPerProductNotBuy && otherRemainingProducts.length > 0 && (
            <Button
              variant="secondary"
              onClick={handleApplyToRemaining}
              disabled={!allAnswered || busy}
              title="บันทึกคำตอบชุดนี้ให้กับสินค้าปัจจุบันและสินค้าที่ยังไม่ได้ทำทั้งหมด"
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <CopyCheck size={15} />
                ใช้กับที่เหลือทั้งหมด (+{otherRemainingProducts.length})
              </span>
            </Button>
          )}
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={!allAnswered || busy}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <ClipboardCheck size={16} />
              {submitButtonLabel}
            </span>
          </Button>
        </div>
      </div>
    ) : undefined;

  return (
    <Modal
      title={titleText}
      onClose={() => {
        if (questions.length === 0) {
          if (isDualSurvey && currentTarget === 'BUY' && !notBuyCompleted) {
            setCurrentTarget('NOT_BUY');
          } else {
            onComplete(undefined, recordedResponses);
          }
        } else {
          void handlePostpone();
        }
      }}
      closeOnBackdropClick={false}
      showCloseButton={false}
      closeOnEscape={false}
      footer={modalFooter}
    >
      <div
        ref={topAnchorRef}
        style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
      >
        {error && <Notice error>{error}</Notice>}

        {/* D198: 2-Step indicator for dual surveys */}
        {isDualSurvey && (
          <div
            style={{
              display: 'flex',
              gap: '8px',
              paddingBottom: '4px',
              borderBottom: '1px solid #e2e8f0',
              marginBottom: '4px',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setError('');
                setCurrentTarget('BUY');
              }}
              style={{
                flex: 1,
                padding: '9px 12px',
                borderRadius: '8px',
                border: `1.5px solid ${currentTarget === 'BUY' ? '#0abab5' : '#e2e8f0'}`,
                background: currentTarget === 'BUY' ? '#f0fdfa' : '#f8fafc',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                textAlign: 'left',
                transition: 'all 0.15s ease',
              }}
            >
              <span
                style={{
                  width: '22px',
                  height: '22px',
                  borderRadius: '50%',
                  background: buyCompleted
                    ? '#0d9488'
                    : currentTarget === 'BUY'
                      ? '#0abab5'
                      : '#94a3b8',
                  color: '#ffffff',
                  fontSize: '11px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {buyCompleted ? '✓' : '1'}
              </span>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span
                  style={{
                    fontSize: '13px',
                    fontWeight: currentTarget === 'BUY' ? 700 : 500,
                    color: currentTarget === 'BUY' ? '#0f766e' : '#475569',
                  }}
                >
                  1. แบบสำรวจ: การซื้อสินค้า
                </span>
                <span style={{ fontSize: '11px', color: '#64748b' }}>
                  {buyCompleted ? 'บันทึกแล้ว' : 'ขั้นตอนที่ 1'}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setError('');
                setCurrentTarget('NOT_BUY');
              }}
              style={{
                flex: 1,
                padding: '9px 12px',
                borderRadius: '8px',
                border: `1.5px solid ${currentTarget === 'NOT_BUY' ? '#0abab5' : '#e2e8f0'}`,
                background: currentTarget === 'NOT_BUY' ? '#f0fdfa' : '#f8fafc',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                textAlign: 'left',
                transition: 'all 0.15s ease',
              }}
            >
              <span
                style={{
                  width: '22px',
                  height: '22px',
                  borderRadius: '50%',
                  background: notBuyCompleted
                    ? '#0d9488'
                    : currentTarget === 'NOT_BUY'
                      ? '#0abab5'
                      : '#94a3b8',
                  color: '#ffffff',
                  fontSize: '11px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {notBuyCompleted ? '✓' : '2'}
              </span>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span
                  style={{
                    fontSize: '13px',
                    fontWeight: currentTarget === 'NOT_BUY' ? 700 : 500,
                    color: currentTarget === 'NOT_BUY' ? '#0f766e' : '#475569',
                  }}
                >
                  2. แบบสำรวจ: สินค้าแนะนำที่ไม่ซื้อ
                </span>
                <span style={{ fontSize: '11px', color: '#64748b' }}>
                  {notBuyCompleted
                    ? 'บันทึกครบแล้ว'
                    : notBuyTotalCount > 1
                      ? `ทำแล้ว ${notBuyCompletedCount}/${notBuyTotalCount} สินค้า`
                      : 'ขั้นตอนที่ 2'}
                </span>
              </div>
            </button>
          </div>
        )}

        {/* D203: Per-product tabs & spotlight banner for NOT_BUY surveys */}
        {isPerProductNotBuy && activeProductName && (
          <div
            style={{
              background: '#fffbeb',
              border: '1.5px solid #fcd34d',
              borderRadius: '10px',
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                flexWrap: 'wrap',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <PackageX size={18} color="#d97706" style={{ flexShrink: 0 }} />
                <strong style={{ fontSize: '13.5px', color: '#92400e' }}>
                  {isDualSurvey
                    ? `สินค้าแนะนำที่ไม่ได้ซื้อ (${notBuyCompletedCount}/${unboughtProducts.length} รายการ)`
                    : `สินค้าที่ลูกค้าไม่ได้ซื้อ (${notBuyCompletedCount}/${unboughtProducts.length} รายการ)`}
                </strong>
              </div>
              {unboughtProducts.length > 1 && (
                <span
                  style={{
                    fontSize: '11.5px',
                    color: '#92400e',
                    fontWeight: 500,
                  }}
                >
                  ตอบแยกทีละสินค้า
                </span>
              )}
            </div>

            {/* Product selector tabs */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {unboughtProducts.map((pName, pIdx) => {
                const isActive = pIdx === activeProductIndex;
                const isDone = completedProducts.includes(pName);
                const isPart = !isDone && partialProducts.includes(pName);
                return (
                  <button
                    key={pName}
                    type="button"
                    onClick={() => {
                      setError('');
                      setActiveProductIndex(pIdx);
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 11px',
                      borderRadius: '8px',
                      fontSize: '12.5px',
                      fontWeight: isActive ? 700 : 600,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      border: isActive
                        ? '2px solid #0abab5'
                        : isDone
                          ? '1.5px solid #86efac'
                          : '1.5px solid #fde68a',
                      background: isActive
                        ? '#f0fdfa'
                        : isDone
                          ? '#dcfce7'
                          : '#ffffff',
                      color: isActive
                        ? '#0f766e'
                        : isDone
                          ? '#166534'
                          : '#78350f',
                    }}
                  >
                    <span
                      style={{
                        width: '18px',
                        height: '18px',
                        borderRadius: '50%',
                        fontSize: '11px',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        background: isDone
                          ? '#16a34a'
                          : isActive
                            ? '#0abab5'
                            : isPart
                              ? '#f59e0b'
                              : '#fde68a',
                        color: isDone || isActive || isPart ? '#ffffff' : '#92400e',
                      }}
                    >
                      {isDone ? <Check size={11} strokeWidth={3} /> : pIdx + 1}
                    </span>
                    <span>{pName}</span>
                    {isPart && !isActive && (
                      <span style={{ fontSize: '10.5px', color: '#b45309' }}>
                        (ค้างทำ)
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active product spotlight */}
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #fde68a',
                borderRadius: '8px',
                padding: '8px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ fontSize: '13px', color: '#78350f' }}>
                กำลังตอบสำหรับสินค้า:{' '}
                <strong style={{ color: '#0f172a', fontSize: '13.5px' }}>
                  {activeProductName}
                </strong>
              </div>
              {unboughtProducts.length > 1 && (
                <span
                  style={{
                    fontSize: '11.5px',
                    fontWeight: 600,
                    color: '#0f766e',
                    background: '#f0fdfa',
                    border: '1px solid #99f6e4',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  ชิ้นที่ {activeProductIndex + 1} / {unboughtProducts.length}
                </span>
              )}
            </div>
          </div>
        )}

        {loading ? (
          <p
            className="muted"
            style={{ textAlign: 'center', padding: '1.5rem 0' }}
          >
            กำลังโหลดแบบสำรวจ...
          </p>
        ) : questions.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '2rem 1rem',
              background: '#f8fafc',
              borderRadius: '10px',
              border: '1px solid #e2e8f0',
            }}
          >
            <FileQuestion
              size={40}
              color="#94a3b8"
              style={{ marginBottom: '8px' }}
            />
            <h4 style={{ margin: '0 0 6px', color: '#1e293b' }}>
              ยังไม่มีคำถามแบบสำรวจ
            </h4>
            <p
              className="muted"
              style={{ margin: '0 0 16px', fontSize: '13px' }}
            >
              ยังไม่มีคำถามที่เปิดใช้งานสำหรับ
              {currentTarget === 'BUY' ? 'กรณีซื้อ' : 'กรณีไม่ซื้อ'}ในระบบ
            </p>
            <Button
              onClick={() => {
                if (isDualSurvey && currentTarget === 'BUY' && !notBuyCompleted) {
                  setCurrentTarget('NOT_BUY');
                } else {
                  onComplete(undefined, recordedResponses);
                }
              }}
            >
              ดำเนินการต่อ
            </Button>
          </div>
        ) : (
          <>
            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}
            >
              <p className="muted" style={{ margin: 0, fontSize: '13px' }}>
                {isPerProductNotBuy && activeProductName
                  ? `พนักงานสอบถามเหตุผลที่ลูกค้าไม่ได้ซื้อ "${activeProductName}" และบันทึกคำตอบลงในแบบสำรวจ`
                  : 'พนักงานสอบถามความคิดเห็นจากลูกค้าและบันทึกคำตอบลงในแบบสำรวจ'}
              </p>
              {questions.some((q) => q.requiredNow) && (
                <p
                  style={{
                    margin: 0,
                    fontSize: '12px',
                    color: '#b45309',
                    fontWeight: 600,
                  }}
                >
                  ข้อที่มีเครื่องหมาย &quot;ตอบทันที&quot;
                  บังคับต้องตอบก่อนกด &quot;ไว้ทำทีหลัง&quot;
                </p>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
              }}
            >
              {questions.map((q, idx) => {
                const answered = isQuestionAnswered(q);
                return (
                  <div
                    key={q.id}
                    style={{
                      background: answered ? '#f0fdfa' : '#ffffff',
                      border: `1.5px solid ${answered ? '#0abab5' : '#e2e8f0'}`,
                      borderRadius: '10px',
                      padding: '14px',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: '8px',
                        marginBottom: '6px',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '6px',
                        }}
                      >
                        <strong
                          style={{ fontSize: '14.5px', color: '#0f172a' }}
                        >
                          {idx + 1}. {q.title}
                          {q.required && (
                            <span
                              style={{ color: '#dc2626', marginLeft: '4px' }}
                            >
                              *
                            </span>
                          )}
                        </strong>
                        {q.requiredNow && (
                          <span
                            style={{
                              fontSize: '11px',
                              background: '#fef3c7',
                              color: '#b45309',
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontWeight: 700,
                            }}
                          >
                            ตอบทันที
                          </span>
                        )}
                      </div>
                      {answered && (
                        <CheckCircle2
                          size={16}
                          color="#0d9488"
                          style={{ flexShrink: 0, marginTop: '2px' }}
                        />
                      )}
                    </div>

                    {q.description && (
                      <p
                        style={{
                          margin: '0 0 10px',
                          fontSize: '12.5px',
                          color: '#64748b',
                        }}
                      >
                        {q.description}
                      </p>
                    )}

                    {/* Single choice */}
                    {q.questionType === 'SINGLE_CHOICE' && q.options && (
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                          marginTop: '8px',
                        }}
                      >
                        {q.options.map((opt) => {
                          const isSelected = answers[q.id] === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handleSingleChoice(q.id, opt)}
                              style={{
                                textAlign: 'left',
                                padding: '9px 12px',
                                borderRadius: '8px',
                                border: isSelected
                                  ? '1.5px solid #0abab5'
                                  : '1px solid #cbd5e1',
                                background: isSelected ? '#ccfbf1' : '#ffffff',
                                color: isSelected ? '#0f766e' : '#1e293b',
                                fontWeight: isSelected ? 600 : 500,
                                fontSize: '13.5px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                              }}
                            >
                              <span
                                style={{
                                  width: '14px',
                                  height: '14px',
                                  borderRadius: '50%',
                                  border: `2px solid ${isSelected ? '#0abab5' : '#94a3b8'}`,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                {isSelected && (
                                  <span
                                    style={{
                                      width: '6px',
                                      height: '6px',
                                      borderRadius: '50%',
                                      background: '#0abab5',
                                    }}
                                  />
                                )}
                              </span>
                              <span>{opt}</span>
                            </button>
                          );
                        })}

                        {q.allowOther && (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '6px',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => handleSingleChoice(q.id, 'OTHER')}
                              style={{
                                textAlign: 'left',
                                padding: '9px 12px',
                                borderRadius: '8px',
                                border:
                                  answers[q.id] === 'OTHER'
                                    ? '1.5px solid #0abab5'
                                    : '1px solid #cbd5e1',
                                background:
                                  answers[q.id] === 'OTHER'
                                    ? '#ccfbf1'
                                    : '#ffffff',
                                color:
                                  answers[q.id] === 'OTHER'
                                    ? '#0f766e'
                                    : '#1e293b',
                                fontWeight:
                                  answers[q.id] === 'OTHER' ? 600 : 500,
                                fontSize: '13.5px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                              }}
                            >
                              <span
                                style={{
                                  width: '14px',
                                  height: '14px',
                                  borderRadius: '50%',
                                  border: `2px solid ${answers[q.id] === 'OTHER' ? '#0abab5' : '#94a3b8'}`,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                {answers[q.id] === 'OTHER' && (
                                  <span
                                    style={{
                                      width: '6px',
                                      height: '6px',
                                      borderRadius: '50%',
                                      background: '#0abab5',
                                    }}
                                  />
                                )}
                              </span>
                              <span>อื่น ๆ (โปรดระบุ)</span>
                            </button>
                            {answers[q.id] === 'OTHER' && (
                              <input
                                type="text"
                                placeholder="โปรดระบุรายละเอียด..."
                                value={otherTexts[q.id] || ''}
                                onChange={(e) =>
                                  handleOtherTextChange(q.id, e.target.value)
                                }
                                style={{
                                  padding: '8px 12px',
                                  borderRadius: '6px',
                                  border: '1.5px solid #0abab5',
                                  fontSize: '13px',
                                  width: '100%',
                                  boxSizing: 'border-box',
                                  backgroundColor: '#f0fdfa',
                                }}
                                autoFocus
                              />
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Multiple choice */}
                    {q.questionType === 'MULTIPLE_CHOICE' && q.options && (
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                          marginTop: '8px',
                        }}
                      >
                        {q.options.map((opt) => {
                          const isSelected = (
                            (answers[q.id] as string[]) || []
                          ).includes(opt);
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                handleToggleMultipleChoice(q.id, opt)
                              }
                              style={{
                                textAlign: 'left',
                                padding: '9px 12px',
                                borderRadius: '8px',
                                border: isSelected
                                  ? '1.5px solid #0abab5'
                                  : '1px solid #cbd5e1',
                                background: isSelected ? '#ccfbf1' : '#ffffff',
                                color: isSelected ? '#0f766e' : '#1e293b',
                                fontWeight: isSelected ? 600 : 500,
                                fontSize: '13.5px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                              }}
                            >
                              <span
                                style={{
                                  width: '14px',
                                  height: '14px',
                                  borderRadius: '3px',
                                  border: `2px solid ${isSelected ? '#0abab5' : '#94a3b8'}`,
                                  background: isSelected
                                    ? '#0abab5'
                                    : '#ffffff',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                {isSelected && (
                                  <span
                                    style={{
                                      color: '#ffffff',
                                      fontSize: '10px',
                                      lineHeight: 1,
                                      fontWeight: 700,
                                    }}
                                  >
                                    ✓
                                  </span>
                                )}
                              </span>
                              <span>{opt}</span>
                            </button>
                          );
                        })}

                        {q.allowOther && (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '6px',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleMultipleChoice(q.id, 'OTHER')
                              }
                              style={{
                                textAlign: 'left',
                                padding: '9px 12px',
                                borderRadius: '8px',
                                border: (
                                  (answers[q.id] as string[]) || []
                                ).includes('OTHER')
                                  ? '1.5px solid #0abab5'
                                  : '1px solid #cbd5e1',
                                background: (
                                  (answers[q.id] as string[]) || []
                                ).includes('OTHER')
                                  ? '#ccfbf1'
                                  : '#ffffff',
                                color: (
                                  (answers[q.id] as string[]) || []
                                ).includes('OTHER')
                                  ? '#0f766e'
                                  : '#1e293b',
                                fontWeight: (
                                  (answers[q.id] as string[]) || []
                                ).includes('OTHER')
                                  ? 600
                                  : 500,
                                fontSize: '13.5px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                              }}
                            >
                              <span
                                style={{
                                  width: '14px',
                                  height: '14px',
                                  borderRadius: '3px',
                                  border: `2px solid ${
                                    (
                                      (answers[q.id] as string[]) || []
                                    ).includes('OTHER')
                                      ? '#0abab5'
                                      : '#94a3b8'
                                  }`,
                                  background: (
                                    (answers[q.id] as string[]) || []
                                  ).includes('OTHER')
                                    ? '#0abab5'
                                    : '#ffffff',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                {((answers[q.id] as string[]) || []).includes(
                                  'OTHER',
                                ) && (
                                  <span
                                    style={{
                                      color: '#ffffff',
                                      fontSize: '10px',
                                      lineHeight: 1,
                                      fontWeight: 700,
                                    }}
                                  >
                                    ✓
                                  </span>
                                )}
                              </span>
                              <span>อื่น ๆ (โปรดระบุ)</span>
                            </button>
                            {((answers[q.id] as string[]) || []).includes(
                              'OTHER',
                            ) && (
                              <input
                                type="text"
                                placeholder="โปรดระบุรายละเอียด..."
                                value={otherTexts[q.id] || ''}
                                onChange={(e) =>
                                  handleOtherTextChange(q.id, e.target.value)
                                }
                                style={{
                                  padding: '8px 12px',
                                  borderRadius: '6px',
                                  border: '1.5px solid #0abab5',
                                  fontSize: '13px',
                                  width: '100%',
                                  boxSizing: 'border-box',
                                  backgroundColor: '#f0fdfa',
                                }}
                                autoFocus
                              />
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Text */}
                    {q.questionType === 'TEXT' && (
                      <textarea
                        rows={3}
                        placeholder="กรอกคำตอบหรือความคิดเห็นของลูกค้า..."
                        value={(answers[q.id] as string) || ''}
                        onChange={(e) => handleTextChange(q.id, e.target.value)}
                        style={{
                          width: '100%',
                          marginTop: '8px',
                          padding: '8px 10px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontSize: '13.5px',
                          fontFamily: 'inherit',
                          boxSizing: 'border-box',
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
