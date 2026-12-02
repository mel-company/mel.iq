import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronRight,
  ImagePlus,
  Loader2,
  Mic,
  Paperclip,
  Sparkle,
  Square,
  X,
} from "@/components/icons";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import {
  useCredits,
  useCreditPurchaseStatus,
  aiGeneratorKeys,
} from "@/api/wrappers/aiStoreGenerator.wrappers";
import {
  aiStoreGeneratorAPI,
  type DesignAnswers,
  type DesignQuestion,
  type FailureCode,
  type GenerationEvent,
} from "@/api/endpoints/aiStoreGenerator.endpoints";
import {
  type ActiveRun,
  clearActiveRun,
  onResumeRequest,
  readActiveRun,
  writeActiveRun,
} from "./activeRun";
import GenerationProgress, {
  preloadMascot,
  type GenerationPhase,
  type ProgressEntry,
} from "./GenerationProgress";
import type {
  PageDesign,
  PlannedStep,
} from "@/api/endpoints/aiStoreGenerator.endpoints";
import SuccessModal from "./SuccessModal";
import BuyCreditsModal from "./BuyCreditsModal";
import UnlimitedCreditsBadge from "./UnlimitedCreditsBadge";
import { parsePlanUpgradeRequired } from "@/utils/planUpgrade";
import { useGrowPlanName } from "@/api/wrappers/plan.wrappers";
import { useLocation, useNavigate } from "react-router-dom";
import {
  PROMPT_DRAFT_KEY,
  consumePromptPending,
  markPromptPending,
  wantsPromptFocus,
} from "@/utils/promptHandoff";

/**
 * The landing page's primary call to action: describe a store, get one.
 *
 * The draft is mirrored to sessionStorage because signing up involves an OTP
 * round trip, and losing a carefully typed prompt to a stray reload is the
 * fastest way to lose the user.
 */

const DRAFT_KEY = PROMPT_DRAFT_KEY;

/** Mirrors PROMPT_MAX_LENGTH on the server, so the limit is visible while
 *  typing rather than arriving as a 400 after a submit. */
const PROMPT_MAX_LENGTH = 8000;
const PROMPT_MIN_LENGTH = 10;
/**
 * The questions this wizard can actually put in front of someone.
 *
 * The server filters these too, and this is the second half of the same guard
 * rather than a duplicate of it. Questions are persisted on the generation row
 * and a row outlives the code that wrote it, so a proposal made before a deploy
 * can carry a question the pipeline has since stopped asking. It arrives as a
 * kind with no branch here and no options under it, and renders as a heading
 * with nothing beneath — a card the merchant cannot answer, counted towards
 * "6 of 6", reachable only by going back.
 *
 * Filtered where the questions enter rather than where they are drawn, because
 * `questionIndex` counts them: dropping one at render time would leave the
 * index pointing at a different question than the dots say.
 */
const answerable = (questions: unknown): DesignQuestion[] =>
  (Array.isArray(questions) ? questions : []).filter(
    (question): question is DesignQuestion =>
      !!question &&
      typeof question.id === "string" &&
      Array.isArray(question.options) &&
      question.options.length > 0,
  );

/** The question the server asks first, whose answer narrows the template pick. */
const LOOK_QUESTION_ID = "store-style";

/** Where to resume: the first question with no answer yet, or past the end. */
const firstUnanswered = (questions: DesignQuestion[], answers: DesignAnswers): number => {
  const index = questions.findIndex((question) => !answers[question.id]?.length);
  return index === -1 ? questions.length : index;
};

/** True when `next` asks something `current` does not. */
const asksMore = (current: DesignQuestion[], next: DesignQuestion[]): boolean =>
  next.some((question) => !current.some((known) => known.id === question.id));

const MAX_IMAGES = 3;
/**
 * Brand-kit pages accepted.
 *
 * What the references endpoint takes in one call, and what one vision call can
 * carry as image parts. A kit is usually a logo, a palette page and a type
 * page, which is exactly three.
 */
const MAX_BRAND_KIT = 3;
/** Downscaled before upload — a phone photo is megabytes of no extra signal. */
const MAX_IMAGE_EDGE = 1600;

/**
 * A picked reference, with the object url its thumbnail is drawn from.
 *
 * The url is carried alongside the file rather than derived at render time:
 * `URL.createObjectURL` in a render body mints a new url on every keystroke in
 * the prompt and leaks every one of them.
 */
interface ReferenceImage {
  file: File;
  url: string;
}

/**
 * The four chips under the composer.
 *
 * The Figma frame fills them with assistant questions ("ما المنتجات الأكثر
 * مبيعاً؟"), but this box builds a store rather than answering questions, so
 * they carry store descriptions instead — the affordance the design draws,
 * pointed at what the button actually does.
 */
const STARTER_PROMPTS = [
  "متجر إلكترونيات وهواتف ذكية في بغداد",
  "متجر عبايات وأزياء نسائية بهوية أنيقة",
  "متجر عطور ومستحضرات تجميل",
  "متجر قرطاسية ومستلزمات مكتبية",
];

/** A starter prompt chip. It fills the box rather than submitting, because
 *  the merchant still wants to edit the description before spending a
 *  credit on it. `inert` marks the marquee's duplicate copy. */
function StarterChip({
  starter,
  inert = false,
  onPick,
}: {
  starter: string;
  inert?: boolean;
  onPick: (starter: string) => void;
}) {
  return (
    <button
      type="button"
      dir="rtl"
      tabIndex={inert ? -1 : undefined}
      onClick={() => onPick(starter)}
      className="composer-chip shrink-0 whitespace-nowrap rounded-xl border border-hairline px-4 py-2.5 text-xs text-frost transition-colors hover:border-brand-primary/30 hover:bg-glass"
    >
      {starter}
    </button>
  );
}

/** Same pattern the server uses to spot a Figma link in free text. */
const FIGMA_URL =
  /@?(https?:\/\/(?:www\.)?figma\.com\/(?:design|file|board)\/[^\s]+)/;

const recommendedAnswers = (questions: DesignQuestion[]): DesignAnswers =>
  Object.fromEntries(
    questions.map((question) => [
      question.id,
      question.options
        .filter((option) => option.recommended)
        .map((option) => option.value),
    ]),
  );

type Phase =
  | "idle"
  | "uploading"
  /**
   * Deciding the design, and asking the merchant the open questions while it
   * happens. Nothing has been built and nothing charged yet.
   *
   * There is no separate review phase any more. The design was being finished
   * and then put on screen for approval, which turned a wait into a wait plus
   * a reading task — and buried the questions underneath it. The design is now
   * kept under the hood and the questions own the wait.
   */
  | "designing"
  | "generating"
  | "polling"
  /**
   * A design that is finished and waiting on the merchant to approve its build.
   *
   * This is what a resumed run turns out to be more often than not. The server
   * marks a completed proposal `PENDING` and leaves it there — the row is the
   * input `/generate` consumes — so nothing is executing and no amount of
   * polling will move it. Only the merchant can, and only by spending a
   * credit, so the modal asks rather than deciding for them.
   */
  | "awaiting"
  | "done";

/** Re-encodes an image to at most MAX_IMAGE_EDGE on its long side. */
async function downscale(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;

  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;

  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1) return file;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85),
  );
  if (!blob) return file;

  return new File([blob], file.name.replace(/\.\w+$/, ".jpg"), {
    type: "image/jpeg",
  });
}

