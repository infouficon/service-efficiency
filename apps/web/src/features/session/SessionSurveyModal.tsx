import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  CopyCheck,
  FileQuestion,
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

function isQuestionAnsweredForDraft(
  q: SurveyQuestion,
  answers: Record<string, string | string[]>,
  otherTexts: Record<string, string>,
): boolean {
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
}

function buildAnswerSummaryText(
  questions: SurveyQuestion[],
  answers: Record<string, string | string[]>,
  otherTexts: Record<string, string>,
): string {
  const parts: string[] = [];
  for (const q of questions) {
    if (!isQuestionAnsweredForDraft(q, answers, otherTexts)) continue;
    const raw = answers[q.id];
    if (q.questionType === 'MULTIPLE_CHOICE') {
      const list = (raw as string[]) || [];
      const formatted = list
        .map((item) =>
          item === 'OTHER'
            ? (otherTexts[q.id] || '').trim() || 'อื่น ๆ'
            : item,
        )
        .filter(Boolean);
      if (formatted.length > 0) parts.push(formatted.join(', '));
    } else if (raw === 'OTHER') {
      const txt = (otherTexts[q.id] || '').trim();
      parts.push(txt || 'อื่น ๆ');
    } else if (typeof raw === 'string' && raw.trim()) {
      parts.push(raw.trim());
    }
  }
  return parts.join(' · ');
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
    completedProducts,
  } = completion;

  const [currentTarget, setCurrentTarget] = useState<SurveyTarget>(() => {
    if (initialStep) return initialStep;
    if (isDualSurvey) {
      if (buyCompleted && !notBuyCompleted) return 'NOT_BUY';
      return 'BUY';
    }
    return target;
  });

  // Single-open accordion state: index of currently expanded product card (or null when all collapsed)
  const [expandedProductIndex, setExpandedProductIndex] = useState<
    number | null
  >(() => {
    if (unboughtProducts.length === 0) return null;
    const firstPendingIdx = unboughtProducts.findIndex(
      (p) => !completedProducts.includes(p),
    );
    return firstPendingIdx >= 0 ? firstPendingIdx : 0;
  });

  const isPerProductNotBuy =
    currentTarget === 'NOT_BUY' && unboughtProducts.length > 0;

  const [questionsByTarget, setQuestionsByTarget] = useState<
    Partial<Record<SurveyTarget, SurveyQuestion[]>>
  >({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // In-memory drafts per step/product so all accordion cards can be answered smoothly before saving
  const [draftAnswersByKey, setDraftAnswersByKey] = useState<
    Record<string, Record<string, string | string[]>>
  >({});
  const [draftOtherTextsByKey, setDraftOtherTextsByKey] = useState<
    Record<string, Record<string, string>>
  >({});

  const topAnchorRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const questions = questionsByTarget[currentTarget] ?? [];

  // Load questions once per SurveyTarget and cache them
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

  // Hydrate all relevant drafts (BUY, GENERAL NOT_BUY, or EVERY unbought product card) once questions load
  useEffect(() => {
    const list = questionsByTarget[currentTarget];
    if (!list) return;

    const keysToHydrate: Array<{ key: string; productName: string | null }> =
      currentTarget === 'BUY'
        ? [{ key: 'BUY', productName: null }]
        : unboughtProducts.length > 0
          ? unboughtProducts.map((pName) => ({
              key: `NOT_BUY::${pName}`,
              productName: pName,
            }))
          : [{ key: 'NOT_BUY::GENERAL', productName: null }];

    const missing = keysToHydrate.filter(
      ({ key }) => draftAnswersByKey[key] === undefined,
    );
    if (missing.length === 0) return;

    const nextAnswersPatch: Record<string, Record<string, string | string[]>> =
      {};
    const nextOthersPatch: Record<string, Record<string, string>> = {};

    for (const { key, productName } of missing) {
      const existingResponse = recordedResponses.find(
        (r) =>
          r.target === currentTarget &&
          (r.productName?.trim() || null) === productName,
      );
      const hydrated = hydrateAnswersFromResponse(list, existingResponse);
      nextAnswersPatch[key] = hydrated.answers;
      nextOthersPatch[key] = hydrated.otherTexts;
    }

    setDraftAnswersByKey((prev) => ({ ...prev, ...nextAnswersPatch }));
    setDraftOtherTextsByKey((prev) => ({ ...prev, ...nextOthersPatch }));
  }, [
    questionsByTarget,
    currentTarget,
    unboughtProducts,
    recordedResponses,
    draftAnswersByKey,
  ]);

  // Scroll modal to top when switching between BUY and NOT_BUY steps
  useEffect(() => {
    topAnchorRef.current?.scrollIntoView({
      block: 'start',
      behavior: 'instant' as ScrollBehavior,
    });
  }, [currentTarget]);

  const getDraft = (draftKey: string) => ({
    answers: draftAnswersByKey[draftKey] ?? {},
    otherTexts: draftOtherTextsByKey[draftKey] ?? {},
  });

  const isCardAllAnswered = (draftKey: string): boolean => {
    if (questions.length === 0) return true;
    const { answers, otherTexts } = getDraft(draftKey);
    return questions.every(
      (q) => !q.required || isQuestionAnsweredForDraft(q, answers, otherTexts),
    );
  };

  const isCardRequiredNowAnswered = (draftKey: string): boolean => {
    const { answers, otherTexts } = getDraft(draftKey);
    return questions
      .filter((q) => q.requiredNow)
      .every((q) => isQuestionAnsweredForDraft(q, answers, otherTexts));
  };

  const getCardAnsweredQuestions = (draftKey: string): SurveyQuestion[] => {
    const { answers, otherTexts } = getDraft(draftKey);
    return questions.filter((q) =>
      isQuestionAnsweredForDraft(q, answers, otherTexts),
    );
  };

  // Live per-product completion metrics (includes both saved and in-memory answered cards)
  const productCardStates = useMemo(() => {
    if (!isPerProductNotBuy) return [];
    return unboughtProducts.map((pName, idx) => {
      const key = `NOT_BUY::${pName}`;
      const answers = draftAnswersByKey[key] ?? {};
      const otherTexts = draftOtherTextsByKey[key] ?? {};
      const answeredCount = questions.filter((q) =>
        isQuestionAnsweredForDraft(q, answers, otherTexts),
      ).length;
      const allDone =
        questions.length > 0 &&
        questions.every(
          (q) =>
            !q.required || isQuestionAnsweredForDraft(q, answers, otherTexts),
        );
      const summaryText = buildAnswerSummaryText(
        questions,
        answers,
        otherTexts,
      );
      return {
        index: idx,
        productName: pName,
        key,
        allDone,
        hasAnyAnswer: answeredCount > 0,
        summaryText,
      };
    });
  }, [
    isPerProductNotBuy,
    unboughtProducts,
    draftAnswersByKey,
    draftOtherTextsByKey,
    questions,
  ]);

  const answeredCardsCount = productCardStates.filter((c) => c.allDone).length;

  const singleDraftKey =
    currentTarget === 'BUY' ? 'BUY' : 'NOT_BUY::GENERAL';

  const canSubmitCurrentStep = isPerProductNotBuy
    ? productCardStates.length > 0 && productCardStates.every((c) => c.allDone)
    : isCardAllAnswered(singleDraftKey);

  const handleToggleMultipleChoice = (
    draftKey: string,
    qId: string,
    opt: string,
  ) => {
    const current = (draftAnswersByKey[draftKey]?.[qId] as string[]) || [];
    const next = current.includes(opt)
      ? current.filter((x) => x !== opt)
      : [...current, opt];
    setDraftAnswersByKey((prev) => ({
      ...prev,
      [draftKey]: {
        ...(prev[draftKey] ?? {}),
        [qId]: next,
      },
    }));
  };

  const handleSingleChoice = (draftKey: string, qId: string, opt: string) => {
    setDraftAnswersByKey((prev) => ({
      ...prev,
      [draftKey]: {
        ...(prev[draftKey] ?? {}),
        [qId]: opt,
      },
    }));
  };

  const handleTextChange = (draftKey: string, qId: string, text: string) => {
    setDraftAnswersByKey((prev) => ({
      ...prev,
      [draftKey]: {
        ...(prev[draftKey] ?? {}),
        [qId]: text,
      },
    }));
  };

  const handleOtherTextChange = (
    draftKey: string,
    qId: string,
    text: string,
  ) => {
    setDraftOtherTextsByKey((prev) => ({
      ...prev,
      [draftKey]: {
        ...(prev[draftKey] ?? {}),
        [qId]: text,
      },
    }));
  };

  const scrollToCard = (idx: number) => {
    requestAnimationFrame(() => {
      cardRefs.current[idx]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    });
  };

  const handleGoToNextUnansweredCard = (currentIndex: number) => {
    const nextAfter = productCardStates.find(
      (c) => c.index > currentIndex && !c.allDone,
    );
    const firstUnanswered =
      nextAfter ?? productCardStates.find((c) => !c.allDone);
    if (firstUnanswered) {
      setExpandedProductIndex(firstUnanswered.index);
      scrollToCard(firstUnanswered.index);
    } else {
      setExpandedProductIndex(null);
    }
  };

  const handleCopyAnswersToRemainingCards = (sourceKey: string) => {
    const sourceAnswers = draftAnswersByKey[sourceKey] ?? {};
    const sourceOthers = draftOtherTextsByKey[sourceKey] ?? {};

    const remainingTargets = productCardStates.filter(
      (c) => c.key !== sourceKey && !c.allDone,
    );
    if (remainingTargets.length === 0) return;

    setDraftAnswersByKey((prev) => {
      const next = { ...prev };
      for (const targetCard of remainingTargets) {
        next[targetCard.key] = { ...sourceAnswers };
      }
      return next;
    });
    setDraftOtherTextsByKey((prev) => {
      const next = { ...prev };
      for (const targetCard of remainingTargets) {
        next[targetCard.key] = { ...sourceOthers };
      }
      return next;
    });
    // Collapse active card so staff sees all green ✓ summary cards before pressing บันทึก
    setExpandedProductIndex(null);
  };

  const handlePostpone = async () => {
    if (!session.id) {
      onComplete(undefined, recordedResponses);
      return;
    }

    if (isPerProductNotBuy) {
      // Check if any started-but-incomplete card misses a requiredNow question
      for (const card of productCardStates) {
        if (card.hasAnyAnswer && !card.allDone) {
          if (!isCardRequiredNowAnswered(card.key)) {
            setExpandedProductIndex(card.index);
            scrollToCard(card.index);
            setError(
              `กรุณาตอบคำถามที่จำเป็นต้อง "ตอบทันที" สำหรับสินค้า "${card.productName}" ให้ครบก่อนกดไว้ทำทีหลัง`,
            );
            return;
          }
        }
      }

      const cardsToSave = productCardStates.filter((c) => c.hasAnyAnswer);
      if (cardsToSave.length === 0) {
        onComplete(undefined, recordedResponses);
        return;
      }

      setBusy(true);
      setError('');
      try {
        let nextResponses = recordedResponses;
        let lastRes: SurveyResponseItem | undefined;

        for (const card of cardsToSave) {
          const { answers, otherTexts } = getDraft(card.key);
          const answeredQs = card.allDone
            ? questions
            : getCardAnsweredQuestions(card.key);
          const formattedAnswers = buildFormattedAnswers(
            answeredQs,
            answers,
            otherTexts,
          );
          const res = await submitSurveyResponseApi({
            sessionId: session.id,
            target: 'NOT_BUY',
            productName: card.productName,
            answers: formattedAnswers,
            completed: card.allDone,
            unboughtProducts: [card.productName],
          });
          nextResponses = upsertSurveyResponseInList(nextResponses, res);
          lastRes = res;
        }

        onComplete(lastRes, nextResponses);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'บันทึกคำตอบไม่สำเร็จ');
      } finally {
        setBusy(false);
      }
      return;
    }

    // Standard single-form postpone (BUY or general NOT_BUY)
    if (!isCardRequiredNowAnswered(singleDraftKey)) {
      setError(
        'กรุณาตอบคำถามที่จำเป็นต้อง "ตอบทันที" ให้ครบก่อนกดไว้ทำทีหลัง',
      );
      return;
    }

    setBusy(true);
    setError('');
    try {
      const answeredQuestions = getCardAnsweredQuestions(singleDraftKey);
      if (answeredQuestions.length > 0) {
        const { answers, otherTexts } = getDraft(singleDraftKey);
        const formattedAnswers = buildFormattedAnswers(
          answeredQuestions,
          answers,
          otherTexts,
        );

        const res = await submitSurveyResponseApi({
          sessionId: session.id,
          target: currentTarget,
          productName: null,
          answers: formattedAnswers,
          completed: false,
          unboughtProducts:
            currentTarget === 'NOT_BUY' ? unboughtProducts : undefined,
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

  const handleSubmit = async () => {
    if (!session.id) {
      onComplete(undefined, recordedResponses);
      return;
    }

    if (!canSubmitCurrentStep) {
      if (isPerProductNotBuy) {
        const firstIncomplete = productCardStates.find((c) => !c.allDone);
        if (firstIncomplete) {
          setExpandedProductIndex(firstIncomplete.index);
          scrollToCard(firstIncomplete.index);
          setError(
            `กรุณาตอบแบบสำรวจสำหรับสินค้า "${firstIncomplete.productName}" ให้ครบก่อนบันทึก`,
          );
          return;
        }
      }
      setError('กรุณาตอบคำถามให้ครบทุกข้อก่อนดำเนินการต่อ');
      return;
    }

    setBusy(true);
    setError('');
    try {
      let nextResponses = recordedResponses;
      let lastRes: SurveyResponseItem | undefined;

      if (isPerProductNotBuy) {
        for (const card of productCardStates) {
          const { answers, otherTexts } = getDraft(card.key);
          const formattedAnswers = buildFormattedAnswers(
            questions,
            answers,
            otherTexts,
          );
          const res = await submitSurveyResponseApi({
            sessionId: session.id,
            target: 'NOT_BUY',
            productName: card.productName,
            answers: formattedAnswers,
            completed: true,
            unboughtProducts: [card.productName],
          });
          nextResponses = upsertSurveyResponseInList(nextResponses, res);
          lastRes = res;
        }
      } else {
        const { answers, otherTexts } = getDraft(singleDraftKey);
        const formattedAnswers = buildFormattedAnswers(
          questions,
          answers,
          otherTexts,
        );
        const res = await submitSurveyResponseApi({
          sessionId: session.id,
          target: currentTarget,
          productName: null,
          answers: formattedAnswers,
          completed: true,
          unboughtProducts:
            currentTarget === 'NOT_BUY' ? unboughtProducts : undefined,
        });
        nextResponses = upsertSurveyResponseInList(nextResponses, res);
        lastRes = res;
      }

      setRecordedResponses(nextResponses);

      const nextStatus = getSurveyCompletionStatus({
        ...session,
        surveyResponses: nextResponses,
      });

      if (isDualSurvey && currentTarget === 'BUY' && !nextStatus.notBuyDone) {
        setCurrentTarget('NOT_BUY');
        const firstPendingIdx = unboughtProducts.findIndex((p) =>
          nextStatus.remainingProducts.includes(p),
        );
        setExpandedProductIndex(firstPendingIdx >= 0 ? firstPendingIdx : 0);
      } else if (isDualSurvey && !nextStatus.buyDone) {
        setCurrentTarget('BUY');
      } else {
        onComplete(lastRes, nextResponses);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกแบบสำรวจไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  };

  const renderQuestionsList = (draftKey: string) => {
    const { answers, otherTexts } = getDraft(draftKey);
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        {questions.map((q, idx) => {
          const answered = isQuestionAnsweredForDraft(q, answers, otherTexts);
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
                  <strong style={{ fontSize: '14.5px', color: '#0f172a' }}>
                    {idx + 1}. {q.title}
                    {q.required && (
                      <span style={{ color: '#dc2626', marginLeft: '4px' }}>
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
                        onClick={() => handleSingleChoice(draftKey, q.id, opt)}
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
                            flexShrink: 0,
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
                        onClick={() =>
                          handleSingleChoice(draftKey, q.id, 'OTHER')
                        }
                        style={{
                          textAlign: 'left',
                          padding: '9px 12px',
                          borderRadius: '8px',
                          border:
                            answers[q.id] === 'OTHER'
                              ? '1.5px solid #0abab5'
                              : '1px solid #cbd5e1',
                          background:
                            answers[q.id] === 'OTHER' ? '#ccfbf1' : '#ffffff',
                          color:
                            answers[q.id] === 'OTHER' ? '#0f766e' : '#1e293b',
                          fontWeight: answers[q.id] === 'OTHER' ? 600 : 500,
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
                            flexShrink: 0,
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
                            handleOtherTextChange(
                              draftKey,
                              q.id,
                              e.target.value,
                            )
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
                          handleToggleMultipleChoice(draftKey, q.id, opt)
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
                            background: isSelected ? '#0abab5' : '#ffffff',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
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
                          handleToggleMultipleChoice(draftKey, q.id, 'OTHER')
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
                              ((answers[q.id] as string[]) || []).includes(
                                'OTHER',
                              )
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
                            flexShrink: 0,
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
                            handleOtherTextChange(
                              draftKey,
                              q.id,
                              e.target.value,
                            )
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
                  onChange={(e) =>
                    handleTextChange(draftKey, q.id, e.target.value)
                  }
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
    );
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
      : isDualSurvey && currentTarget === 'NOT_BUY' && !buyCompleted
        ? 'บันทึกและไปขั้นตอนการซื้อ'
        : 'บันทึก';

  const modalFooter =
    !loading && questions.length > 0 ? (
      <div className="survey-modal-footer">
        <Button variant="secondary" onClick={handlePostpone} disabled={busy}>
          ไว้ทำทีหลัง
        </Button>
        <Button
          variant="primary"
          onClick={handleSubmit}
          disabled={!canSubmitCurrentStep || busy}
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
                  background:
                    notBuyCompleted ||
                    (isPerProductNotBuy &&
                      answeredCardsCount === unboughtProducts.length)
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
                    : unboughtProducts.length > 1
                      ? `ตอบแล้ว ${isPerProductNotBuy ? answeredCardsCount : completion.notBuyCompletedCount}/${unboughtProducts.length} รายการ`
                      : 'ขั้นตอนที่ 2'}
                </span>
              </div>
            </button>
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
        ) : isPerProductNotBuy ? (
          /* D203: Expandable Accordion Cards per Unbought Product */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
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
                <span
                  style={{
                    fontSize: '13.5px',
                    color: '#64748b',
                    fontWeight: 500,
                  }}
                >
                  ตอบแยกทีละสินค้า · ตอบแล้ว{' '}
                  <strong style={{ color: '#0f766e' }}>
                    {answeredCardsCount}/{unboughtProducts.length}
                  </strong>{' '}
                  รายการ
                </span>
              </div>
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

            {productCardStates.map((card) => {
              const isExpanded = expandedProductIndex === card.index;
              const remainingOtherCount = productCardStates.filter(
                (other) => other.key !== card.key && !other.allDone,
              ).length;

              return (
                <div
                  key={card.productName}
                  ref={(el) => {
                    cardRefs.current[card.index] = el;
                  }}
                  style={{
                    background: '#ffffff',
                    border: isExpanded
                      ? '2px solid var(--primary, #0abab5)'
                      : card.allDone
                        ? '1.5px solid rgba(10, 186, 181, 0.35)'
                        : '1.5px solid var(--border-color, #e2e8f0)',
                    borderRadius: '14px',
                    boxShadow: isExpanded
                      ? '0 2px 10px rgba(10, 186, 181, 0.12)'
                      : '0 1px 2px rgba(0, 0, 0, 0.02)',
                    overflow: 'hidden',
                    transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
                  }}
                >
                  {/* Accordion Header */}
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setExpandedProductIndex(isExpanded ? null : card.index);
                    }}
                    aria-expanded={isExpanded}
                    style={{
                      width: '100%',
                      padding: '14px 16px',
                      background: isExpanded
                        ? 'var(--primary-subtle, #f0fdfa)'
                        : '#ffffff',
                      border: 'none',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '12px',
                      textAlign: 'left',
                      transition: 'background 0.15s ease',
                    }}
                  >
                    {/* Left status circle: ✓ when answered, step number otherwise */}
                    <span
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        flexShrink: 0,
                        marginTop: '1px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '13px',
                        fontWeight: 700,
                        background: card.allDone
                          ? 'var(--primary-subtle, #e8f7f6)'
                          : isExpanded
                            ? 'var(--primary, #0abab5)'
                            : '#f1f5f9',
                        color: card.allDone
                          ? '#0d9488'
                          : isExpanded
                            ? '#ffffff'
                            : '#475569',
                        border: card.allDone
                          ? '1px solid rgba(10, 186, 181, 0.3)'
                          : 'none',
                      }}
                    >
                      {card.allDone ? (
                        <Check size={15} strokeWidth={2.8} />
                      ) : (
                        card.index + 1
                      )}
                    </span>

                    {/* Middle: Product Name + Answer Summary or Unanswered Status */}
                    <div
                      style={{
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '15px',
                          fontWeight: 700,
                          color: 'var(--text-primary, #0f172a)',
                          lineHeight: 1.35,
                          wordBreak: 'break-word',
                        }}
                      >
                        {card.productName}
                      </span>

                      {card.allDone && card.summaryText ? (
                        <span
                          style={{
                            fontSize: '13px',
                            fontWeight: 500,
                            color: 'var(--primary-dark, #0f766e)',
                            lineHeight: 1.4,
                            wordBreak: 'break-word',
                          }}
                        >
                          สาเหตุ: {card.summaryText}
                        </span>
                      ) : card.hasAnyAnswer ? (
                        <span
                          style={{
                            fontSize: '13px',
                            fontWeight: 600,
                            color: '#b45309',
                          }}
                        >
                          ตอบบางส่วนแล้ว
                          {card.summaryText ? ` · ${card.summaryText}` : ''}
                        </span>
                      ) : (
                        <span
                          style={{
                            fontSize: '13px',
                            fontWeight: 600,
                            color: '#92400e',
                          }}
                        >
                          ยังไม่ได้ตอบ
                        </span>
                      )}
                    </div>

                    {/* Right expand/collapse chevron */}
                    <span
                      style={{
                        color: isExpanded
                          ? 'var(--primary-dark, #0f766e)'
                          : '#64748b',
                        flexShrink: 0,
                        marginTop: '4px',
                        display: 'inline-flex',
                        alignItems: 'center',
                      }}
                    >
                      {isExpanded ? (
                        <ChevronUp size={18} />
                      ) : (
                        <ChevronDown size={18} />
                      )}
                    </span>
                  </button>

                  {/* Accordion Body: Questions for this product */}
                  {isExpanded && (
                    <div
                      style={{
                        padding: '14px 16px 16px',
                        borderTop: '1px solid #e2e8f0',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '14px',
                      }}
                    >
                      {renderQuestionsList(card.key)}

                      {/* Card footer shortcuts when multiple unbought products exist */}
                      {unboughtProducts.length > 1 &&
                        card.allDone &&
                        remainingOtherCount > 0 && (
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                              flexWrap: 'wrap',
                              paddingTop: '10px',
                              borderTop: '1px dashed #e2e8f0',
                            }}
                          >
                            <Button
                              variant="secondary"
                              onClick={() =>
                                handleCopyAnswersToRemainingCards(card.key)
                              }
                              disabled={busy}
                              title="คัดลอกคำตอบชุดนี้ไปยังสินค้าที่ยังไม่ได้ตอบทั้งหมด (สามารถเปิดแก้ไขรายชิ้นก่อนกดบันทึกได้)"
                            >
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  fontSize: '12.5px',
                                }}
                              >
                                <CopyCheck size={14} />
                                ใช้คำตอบนี้กับที่เหลือทั้งหมด (+
                                {remainingOtherCount})
                              </span>
                            </Button>

                            <Button
                              variant="primary"
                              onClick={() =>
                                handleGoToNextUnansweredCard(card.index)
                              }
                              disabled={busy}
                            >
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  fontSize: '12.5px',
                                }}
                              >
                                ไปสินค้าถัดไป
                                <ArrowRight size={14} />
                              </span>
                            </Button>
                          </div>
                        )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* Standard single-form view (BUY or general NOT_BUY with no products) */
          <>
            <div
              style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}
            >
              <p className="muted" style={{ margin: 0, fontSize: '13px' }}>
                พนักงานสอบถามความคิดเห็นจากลูกค้าและบันทึกคำตอบลงในแบบสำรวจ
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

            {renderQuestionsList(singleDraftKey)}
          </>
        )}
      </div>
    </Modal>
  );
}