export default function PromptComposer() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: credits, isLoading: creditsLoading } = useCredits(Boolean(user));
  const queryClient = useQueryClient();
  const handledCreditReturn = useRef(false);
  const [creditReturnPaymentId] = useState(() => {
    if (typeof window === "undefined") return null;
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get("paymentId");
    if (fromQuery) return fromQuery;
    if (params.get("result") || params.get("status")) {
      return sessionStorage.getItem("mel_last_credit_payment_id");
    }
    return null;
  });
  const { data: creditPurchase } = useCreditPurchaseStatus(
    creditReturnPaymentId,
    Boolean(creditReturnPaymentId),
  );

  useEffect(() => {
    if (!creditReturnPaymentId || handledCreditReturn.current) return;
    const status = creditPurchase?.status;
    if (status !== "PAID" && status !== "FAILED" && status !== "EXPIRED") {
      return;
    }

    handledCreditReturn.current = true;
    sessionStorage.removeItem("mel_last_credit_payment_id");
    if (status === "PAID") {
      toast.success("تم شحن الرصيد بنجاح");
      queryClient.invalidateQueries({ queryKey: aiGeneratorKeys.credits() });
    } else {
      toast.error("فشلت عملية الدفع أو انتهت صلاحيتها");
    }

    const params = new URLSearchParams(window.location.search);
    params.delete("paymentId");
    params.delete("result");
    params.delete("status");
    const clean =
      params.toString().length > 0
        ? `?${params.toString()}`
        : window.location.pathname;
    window.history.replaceState({}, "", clean);
  }, [creditReturnPaymentId, creditPurchase, queryClient]);

  const [prompt, setPrompt] = useState(
    () => sessionStorage.getItem(DRAFT_KEY) || "",
  );
  const [images, setImages] = useState<ReferenceImage[]>([]);
  /**
   * The merchant's own brand kit.
   *
   * Kept apart from the design references on purpose: these are brand assets
   * to build the store *from*, not screens to design *like*. Mixed into
   * `referenceImages` a palette page would be transcribed as a layout and
   * reproduced as one, which is the failure mode this whole flow exists to fix.
   *
   * A kit rather than a logo, and several files rather than one. A logo settles
   * exactly one thing — the mark in the navbar — while a kit states the
   * colours, the typefaces, the voice the copy is written in and the way the
   * photographs are lit, all of which are otherwise inferred from the sentence
   * above it. The server reads the set once and works out for itself which
   * image, if any, is the mark.
   */
  const [brandKit, setBrandKit] = useState<File[]>([]);
  const [brandKitPreviews, setBrandKitPreviews] = useState<string[]>([]);
  const [figmaUrl, setFigmaUrl] = useState<string | null>(null);
  // A stored handle means a build was already running when the page went
  // away; come back up straight into polling so the progress modal
  // reappears instead of the composer pretending nothing happened.
  const [phase, setPhase] = useState<Phase>(() =>
    readActiveRun() ? "polling" : "idle",
  );
  const [entries, setEntries] = useState<ProgressEntry[]>([]);
  const [steps, setSteps] = useState<PlannedStep[]>([]);
  /** The server's estimate for this run, in seconds; null until it says. */
  const [estimate, setEstimate] = useState<number | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [storeName, setStoreName] = useState<string | undefined>(
    () => readActiveRun()?.storeName,
  );
  /**
   * Set at mount when this page came up onto a run that was already going.
   *
   * `elapsed` is the age of the stored handle — real time the merchant has
   * been waiting, which the progress clock starts from instead of zero. The
   * remaining estimate is a different matter: polling reports only that the
   * run is alive, never which phase it reached, so the modal is told to say
   * so rather than quote a number derived from a phase we are guessing at.
   */
  const [resumed, setResumed] = useState<{
    elapsed: number;
    /** Flips once the poll brings back a real step, which the estimate needs. */
    etaKnown: boolean;
  } | null>(() => {
    const run = readActiveRun();
    if (!run) return null;
    return {
      elapsed: Math.max(0, Math.round((Date.now() - run.startedAt) / 1000)),
      etaKnown: false,
    };
  });
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<FailureCode | null>(null);
  const [refunded, setRefunded] = useState(false);
  const [success, setSuccess] = useState<{
    editorUrl: string;
    storeUrl?: string;
    storeName: string;
    subdomain?: string;
    /** True when the run deployed the storefront itself. */
    published?: boolean;
  } | null>(null);
  const [generationId, setGenerationId] = useState<string | null>(
    () => readActiveRun()?.id ?? null,
  );
  /** Uploaded reference urls, carried from the design phase into the build. */
  const [pendingRefs, setPendingRefs] = useState<string[] | undefined>();
  const [pendingKit, setPendingKit] = useState<string[] | undefined>();
  const [questions, setQuestions] = useState<DesignQuestion[]>([]);
  const [questionsReady, setQuestionsReady] = useState(false);
  /**
   * Pre-filled with every recommendation the moment the questions arrive.
   *
   * That is what makes the step skippable without losing anything: a merchant
   * who never touches it still builds on the model's own best answers, which
   * is exactly what they would have got before the questions existed.
   */
  const [answers, setAnswers] = useState<DesignAnswers>({});
  /**
   * The same answers, readable synchronously.
   *
   * When the design phase returns no design to review, `run` calls `runBuild`
   * in the same turn that just seeded the answers — and the `answers` binding
   * that closure captured is still the empty object from the previous render.
   * The merchant's recommendations were silently dropped on exactly the path
   * where they are the only answers there will ever be.
   */
  const answersRef = useRef<DesignAnswers>({});
  /**
   * Which question is on screen. `questions.length` means "all answered".
   *
   * Starts past the end so nothing shows until questions actually arrive.
   */
  const [questionIndex, setQuestionIndex] = useState(0);
  /**
   * The build, waiting for the merchant to finish answering.
   *
   * The design and the questions finish in whichever order they finish — the
   * questions are emitted the moment they exist, and the director usually
   * takes longer. Parking the build here lets either one arrive first.
   */
  const [pendingBuild, setPendingBuild] = useState<{
    id: string;
    referenceImages?: string[];
    brandKitImages?: string[];
  } | null>(null);
  const [buildConfirmed, setBuildConfirmed] = useState(false);
  /**
   * The resumed run had died: `RUNNING`, but abandoned long enough that the
   * server counts it as takeable.
   *
   * Continuing it costs nothing. The credit was charged against this
   * generation's id, and the server now records that debit durably and keyed
   * on it, so the takeover finds the existing receipt and takes no second
   * credit. This used to be a real second charge — unrefunded, because a
   * process that simply disappears never reaches the refund path — and the
   * panel disclosed it; the disclosure came out with the defect.
   */
  const [stalled, setStalled] = useState(false);
  /**
   * Polling a run whose design is still being decided on the server.
   *
   * The design stream drops whenever a phone puts the browser in the
   * background. The design carries on without it, so the modal keeps
   * following it by polling — and keeps showing the design half, questions
   * and all, rather than the build.
   */
  const [designResuming, setDesignResuming] = useState(false);
  /** The questions on screen, readable from the polling effect. */
  const questionsRef = useRef<DesignQuestion[]>([]);
  questionsRef.current = questions;
  const designResumingRef = useRef(false);
  /** The design being decided, so the look answer can reach it while it waits. */
  const designJobRef = useRef<string | null>(null);
  designResumingRef.current = designResuming;
  const [visitedQuestions, setVisitedQuestions] = useState<Set<string>>(
    () => new Set(),
  );
  const answerAdvanceRef = useRef<string | null>(null);
  const buildStartedRef = useRef(false);
  const [buyOpen, setBuyOpen] = useState(false);

  // `?credits=1` opens the top-up modal on arrival.
  //
  // The editor is a separate app with no billing UI of its own, so when the
  // AI assistant there reports "لا يوجد رصيد كافٍ" the only thing it can offer
  // is a link here. Without this the link dropped the merchant on the landing
  // page with no indication of what to do next.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("credits") !== "1") return;

    setBuyOpen(true);

    params.delete("credits");
    const clean =
      params.toString().length > 0
        ? `?${params.toString()}`
        : window.location.pathname;
    window.history.replaceState({}, "", clean);
  }, []);


  /**
   * The attach menu, open.
   *
   * Two icons side by side asked the merchant to know that a sparkle means
   * "logo" before they had clicked either. One paperclip that opens two
   * labelled rows asks them to know nothing.
   */
  const [attachOpen, setAttachOpen] = useState(false);
  const attachRef = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const brandKitInput = useRef<HTMLInputElement>(null);
  /** Focused after a starter chip fills the box, so the caret is already
   *  where the merchant will start editing. */
  const promptInput = useRef<HTMLTextAreaElement>(null);
  const pickStarter = (starter: string) => {
    setPrompt(starter);
    promptInput.current?.focus();
  };
  const recorderRef = useRef<MediaRecorder | null>(null);
  const microphoneStreamRef = useRef<MediaStream | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [voicePhase, setVoicePhase] = useState<
    "idle" | "recording" | "transcribing"
  >("idle");
  // The SSE callback closes over state from when the run started, so the step
  // plan is read through a ref rather than the stale `steps` value.
  const stepsRef = useRef<PlannedStep[]>([]);
  // Set to true when the stream emits its terminal event (proposal/done/error).
  const designTerminalRef = useRef(false);
  const buildTerminalRef = useRef(false);
  /**
   * The stream the modal is watching, so dismissing it can stop reading.
   *
   * Without this, closing the panel only hides it: the SSE reader keeps
   * delivering events into a composer that has gone back to idle, and the
   * design half ends by parking a build that the effect below then starts —
   * charging a credit for a store the merchant just walked away from.
   */
  const runAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    sessionStorage.setItem(DRAFT_KEY, prompt);
  }, [prompt]);

  /**
   * Arriving from signup (or the nav's «أنشئ متجرك») lands on the prompt
   * itself, not the top of a long page: it is scrolled into view and focused,
   * with the caret after any draft signup seeded.
   */
  const location = useLocation();
  useEffect(() => {
    if (!wantsPromptFocus(location.state)) return;
    const input = promptInput.current;
    if (!input) return;
    input.scrollIntoView({ behavior: "smooth", block: "center" });
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
  }, [location.key, location.state]);

  // Microphone capture belongs only to this composer. Tear down its tracks if
  // the page changes; an unmounted prompt must never leave the mic active.
  useEffect(
    () => () => {
      if (recordingTimerRef.current) clearTimeout(recordingTimerRef.current);
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.onstop = null;
        recorder.stop();
      }
      microphoneStreamRef.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  // Said once, on the resumed run only — a modal that reappears after a reload
  // with no explanation reads as a bug.
  useEffect(() => {
    if (!readActiveRun()) return;
    setEntries([
      { message: "جاري متابعة إنشاء متجرك من حيث توقفت…", done: false },
    ]);
  }, []);

  /**
   * Pick up a run the merchant chose from their history.
   *
   * The same landing spot as a reload — poll the status, show the progress
   * modal — but reached deliberately, and without the constraints a stored
   * handle carries: this works on a second device, after storage was cleared,
   * and past the window a local handle expires in, because the server has just
   * said the run is alive.
   */
  useEffect(
    () =>
      onResumeRequest((run: ActiveRun) => {
        writeActiveRun(run);
        setResumed({
          elapsed: Math.max(0, Math.round((Date.now() - run.startedAt) / 1000)),
          etaKnown: false,
        });
        setGenerationId(run.id);
        setStoreName(run.storeName);
        // Needed if this turns out to be a design awaiting approval: the build
        // request carries the prompt even when everything else comes off the row.
        if (run.prompt) setPrompt(run.prompt);
        setError(null);
        setErrorCode(null);
        setSuccess(null);
        setSteps([]);
        setEstimate(null);
        setActiveStep(0);
        setEntries([
          { message: "جاري متابعة إنشاء متجرك من حيث توقفت…", done: false },
        ]);
        setPhase("polling");
      }),
    [],
  );

  // If the SSE connection drops before the server finishes, fall back to
  // polling the generation status so the modal stays open until the run is
  // actually complete. This is also how a reloaded page re-attaches.
  useEffect(() => {
    if (phase !== "polling" || !generationId) return;

    let cancelled = false;
    const tick = async () => {
      try {
        const data = await aiStoreGeneratorAPI.getGeneration(generationId);
        if (cancelled) return;

        // A run in flight now reports where it is. The SSE stream is gone —
        // it died with the tab — so this poll is the only thing feeding the
        // modal, and without it the bars sit still for the whole build.
        const live = data.progress as
          | {
            plan?: PlannedStep[];
            index?: number | null;
            message?: string;
          }
          | null
          | undefined;
        if (live) {
          if (Array.isArray(live.plan) && live.plan.length) {
            setSteps(live.plan);
            stepsRef.current = live.plan;
          }
          if (typeof live.index === "number") setActiveStep(live.index);
          if (live.message) {
            setEntries([{ message: live.message, done: false }]);
          }
          // Real steps mean the countdown has something to work from again.
          setResumed((current) =>
            !current || current.etaKnown ? current : { ...current, etaKnown: true },
          );
        }

        if (data.designing) {
          // Still deciding the design. It may be waiting on the look, which
          // is on the row for exactly this: put it up if nothing is yet.
          designJobRef.current = generationId;
          const asked = answerable(data.questions);
          if (!questionsRef.current.length && asked.length) {
            setQuestions(asked);
            setQuestionIndex(firstUnanswered(asked, answersRef.current));
            setQuestionsReady(true);
          }
          setDesignResuming(true);
          return;
        }

        if (data.stalled) {
          // `RUNNING` with nothing behind it: the request that was driving the
          // build is gone and the row will never move on its own. Polling it
          // is the forever-spinner this whole feature exists to avoid, so the
          // modal stops and offers the one thing that can actually finish it.
          setStalled(true);
          if (data.prompt) setPrompt(data.prompt);
          if (data.storeName) setStoreName(data.storeName);
          setEntries([
            { message: "توقف بناء متجرك قبل أن يكتمل.", done: true },
          ]);
          setPhase("awaiting");
          return;
        }

        if (data.status === "SUCCEEDED") {
          const { redirectUrl } = await aiStoreGeneratorAPI.openGeneration(
            generationId,
          );
          if (cancelled) return;
          const url = new URL(redirectUrl);
          const subdomain = url.searchParams.get("store") ?? undefined;
          setSuccess({
            editorUrl: redirectUrl,
            storeName: storeName ?? "",
            subdomain,
          });
          sessionStorage.removeItem(DRAFT_KEY);
          clearActiveRun();
          setPhase("done");
        } else if (data.status === "FAILED") {
          setError(data.error || "فشل إنشاء المتجر.");
          clearActiveRun();
          setPhase("idle");
        } else if (data.status === "PENDING" && designResumingRef.current) {
          // The design this modal was following has landed. Pick the run up
          // exactly where a stream that never dropped would have: the design
          // is parked for the build, the questions the merchant may already be
          // answering stay as they are, and the confirmation they may already
          // have given still counts.
          // Questions already up stay as they are, unless the design asked
          // more since (the colours, after the look it was waiting on).
          const asked = answerable(data.questions);
          if (!questionsRef.current.length || asksMore(questionsRef.current, asked)) {
            setQuestions(asked);
            setQuestionIndex(firstUnanswered(asked, answersRef.current));
          }
          setQuestionsReady(true);
          if (data.storeName) setStoreName(data.storeName);
          if (data.prompt) setPrompt(data.prompt);
          setDesignResuming(false);
          setPendingBuild({ id: generationId });
          setPhase("designing");
        } else if (data.status === "PENDING") {
          // Not work in progress. The server marks a finished proposal
          // `PENDING` and leaves it there until a build is approved, so there
          // is no process to wait on and the spinner would never end. What the
          // run needs is the merchant — first for the questions the design
          // asked, then for the approval — and both come back off the row.
          const asked = answerable(data.questions);
          setQuestions(asked);
          setQuestionIndex(0);
          setQuestionsReady(true);
          if (data.storeName) setStoreName(data.storeName);
          if (data.prompt) setPrompt(data.prompt);
          // Approval is asked for afresh. A confirmation left over from before
          // the page lost its stream disabled the button that gives it.
          setBuildConfirmed(false);
          setEntries([
            {
              message: asked.length
                ? "تصميم متجرك جاهز — بقيت بعض الخيارات."
                : "تصميم متجرك جاهز ولم يبدأ البناء بعد.",
              done: true,
            },
          ]);
          setPhase("awaiting");
        }
      } catch (e) {
        // Network blips are transient and the next tick retries, but a 404
        // means this generation is gone — keep polling and the modal spins
        // forever with no way out.
        const status = (e as { response?: { status?: number } })?.response?.status;
        if (status === 401 || status === 403 || status === 404) {
          if (cancelled) return;
          clearActiveRun();
          setError(
            "تعذّر متابعة هذه العملية. تحقق من تسجيل دخولك أو أنشئ متجرك مرة أخرى.",
          );
          setPhase("idle");
        }
      }
    };

    void tick();
    const interval = setInterval(() => void tick(), 5000);
    // Coming back to the tab is when the merchant looks; answer then rather
    // than up to five seconds later. Background tabs throttle the interval.
    const onVisible = () => {
      if (document.visibilityState === "visible") void tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [phase, generationId, storeName]);

  // The attach menu closes the way every other menu does: click away, or Esc.
  useEffect(() => {
    if (!attachOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!attachRef.current?.contains(event.target as Node)) setAttachOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAttachOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [attachOpen]);

  // Lift a pasted Figma link out of the text into its own chip.
  useEffect(() => {
    const match = prompt.match(FIGMA_URL);
    setFigmaUrl(match ? match[1] : null);
  }, [prompt]);

  const addStatus = (message: string) =>
    setEntries((prev) => [
      ...prev.map((e) => ({ ...e, done: true })),
      { message, done: false },
    ]);

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const room = MAX_IMAGES - images.length;
    if (room <= 0) {
      toast.error(`يمكنك إرفاق ${MAX_IMAGES} صور كحد أقصى`);
      return;
    }
    const accepted = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, room);
    const processed = await Promise.all(accepted.map(downscale));
    setImages((prev) => [
      ...prev,
      ...processed.map((file) => ({ file, url: URL.createObjectURL(file) })),
    ]);
  };

  /** Drops one reference and the object url it was drawn from. */
  const removeImage = (index: number) =>
    setImages((prev) => {
      const dropped = prev[index];
      if (dropped) URL.revokeObjectURL(dropped.url);
      return prev.filter((_, i) => i !== index);
    });

  const clearImages = () =>
    setImages((prev) => {
      prev.forEach((image) => URL.revokeObjectURL(image.url));
      return [];
    });

  const handleBrandKit = async (files: FileList | null) => {
    const picked = Array.from(files ?? []);
    if (!picked.length) return;
    if (picked.some((file) => !file.type.startsWith("image/"))) {
      toast.error("ملف الهوية يجب أن يكون صوراً");
      return;
    }

    // Capped at what the upload endpoint takes and what one vision call can
    // carry. Silently truncating would let a merchant think a page they can
    // see attached had been read.
    const room = MAX_BRAND_KIT - brandKit.length;
    if (room <= 0) {
      toast.error(`حتى ${MAX_BRAND_KIT} صور من ملف الهوية`);
      return;
    }
    if (picked.length > room) {
      toast.error(`أضفنا ${room} فقط — الحد ${MAX_BRAND_KIT} صور`);
    }

    // Downscaled like every other upload: a 4000px page costs the merchant
    // upload time for pixels nothing renders at that size.
    const processed = await Promise.all(picked.slice(0, room).map(downscale));
    setBrandKit((previous) => [...previous, ...processed]);
    setBrandKitPreviews((previous) => [
      ...previous,
      ...processed.map((file) => URL.createObjectURL(file)),
    ]);
  };

  const removeBrandKitImage = (index: number) => {
    setBrandKit((previous) => previous.filter((_, i) => i !== index));
    setBrandKitPreviews((previous) => {
      const url = previous[index];
      if (url) URL.revokeObjectURL(url);
      return previous.filter((_, i) => i !== index);
    });
  };

  const clearBrandKit = () => {
    setBrandKit([]);
    setBrandKitPreviews((previous) => {
      previous.forEach((url) => URL.revokeObjectURL(url));
      return [];
    });
  };

  const hasStoreCredits = () =>
    Boolean(
      credits?.unlimited ||
      (credits &&
        ((credits.generations?.remaining ?? 0) +
          (credits.generations?.purchased ?? 0) +
          (credits.generations?.trial?.remaining ?? 0)) > 0),
    );

  /**
   * Basic (and an account with no store yet) does not include AI builds, but
   * gets one free try, once. Shown while that try is the only thing left.
   */
  const growPlanName = useGrowPlanName();
  const onTrialOnly = Boolean(
    user &&
      credits &&
      !credits.unlimited &&
      (credits.generations?.remaining ?? 0) +
        (credits.generations?.purchased ?? 0) ===
        0 &&
      (credits.generations?.trial?.remaining ?? 0) > 0,
  );

  const stopRecording = () => {
    if (recordingTimerRef.current) {
      clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    const recorder = recorderRef.current;
    if (recorder?.state === "recording") recorder.stop();
  };

  const toggleVoiceInput = async () => {
    if (voicePhase === "recording") {
      stopRecording();
      return;
    }
    if (voicePhase === "transcribing") return;

    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      toast.error("التسجيل الصوتي غير مدعوم في هذا المتصفح");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      microphoneStreamRef.current = stream;

      const supportedType = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/webm",
        "audio/ogg;codecs=opus",
      ].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(
        stream,
        supportedType ? { mimeType: supportedType } : undefined,
      );
      recorderRef.current = recorder;
      recordingChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size) recordingChunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        recorder.onstop = null;
        stream.getTracks().forEach((track) => track.stop());
        recorderRef.current = null;
        microphoneStreamRef.current = null;
        setVoicePhase("idle");
        toast.error("تعذر تسجيل الصوت — حاول مرة أخرى");
      };
      recorder.onstop = async () => {
        if (recordingTimerRef.current) clearTimeout(recordingTimerRef.current);
        recordingTimerRef.current = null;
        stream.getTracks().forEach((track) => track.stop());
        microphoneStreamRef.current = null;
        recorderRef.current = null;

        const audio = new Blob(recordingChunksRef.current, {
          type: recorder.mimeType || supportedType || "audio/webm",
        });
        recordingChunksRef.current = [];
        if (!audio.size) {
          setVoicePhase("idle");
          toast.error("لم يتم تسجيل أي صوت — حاول مرة أخرى");
          return;
        }

        setVoicePhase("transcribing");
        try {
          const { text } = await aiStoreGeneratorAPI.transcribeVoice(audio);
          setPrompt((current) => {
            const base = current.trimEnd();
            return base ? `${base} ${text}` : text;
          });
        } catch (error) {
          const message =
            typeof error === "object" && error && "response" in error
              ? (error as { response?: { data?: { message?: string } } }).response
                ?.data?.message
              : undefined;
          toast.error(message || "تعذر تحويل التسجيل إلى نص — حاول مرة أخرى");
        } finally {
          setVoicePhase("idle");
        }
      };

      recorder.start();
      setVoicePhase("recording");
      recordingTimerRef.current = setTimeout(stopRecording, 30_000);
    } catch (error) {
      microphoneStreamRef.current?.getTracks().forEach((track) => track.stop());
      microphoneStreamRef.current = null;
      recorderRef.current = null;
      setVoicePhase("idle");
      const name = error instanceof DOMException ? error.name : "";
      toast.error(
        name === "NotAllowedError" || name === "SecurityError"
          ? "اسمح للموقع باستخدام الميكروفون ثم حاول مرة أخرى"
          : name === "NotFoundError"
            ? "لم يتم العثور على ميكروفون في جهازك"
            : name === "NotReadableError"
              ? "الميكروفون مستخدم من تطبيق آخر"
              : "تعذر تشغيل الميكروفون — حاول مرة أخرى",
      );
    }
  };

  const run = async () => {
    setError(null);
    setErrorCode(null);
    setRefunded(false);
    setEntries([]);
    setSteps([]);
    setEstimate(null);
    stepsRef.current = [];
    setActiveStep(0);
    setStoreName(undefined);
    setGenerationId(null);
    setPendingRefs(undefined);
    setPendingKit(undefined);
    setPendingBuild(null);
    setBuildConfirmed(false);
    setVisitedQuestions(new Set());
    setQuestionIndex(0);
    setQuestions([]);
    setQuestionsReady(false);
    setAnswers({});
    answersRef.current = {};
    answerAdvanceRef.current = null;
    buildStartedRef.current = false;
    designTerminalRef.current = false;
    buildTerminalRef.current = false;

    if (user && credits && !hasStoreCredits()) {
      setBuyOpen(true);
      setError("لا يوجد رصيد كافٍ. اشحن رصيدك أولاً.");
      return;
    }

    const controller = new AbortController();
    runAbort.current = controller;

    try {
      let referenceImages: string[] = [];
      let brandKitImages: string[] | undefined;

      if (images.length || brandKit.length) {
        setPhase("uploading");
        addStatus(
          images.length ? "جاري رفع الصور المرجعية..." : "جاري رفع ملف الهوية...",
        );
        // Two calls rather than one batch: the endpoint accepts three files
        // per call, and three references plus a brand kit is more than that —
        // batching them would drop whichever went last.
        const [refs, kit] = await Promise.all([
          images.length
            ? aiStoreGeneratorAPI.uploadReferences(images.map((i) => i.file))
            : Promise.resolve({ urls: [] as string[] }),
          brandKit.length
            ? aiStoreGeneratorAPI.uploadReferences(brandKit)
            : Promise.resolve({ urls: [] as string[] }),
        ]);
        if (controller.signal.aborted) return;
        referenceImages = refs.urls;
        brandKitImages = kit.urls.length ? kit.urls : undefined;
        setPendingRefs(refs.urls);
        setPendingKit(brandKitImages);
      }

      // A second run must not show the previous run's design — or its
      // questions, which belong to a store that is no longer being built.
      setQuestions([]);
      setQuestionsReady(false);
      setAnswers({});
      answersRef.current = {};
      setQuestionIndex(0);
      setVisitedQuestions(new Set());
      setBuildConfirmed(false);
      setPendingBuild(null);
      answerAdvanceRef.current = null;
      buildStartedRef.current = false;
      designTerminalRef.current = false;
      buildTerminalRef.current = false;

      // Phase one: decide the design and show it. No store is created and no
      // credit is charged until the merchant accepts it.
      setPhase("designing");
      addStatus("جاري تصميم المتجر...");

      // A holder rather than a bare `let`: TypeScript cannot see the
      // assignment inside the stream callback and narrows the variable to
      // `never` after the null check.
      const proposal: {
        value: {
          generationId: string;
          design: PageDesign | null;
          storeName: string;
        } | null;
      } = { value: null };
      /** The row this design lives on, known as soon as the server makes it. */
      let jobId: string | null = null;

      /**
       * The stream dropped but the design carries on without it — most often
       * because the phone put the browser in the background. Follow the row
       * instead of reporting a failure for work that is still going.
       */
      const followDesign = () => {
        if (!jobId) return false;
        setGenerationId(jobId);
        setDesignResuming(true);
        addStatus("انقطع الاتصال بالخادم. جاري متابعة تصميم متجرك…");
        setPhase("polling");
        return true;
      };

      try {
        await aiStoreGeneratorAPI.proposeDesign(
          {
            prompt: prompt.trim(),
            referenceImages,
            figmaUrl: figmaUrl ?? undefined,
            figmaToken: localStorage.getItem("figma_token") ?? undefined,
            lookFirst: true,
          },
          (event: GenerationEvent) => {
            switch (event.type) {
              case "plan":
                stepsRef.current = event.steps;
                setSteps(event.steps);
                break;
              case "estimate":
                setEstimate(event.seconds);
                break;
              case "status":
                addStatus(event.message);
                if (typeof event.index === "number") setActiveStep(event.index);
                break;
              case "activity":
                addStatus(event.message);
                break;
              case "template":
                if (event.reason) addStatus(event.reason);
                break;
              case "brand":
                setStoreName(event.storeName);
                break;
              case "questions": {
                // Asked in two goes on the template route: the look alone
                // first, then the look again with the colours once a template
                // in that look is picked. The second keeps what was answered
                // and opens on the first question still open.
                const asked = answerable(event.questions);
                const resumeAt = firstUnanswered(asked, answersRef.current);
                setQuestions(asked);
                setQuestionsReady(true);
                addStatus("جهزنا أسئلة قصيرة لتخصيص تصميم متجرك");
                // Deliberately unanswered. Pre-seeding the recommendations put a
                // filled radio next to choices the merchant had never made, and
                // shipped them to the server as `answers` — which the designer
                // reads as "قرارات التاجر", outranking the description and the
                // reference. Leaving this empty keeps the step optional without
                // claiming an answer: the server falls back to `defaultAnswers`
                // and weighs it as a recommendation instead of a decision.
                setQuestionIndex(resumeAt);
                break;
              }
              case "job":
                // Recorded now so a dropped stream, a reload or a closed tab
                // can find this design again while it is still being decided.
                jobId = event.id;
                designJobRef.current = event.id;
                writeActiveRun({
                  id: event.id,
                  startedAt: Date.now(),
                  prompt: prompt.trim(),
                });
                break;
              case "proposal":
                proposal.value = event;
                designTerminalRef.current = true;
                break;
              case "error":
                setError(event.message);
                setErrorCode(event.code ?? null);
                designTerminalRef.current = true;
                // A design that failed is not something to come back to.
                if (jobId) clearActiveRun();
                break;
            }
          },
          controller.signal,
        );
      } catch (e) {
        // A read that fails mid-stream ("network error") is a lost
        // connection, not a failed design.
        if (!controller.signal.aborted && !designTerminalRef.current && followDesign()) {
          return;
        }
        throw e;
      }

      if (controller.signal.aborted) return;

      const decided = proposal.value;
      if (!decided) {
        if (!designTerminalRef.current && followDesign()) return;
        // If the stream ended without a proposal or an error, the connection
        // was dropped before the design phase finished. Surface that rather
        // than silently returning to the composer.
        if (!designTerminalRef.current) {
          setError(
            "انقطع الاتصال قبل اكتمال تصميم المتجر. تحقق من الشبكة وحاول مرة أخرى.",
          );
        }
        setPhase("idle");
        return;
      }

      setGenerationId(decided.generationId);
      setStoreName(decided.storeName);
      // From here the run lives on the server. Record the handle so a reload
      // or a closed tab can re-attach instead of orphaning the build.
      writeActiveRun({
        id: decided.generationId,
        storeName: decided.storeName,
        startedAt: Date.now(),
        prompt: prompt.trim(),
      });
      setQuestionsReady(true);
      setPendingRefs(referenceImages);

      // The design itself stays server-side — it is persisted on the
      // generation row and the build reads it from there. Nothing on the
      // client needs a copy, and holding one only invites showing it.
      preloadMascot("code");

      // Parked rather than started: the merchant may still be answering. The
      // effect below builds as soon as both halves are ready, in whichever
      // order they land.
      setPendingBuild({
        id: decided.generationId,
        referenceImages,
        brandKitImages,
      });
    } catch (e) {
      if (controller.signal.aborted) return;
      const upgrade = parsePlanUpgradeRequired(e);
      setError(
        upgrade?.message ||
          (e instanceof Error ? e.message : "تعذر إنشاء المتجر. حاول مرة أخرى."),
      );
      setPhase("idle");
    }
  };

  /**
   * Phase two: build the store from the approved design.
   *
   * The credit is charged here, so revising a design costs nothing.
   */
  const runBuild = async (
    id: string,
    referenceImages?: string[],
    uploadedKit?: string[],
  ) => {
    if (user && credits && !hasStoreCredits()) {
      setBuyOpen(true);
      setError("لا يوجد رصيد كافٍ. اشحن رصيدك أولاً.");
      return;
    }

    const controller = new AbortController();
    runAbort.current = controller;

    setPhase("generating");
    setEntries([]);
    // The design phase's plan does not describe the build, and the progress
    // bars read the running step's key out of it. Cleared so the build's own
    // plan is what they follow.
    setSteps([]);
    setEstimate(null);
    stepsRef.current = [];
    setActiveStep(0);
    addStatus("جاري بناء المتجر...");
    /** Whether the server answered at all, so a lost stream is a lost stream. */
    let buildOpened = false;

    try {
      let result: {
        editorUrl: string;
        storeUrl?: string;
        storeName: string;
        subdomain: string;
        published?: boolean;
      } | null = null;

      await aiStoreGeneratorAPI.generate(
        {
          prompt: prompt.trim(),
          referenceImages: referenceImages ?? pendingRefs,
          brandKitImages: uploadedKit ?? pendingKit,
          answers: Object.keys(answersRef.current).length
            ? answersRef.current
            : undefined,
          figmaUrl: figmaUrl ?? undefined,
          figmaToken: localStorage.getItem("figma_token") ?? undefined,
          // Continues the approved design instead of deciding it again.
          generationId: id,
        },
        (event: GenerationEvent) => {
          buildOpened = true;
          switch (event.type) {
            case "job":
              setGenerationId(event.id);
              break;
            case "design":
              // The design is not shown, so there is nothing to hold. The
              // event still carries how much of it landed, which the status
              // line below already reports.
              break;
            case "warning":
              addStatus(event.message);
              break;
            case "plan":
              stepsRef.current = event.steps;
              setSteps(event.steps);
              break;
            case "estimate":
              setEstimate(event.seconds);
              break;
            case "status":
              addStatus(event.message);
              // The server names the running step, so the tracker follows the
              // real pipeline rather than guessing from message text.
              if (typeof event.index === "number") setActiveStep(event.index);
              break;
            case "activity":
              addStatus(event.message);
              break;
            case "template":
              if (event.reason) addStatus(event.reason);
              break;
            case "brand":
              setStoreName(event.storeName);
              break;
            case "done":
              setEntries((prev) => prev.map((e) => ({ ...e, done: true })));
              setActiveStep(stepsRef.current.length);
              setStoreName(event.storeName);
              result = {
                editorUrl: event.redirectUrl,
                storeUrl: event.storeUrl,
                storeName: event.storeName,
                subdomain: event.subdomain,
                published: event.published,
              };
              buildTerminalRef.current = true;
              break;
            case "error":
              setError(event.message);
              setErrorCode(event.code ?? null);
              setRefunded(Boolean(event.refunded));
              // The run is over and its credit has been returned, so the
              // handle is no longer something to resume: the server treats a
              // refunded generation as terminal and refuses a replay under the
              // same id. Leaving it behind would offer the merchant a resume
              // that can only end in that refusal.
              clearActiveRun();
              buildTerminalRef.current = true;
              break;
          }
        },
        controller.signal,
      );

      // Dismissed mid-build. The run keeps going on the server and its handle
      // is still in storage, so there is nothing to finish here — picking the
      // result up would drop a success modal onto a page the merchant has
      // moved on from.
      if (controller.signal.aborted) return;

      if (result) {
        setPhase("done");
        sessionStorage.removeItem(DRAFT_KEY);
        clearActiveRun();
        setSuccess(result);
        return;
      }

      // If the stream ended without a terminal event, the connection was
      // likely dropped by a proxy/timeout before the server finished. Keep
      // the modal open and poll the job status instead of closing silently.
      if (!buildTerminalRef.current) {
        addStatus("انقطع الاتصال بالخادم. جاري التحقق من حالة الإنشاء…");
        setGenerationId(id);
        setPhase("polling");
        return;
      }

      setPhase("idle");
    } catch (e) {
      if (controller.signal.aborted) return;
      // The build carries on without the stream, so a connection lost once
      // it started — a phone backgrounding the browser, usually — is picked
      // up by polling, not reported as a failure.
      if (buildOpened && !buildTerminalRef.current) {
        addStatus("انقطع الاتصال بالخادم. جاري التحقق من حالة الإنشاء…");
        setGenerationId(id);
        setPhase("polling");
        return;
      }
      const upgrade = parsePlanUpgradeRequired(e);
      setError(
        upgrade?.message ||
          (e instanceof Error ? e.message : "تعذر إنشاء المتجر. حاول مرة أخرى."),
      );
      setPhase("idle");
    }
  };

  /**
   * Accepting the design builds the store from it.
   *
   * This is the point the credit is charged: everything before it — the
   * design and any number of revisions — is free.
   */
  /**
   * Records one answer and moves on.
   *
   * A single-answer question advances on tap — asking someone to choose and
   * then confirm is a step for nothing. A `multi` one stays put, because
   * "finished choosing" is not something a tap can tell us.
   */
  const answerQuestion = (question: DesignQuestion, value: string) => {
    const autoAdvance =
      question.kind !== "multi" && !visitedQuestions.has(question.id);
    if (autoAdvance && answerAdvanceRef.current === question.id) return;
    if (autoAdvance) answerAdvanceRef.current = question.id;

    const current = answersRef.current[question.id] ?? [];
    const next =
      question.kind === "multi"
        ? current.includes(value)
          ? current.filter((v) => v !== value)
          : [...current, value]
        : [value];

    const merged = { ...answersRef.current, [question.id]: next };
    answersRef.current = merged;
    setAnswers(merged);

    // The design may be waiting on this one to pick a template; tell it now
    // rather than with the build. A failed call only loses the narrowing: the
    // answer still goes with the build, which re-picks in that look.
    if (question.id === LOOK_QUESTION_ID && designJobRef.current && next[0]) {
      void aiStoreGeneratorAPI.chooseLook(designJobRef.current, next[0]).catch(() => undefined);
    }

    if (autoAdvance) {
      setVisitedQuestions((previous) => new Set(previous).add(question.id));
      setQuestionIndex((i) => Math.min(i + 1, questions.length));
    }
  };

  const nextQuestion = () => {
    const current = questions[questionIndex];
    if (current) {
      setVisitedQuestions((previous) => new Set(previous).add(current.id));
    }
    setQuestionIndex((i) => Math.min(i + 1, questions.length));
  };

  const previousQuestion = () => {
    setBuildConfirmed(false);
    setQuestionIndex((i) => Math.max(0, i - 1));
  };

  /**
   * A run that asked nothing needs no confirmation.
   *
   * The confirmation step exists to let the merchant review the answers they
   * gave. With no questions there is nothing on it to review — it was a modal
   * asking permission to continue work the merchant had already asked for,
   * standing between them and the build for as long as they took to notice it.
   */
  useEffect(() => {
    // A design resumed for approval is the exception: nothing has been
    // charged yet, and confirming it for the merchant left the one button
    // that starts the build disabled under "تم التأكيد".
    if (phase === "awaiting") return;
    if (!questionsReady || buildConfirmed || questions.length) return;
    setBuildConfirmed(true);
  }, [questionsReady, questions.length, buildConfirmed, phase]);

  /**
   * Starts the build once the design and the answers are both in.
   *
   * They finish in whichever order they finish: the questions are emitted as
   * soon as they exist, and the director usually runs longer — but a merchant
   * who reads slowly can easily still be answering when the design lands.
   * Whichever is last triggers this.
   */
  useEffect(() => {
    if (!pendingBuild || buildStartedRef.current || !buildConfirmed) return;
    if (questionIndex < questions.length) return;

    buildStartedRef.current = true;
    setPendingBuild(null);
    void runBuild(
      pendingBuild.id,
      pendingBuild.referenceImages,
      pendingBuild.brandKitImages,
    );
    // `runBuild` is redefined every render and is not a dependency worth
    // chasing; the ref above is what guarantees one call.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingBuild, buildConfirmed, questionIndex, questions.length]);

  const handleGenerate = () => {
    if (phase !== "idle" || (user && creditsLoading)) return;
    if (voicePhase !== "idle") {
      if (voicePhase === "recording") stopRecording();
      toast.info("انتظر لحظة حتى نضيف كلامك إلى الوصف");
      return;
    }
    if (prompt.trim().length < PROMPT_MIN_LENGTH) {
      toast.error("يرجى كتابة وصف أوضح لمتجرك");
      return;
    }
    if (prompt.length > PROMPT_MAX_LENGTH) {
      toast.error(`الوصف طويل جداً — الحد الأقصى ${PROMPT_MAX_LENGTH} حرف`);
      return;
    }
    if (!user) {
      // Signed out: keep the draft and send them through the normal
      // create-account page (account → OTP → plan), not a partial overlay.
      // After checkout finishes, they return here and the effect starts the run.
      try {
        sessionStorage.setItem(DRAFT_KEY, prompt);
      } catch {
        /* storage blocked — draft may be lost across navigation */
      }
      markPromptPending();
      navigate("/checkout");
      return;
    }
    run();
  };

  /**
   * The run asked for before signing up, started once /checkout brings them
   * back signed in. Goes through `handleGenerate` as this render sees it so
   * the credit balance is loaded — calling `run` from a stale signed-out
   * closure skipped that check.
   */
  useEffect(() => {
    if (!user || creditsLoading || phase !== "idle") return;
    if (!consumePromptPending()) return;
    handleGenerate();
    // handleGenerate is rebuilt every render; these are what gate it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, creditsLoading, phase]);

  const busy =
    phase === "uploading" ||
    phase === "designing" ||
    phase === "generating" ||
    phase === "polling";

  /**
   * Puts the composer back the way it was before a run.
   *
   * Every way out of the progress panel — retry, close, dismiss, finishing a
   * store — lands here, because leaving any one of these fields behind shows
   * it to the next run: a stale `stalled` reads as "توقف" over a build that
   * has only just started, and a stale question index skips the first question
   * of the next design.
   */
  const resetRun = () => {
    setError(null);
    setErrorCode(null);
    setRefunded(false);
    setStalled(false);
    setDesignResuming(false);
    setResumed(null);
    setPhase("idle");
    setEntries([]);
    setSteps([]);
    setEstimate(null);
    stepsRef.current = [];
    setActiveStep(0);
    setStoreName(undefined);
    setQuestions([]);
    setQuestionsReady(false);
    setAnswers({});
    answersRef.current = {};
    setQuestionIndex(0);
    setVisitedQuestions(new Set());
    setBuildConfirmed(false);
    setPendingBuild(null);
    setPendingRefs(undefined);
    setPendingKit(undefined);
    setGenerationId(null);
    answerAdvanceRef.current = null;
    buildStartedRef.current = false;
    designTerminalRef.current = false;
    buildTerminalRef.current = false;
  };

  /**
   * Closes the progress panel, whatever the run is doing.
   *
   * Only the client stops. Nothing on the server notices a watcher leaving, so
   * a build in flight runs to completion either way — and the stored handle is
   * deliberately left alone, so the run is still there to pick up from the
   * history list or from a reload. Dropping the handle is what would actually
   * lose the merchant their credit.
   */
  const dismissRun = () => {
    runAbort.current?.abort();
    runAbort.current = null;
    resetRun();
  };

  useEffect(() => {
    if (!busy) return;
    const protectActiveRun = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", protectActiveRun);
    return () => window.removeEventListener("beforeunload", protectActiveRun);
  }, [busy]);

  // Designing and reviewing are the design half; everything after the merchant
  // approves is the build.
  const mascotPhase: GenerationPhase =
    (phase === "generating" || phase === "polling" || phase === "done") &&
    !designResuming
      ? "code"
      : "design";

  if (busy || phase === "awaiting" || phase === "done" || error) {
    return (
      <div className="w-full">
        <GenerationProgress
          open={!success}
          entries={entries}
          steps={steps}
          activeStep={activeStep}
          initialElapsedSeconds={resumed?.elapsed ?? 0}
          etaKnown={!resumed || resumed.etaKnown}
          estimateSeconds={estimate ?? undefined}
          storeName={storeName}
          phase={mascotPhase}
          error={error}
          errorCode={errorCode}
          refunded={refunded}
          questions={questions}
          questionsReady={questionsReady}
          answers={answers}
          questionIndex={questionIndex}
          revisitedQuestion={Boolean(
            questions[questionIndex] &&
            visitedQuestions.has(questions[questionIndex].id),
          )}
          buildConfirmed={buildConfirmed}
          onAnswer={answerQuestion}
          onNextQuestion={nextQuestion}
          onPreviousQuestion={previousQuestion}
          onSkipQuestions={() => {
            // "Use the recommendations" fills in what is still unanswered; it
            // does not revisit a decision the merchant has already made. It
            // used to overwrite every answer wholesale, so anyone who picked
            // an option and then skipped the rest had their own choice quietly
            // replaced by the default they had just declined.
            const merged = {
              ...recommendedAnswers(questions),
              ...answersRef.current,
            };
            answersRef.current = merged;
            setAnswers(merged);
            setQuestionIndex(questions.length);
          }}
          awaitingApproval={phase === "awaiting"}
          stalled={stalled}
          onConfirmBuild={() => {
            if (phase !== "awaiting") {
              setBuildConfirmed(true);
              return;
            }
            // Resuming an unapproved design: there is no pending build to
            // release, so this starts one against the existing row. The
            // server reloads the references and the Figma link from it; the
            // prompt is the one thing it still validates, so a handle too old
            // to carry one says so instead of failing at the request.
            if (!generationId) return;
            if (prompt.trim().length < 10) {
              setError(
                "تعذّر متابعة هذا التصميم لأن وصف المتجر لم يعد محفوظاً. ابدأ إنشاء متجر جديد.",
              );
              setPhase("idle");
              return;
            }
            buildStartedRef.current = true;
            void runBuild(generationId);
            setQuestions([]);
            setStalled(false);
          }}
          designReady={Boolean(pendingBuild) || phase === "awaiting"}
          onRetry={error ? resetRun : undefined}
          onClose={dismissRun}
        />
        <SuccessModal
          open={Boolean(success)}
          storeName={success?.storeName}
          subdomain={success?.subdomain}
          editorUrl={success?.editorUrl}
          storeUrl={success?.storeUrl}
          published={success?.published}
          onClose={() => {
            // Back to a fresh composer; the store is safe in history.
            setSuccess(null);
            setPrompt("");
            clearImages();
            clearBrandKit();
            resetRun();
          }}
        />
        <BuyCreditsModal open={buyOpen} onClose={() => setBuyOpen(false)} />
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="composer-shell mx-auto w-full max-w-[791px] rounded-[32px] border border-hairline p-3 backdrop-blur-[50px] transition-colors focus-within:border-brand-primary/25">
        <div className="flex flex-col gap-3 rounded-3xl p-3 text-right">
          <textarea
            ref={promptInput}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            // Focus is the earliest reliable signal that a run is coming, and it
            // buys the seconds the mascot needs to decode. Fetched once — the
            // browser caches it, and a repeat call is a cache hit.
            onFocus={() => preloadMascot("design")}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleGenerate();
            }}
            rows={3}
            placeholder="اوصف متجرك… مثال: متجر لبيع الأجهزة الإلكترونية والهواتف الذكية في بغداد، بألوان زرقاء عصرية"
            className="composer-field min-h-[117px] w-full resize-none rounded-[18px] bg-glass p-[18px] text-frost placeholder:text-dim focus:outline-none"
          />

          {/* Only shown as the limit gets close — a counter on every short
            prompt is noise. */}
          {prompt.length > PROMPT_MAX_LENGTH * 0.75 && (
            <p
              className={`-mt-1 text-left text-xs ${prompt.length > PROMPT_MAX_LENGTH ? "text-red-400" : "text-frost/35"
                }`}
              dir="ltr"
            >
              {prompt.length.toLocaleString()} / {PROMPT_MAX_LENGTH.toLocaleString()}
            </p>
          )}

          {/* One strip for everything attached. A filename in a pill told the
            merchant nothing about which photo they had picked — the whole
            point of a reference is what it looks like. */}
          {(images.length > 0 || brandKitPreviews.length > 0 || figmaUrl) && (
            <div className="flex flex-wrap items-center gap-2">
              {brandKitPreviews.map((url, index) => (
                <Attachment
                  key={url}
                  url={url}
                  label={
                    brandKitPreviews.length > 1 ? `هوية ${index + 1}` : "الهوية"
                  }
                  accent
                  onRemove={() => removeBrandKitImage(index)}
                />
              ))}
              {images.map((image, index) => (
                <Attachment
                  key={image.url}
                  url={image.url}
                  label={`مرجع ${index + 1}`}
                  onRemove={() => removeImage(index)}
                />
              ))}
              {figmaUrl && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00c8ff]/30 bg-[#00c8ff]/10 px-3 py-1 text-xs text-[#00c8ff]">
                  Figma
                  <button
                    type="button"
                    aria-label="إزالة رابط Figma"
                    onClick={() => setPrompt((p) => p.replace(FIGMA_URL, "").trim())}
                    className="opacity-60 hover:opacity-100"
                  >
                    <X size={12} />
                  </button>
                </span>
              )}
            </div>
          )}

          {/* The tool row. In the RTL flow the first child sits on the right,
            which is where the design puts the icon buttons, and
            `justify-between` pushes the submit button to the left. */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1">

              <button
                type="button"
                onClick={toggleVoiceInput}
                disabled={voicePhase === "transcribing"}
                aria-label={
                  voicePhase === "recording"
                    ? "إيقاف التسجيل"
                    : voicePhase === "transcribing"
                      ? "جاري تحويل الصوت إلى نص"
                      : "اكتب صوتياً"
                }
                aria-pressed={voicePhase === "recording"}
                title={voicePhase === "recording" ? "إيقاف التسجيل" : "اكتب صوتياً"}
                className={`relative flex size-11 shrink-0 items-center justify-center rounded-xl transition-colors ${voicePhase === "recording"
                  ? "bg-red-500/15 text-red-400 hover:bg-red-500/25"
                  : "text-frost hover:bg-glass disabled:cursor-wait"
                  }`}
              >
                {voicePhase === "recording" ? (
                  <Square size={16} fill="currentColor" />
                ) : voicePhase === "transcribing" ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Mic size={18} />
                )}
                {voicePhase === "recording" && (
                  <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-red-400/20" />
                )}
              </button>
              <span className="sr-only" aria-live="polite">
                {voicePhase === "recording"
                  ? "جاري التسجيل"
                  : voicePhase === "transcribing"
                    ? "جاري تحويل الصوت إلى نص"
                    : ""}
              </span>
              <div className="relative" ref={attachRef}>
                <button
                  type="button"
                  onClick={() => setAttachOpen((open) => !open)}
                  aria-haspopup="menu"
                  aria-expanded={attachOpen}
                  aria-label="إرفاق"
                  title="إرفاق"
                  className={`flex size-11 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-glass ${attachOpen || images.length || brandKit.length
                    ? "text-brand-primary"
                    : "text-frost"
                    }`}
                >
                  <Paperclip size={18} />
                </button>

                {attachOpen && (
                  <div
                    role="menu"
                    aria-label="نوع المرفق"
                    className="off-brand absolute bottom-full start-0 z-20 mb-2 w-64 overflow-hidden rounded-2xl border border-hairline bg-ink-raised p-1 shadow-2xl dark:bg-[#241f56]"
                  >
                    <AttachOption
                      icon={<ImagePlus size={16} />}
                      title="صور مرجعية"
                      hint={
                        images.length
                          ? `${images.length} من ${MAX_IMAGES} — يحاكي المتجر تصميمها`
                          : `حتى ${MAX_IMAGES} صور يحاكي المتجر تصميمها`
                      }
                      disabled={images.length >= MAX_IMAGES}
                      onSelect={() => {
                        setAttachOpen(false);
                        fileInput.current?.click();
                      }}
                    />
                    <AttachOption
                      icon={<Sparkle size={16} />}
                      title="ملف الهوية"
                      hint={
                        brandKit.length
                          ? `${brandKit.length} من ${MAX_BRAND_KIT} — ألوانك وخطوطك وشعارك`
                          : "الشعار والألوان والخطوط — نبني المتجر عليها"
                      }
                      disabled={brandKit.length >= MAX_BRAND_KIT}
                      onSelect={() => {
                        setAttachOpen(false);
                        brandKitInput.current?.click();
                      }}
                    />
                  </div>
                )}
              </div>
              <input
                ref={fileInput}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => {
                  handleFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              <input
                ref={brandKitInput}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => {
                  handleBrandKit(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={
                phase !== "idle" ||
                voicePhase !== "idle" ||
                (Boolean(user) && creditsLoading) ||
                prompt.trim().length < PROMPT_MIN_LENGTH ||
                prompt.length > PROMPT_MAX_LENGTH
              }
              className="composer-submit inline-flex cursor-pointer py-2.5 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-l from-brand-violet to-brand-indigo ps-3 pe-4 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              <span className="flex size-7 items-center justify-center rounded-full bg-white/20">
                {busy ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <ChevronRight size={16} />
                )}
              </span>
              أنشئ متجري
            </button>
          </div>
        </div>
      </div>

      {credits?.unlimited && <UnlimitedCreditsBadge daily={credits.daily} />}
      {onTrialOnly && phase === "idle" && (
        <p className="mx-auto mt-4 max-w-xl text-center text-xs leading-6 text-[#a8aec8]">
          إنشاء المتاجر بالذكاء الاصطناعي غير مشمول في باقتك، رقِّ إلى باقة{" "}
          {growPlanName} لاستخدامه، لكن يمكنك تجربته مجاناً الآن مرة واحدة.
        </p>
      )}

      {/* Starter prompts. The design shows four chips under the composer; they
          fill the box rather than submit, because the merchant still wants to
          edit the description before spending a credit on it. */}
      {/* Phones: one row that scrolls on its own (twice over, so the -50%
          translate loops seamlessly; the copy is inert). Pauses on touch.
          Wider screens: the chips wrap in place. */}
      <div dir="ltr" className="marquee-mask marquee-host mt-6 -mx-3 overflow-hidden sm:hidden">
        <div className="marquee-track marquee-track-reverse items-center [animation-duration:28s]">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 items-center gap-2 pe-2" aria-hidden={copy === 1 || undefined}>
              {STARTER_PROMPTS.map((starter) => (
                <StarterChip
                  key={`${copy}-${starter}`}
                  starter={starter}
                  inert={copy === 1}
                  onPick={pickStarter}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-6 hidden flex-wrap items-center justify-center gap-2 sm:flex">
        {STARTER_PROMPTS.map((starter) => (
          <StarterChip key={starter} starter={starter} onPick={pickStarter} />
        ))}
      </div>

      {/* Also mounted here, not only in the post-generation branch above.
          `setBuyOpen(true)` is reachable from this branch — the `?credits=1`
          arrival from the editor lands on exactly this screen — and without the
          modal rendered here that call set state nothing was reading, so the
          merchant arrived at the landing page with no way to top up. */}
      <BuyCreditsModal open={buyOpen} onClose={() => setBuyOpen(false)} />
    </div>
  );
}

/**
 * One row of the attach menu.
 *
 * The hint line is what makes the menu worth opening: "صور مرجعية" alone does
 * not say that three is the limit, or that the store will be designed to look
 * like them.
 */
function AttachOption({
  icon,
  title,
  hint,
  disabled,
  onSelect,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onSelect}
      disabled={disabled}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start transition-colors hover:bg-glass disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#00c8ff]/12 text-[#00c8ff]">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-sm text-frost/90">{title}</span>
        <span className="block truncate text-[11px] text-frost/40">{hint}</span>
      </span>
    </button>
  );
}

/**
 * An attached image, as its own thumbnail.
 *
 * The remove button is always visible rather than revealed on hover: half the
 * merchants are on a phone, where there is no hover and an attachment you
 * cannot take back is a reason to reload the page.
 */
function Attachment({
  url,
  label,
  accent,
  onRemove,
}: {
  url: string;
  label: string;
  accent?: boolean;
  onRemove: () => void;
}) {
  return (
    <span
      className={`relative block h-14 w-14 shrink-0 overflow-hidden rounded-xl border ${accent ? "border-[#00c8ff]/50 bg-[#00c8ff]/8" : "border-hairline bg-glass"
        }`}
    >
      <img
        src={url}
        alt={label}
        // A logo is usually a mark on empty space — cropping it to fill the
        // square is how you lose half of it.
        className={`h-full w-full ${accent ? "object-contain p-1.5" : "object-cover"}`}
      />
      <span className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-center text-[9px] leading-tight text-white/85">
        {label}
      </span>
      <button
        type="button"
        aria-label={`إزالة ${label}`}
        onClick={onRemove}
        className="absolute end-0.5 top-0.5 rounded-full bg-black/70 p-0.5 text-white/80 transition-colors hover:bg-black hover:text-white"
      >
        <X size={11} />
      </button>
    </span>
  );
}
