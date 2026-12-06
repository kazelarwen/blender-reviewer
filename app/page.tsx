"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Award, Bookmark, BookOpen, Check, CheckCircle2, ChevronDown, Clock3, Flame, GraduationCap, Home, Lightbulb, ListChecks, RotateCcw, Sparkles, Star, Target, Trophy, X, Zap } from "lucide-react";
import { questions, subjects } from "@/data/questions";
import { initialProgress, type Question, type Subject } from "@/types";
import { chooseQuizQuestions, keyedShuffle, normalizeAnswer, shuffle } from "@/lib/quiz";
import { useProgress } from "@/hooks/use-progress";

type View = "home" | "casual" | "config" | "exam" | "results" | "dashboard";
type Scope = Subject | "all";
type ExamAnswer = { question: Question; answer: string; correct: boolean | null; time: number };
const dayKey = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; };
const scopeName = (scope: Scope) => scope === "all" ? "All topics" : subjects[scope];

export default function HomePage() {
  const [view, setView] = useState<View>("home");
  const { progress, setProgress, storageKey } = useProgress();
  const [scope, setScope] = useState<Scope>("all");
  const [casualPool, setCasualPool] = useState<Question[]>([]);
  const [casualIndex, setCasualIndex] = useState(0);
  const [casualChoice, setCasualChoice] = useState("");
  const [casualState, setCasualState] = useState<"idle" | "checked" | "revealed">("idle");
  const [casualCorrect, setCasualCorrect] = useState(false);
  const [streak, setStreak] = useState(0);
  const [examType, setExamType] = useState<"multiple-choice" | "identification">("multiple-choice");
  const [secondsPerQuestion, setSecondsPerQuestion] = useState(20);
  const [questionCount, setQuestionCount] = useState(10);
  const [examQuestions, setExamQuestions] = useState<Question[]>([]);
  const [examIndex, setExamIndex] = useState(0);
  const [examChoice, setExamChoice] = useState("");
  const [examInput, setExamInput] = useState("");
  const [answers, setAnswers] = useState<ExamAnswer[]>([]);
  const [deadline, setDeadline] = useState(0);
  const [remaining, setRemaining] = useState(20);
  const [examStarted, setExamStarted] = useState(0);
  const [lastExam, setLastExam] = useState<ExamAnswer[]>([]);
  const [lastScope, setLastScope] = useState<Scope>("all");
  const [expandedReview, setExpandedReview] = useState<number | null>(null);
  const [sessionSeed, setSessionSeed] = useState("");
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const advanceRef = useRef<(answer: string, expired: boolean) => void>(() => undefined);
  const submittedRef = useRef(false);

  const attemptsCount = progress.attempts.length;
  const correctCount = progress.attempts.filter((a) => a.correct).length;
  const accuracy = attemptsCount ? Math.round((correctCount / attemptsCount) * 100) : 0;
  const todayCount = progress.dailyCounts[dayKey()] || 0;
  const level = Math.floor(progress.xp / 100) + 1;
  const xpInLevel = progress.xp % 100;
  const currentCasual = casualPool[casualIndex];
  const currentExam = examQuestions[examIndex];
  const timerPct = Math.max(0, (remaining / secondsPerQuestion) * 100);
  const bestScore = progress.quizRecords.reduce((best, r) => Math.max(best, Math.round(r.score / r.total * 100)), 0);

  const questionsForScope = useCallback((selected: Scope) => questions.filter((q) => selected === "all" || q.subject === selected), []);
  const shuffledChoices = (question: Question, key: string) => {
    return keyedShuffle(question.choices, `${sessionSeed}-${key}`);
  };
  const addAttempt = (question: Question, correct: boolean) => {
    const key = dayKey();
    setProgress((p) => ({
      ...p,
      attempts: [...p.attempts, { questionId: question.id, correct, timestamp: Date.now() }],
      xp: p.xp + (correct ? 5 : 1),
      dailyCounts: { ...p.dailyCounts, [key]: (p.dailyCounts[key] || 0) + 1 },
      completedConcepts: correct && !p.completedConcepts.includes(question.conceptId) ? [...p.completedConcepts, question.conceptId] : p.completedConcepts,
    }));
  };
  const toggleBookmark = (id: string) => setProgress((p) => ({ ...p, bookmarks: p.bookmarks.includes(id) ? p.bookmarks.filter((x) => x !== id) : [...p.bookmarks, id] }));

  const startCasual = (selected = scope, mistakesOnly = false, chosenQuestions?: Question[]) => {
    const missed = new Set(progress.attempts.filter((a) => !a.correct).map((a) => a.questionId));
    let pool = chosenQuestions || questionsForScope(selected).filter((q) => !mistakesOnly || missed.has(q.id));
    if (!pool.length) pool = questionsForScope(selected);
    const missedFirst = shuffle(pool).sort((a,b)=>Number(missed.has(b.id))-Number(missed.has(a.id)));
    setSessionSeed(`${Date.now()}-${Math.random()}`); setScope(selected); setCasualPool(missedFirst); setCasualIndex(0); setCasualChoice(""); setCasualState("idle"); setCasualCorrect(false); setStreak(0); setView("casual");
  };
  const submitCasual = () => {
    if (!currentCasual || !casualChoice || casualState !== "idle") return;
    const correct = casualChoice === currentCasual.answer;
    setCasualCorrect(correct); setCasualState("checked"); addAttempt(currentCasual, correct);
    const nextStreak = correct ? streak + 1 : 0;
    setStreak(nextStreak);
    if (nextStreak > progress.bestStreak) setProgress((p) => ({ ...p, bestStreak: nextStreak }));
  };
  const revealCasual = () => {
    if (!currentCasual || casualState !== "idle") return;
    setCasualState("revealed"); setStreak(0); addAttempt(currentCasual, false);
  };
  const nextCasual = () => {
    setCasualChoice(""); setCasualState("idle");
    if (casualIndex + 1 >= casualPool.length) { setCasualPool(shuffle(casualPool)); setCasualIndex(0); }
    else setCasualIndex((i) => i + 1);
  };

  const supportedLengths = [10, 15, 20].filter((n) => questionsForScope(scope).length >= n);
  const startExam = () => {
    const pool = questionsForScope(scope);
    const selected = chooseQuizQuestions(pool, questionCount, scope === "all");
    if (selected.length < questionCount) return;
    const now = Date.now(); setSessionSeed(`${now}-${Math.random()}`); submittedRef.current = false; setExamQuestions(selected); setExamIndex(0); setAnswers([]); setExamChoice(""); setExamInput(""); setRemaining(secondsPerQuestion); setDeadline(now + secondsPerQuestion * 1000); setExamStarted(now); setLastScope(scope); setView("exam");
  };
  const completeExam = useCallback((nextAnswers: ExamAnswer[], finishedAt: number) => {
    if (timerRef.current) clearInterval(timerRef.current);
    setRemaining(0);
    setAnswers(nextAnswers); setLastExam(nextAnswers);
    const correct = nextAnswers.filter((a) => a.correct).length;
    let run = 0;
    let bestRun = 0;
    for (const answer of nextAnswers) { run = answer.correct ? run + 1 : 0; bestRun = Math.max(bestRun, run); }
    const record = { id: `${finishedAt}`, date: finishedAt, subject: lastScope, score: correct, total: nextAnswers.length, duration: Math.round((finishedAt - examStarted) / 1000) };
    const date = new Date(finishedAt);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    setProgress((p) => ({
      ...p,
      quizRecords: [record, ...p.quizRecords].slice(0, 30),
      attempts: [...p.attempts, ...nextAnswers.map((answer) => ({ questionId: answer.question.id, correct: answer.correct === true, timestamp: finishedAt }))],
      dailyCounts: { ...p.dailyCounts, [key]: (p.dailyCounts[key] || 0) + nextAnswers.length },
      completedConcepts: [...new Set([...p.completedConcepts, ...nextAnswers.filter((answer) => answer.correct).map((answer) => answer.question.conceptId)])],
      xp: p.xp + correct * 8 + 20,
      bestStreak: Math.max(p.bestStreak, bestRun),
    }));
    setExpandedReview(null); setView("results");
  }, [lastScope, examStarted, setProgress]);
  useEffect(() => {
    advanceRef.current = (rawAnswer: string, expired: boolean) => {
      if (!currentExam || view !== "exam" || submittedRef.current) return;
      submittedRef.current = true;
      if (timerRef.current) clearInterval(timerRef.current);
      const answer = rawAnswer.trim();
      const correct = !answer ? null : examType === "multiple-choice" ? answer === currentExam.answer : currentExam.accepted.some((x) => normalizeAnswer(x) === normalizeAnswer(answer));
      const newRow: ExamAnswer = { question: currentExam, answer, correct, time: expired ? secondsPerQuestion : secondsPerQuestion - remaining };
      const next = [...answers, newRow]; setAnswers(next);
      if (examIndex + 1 >= examQuestions.length) { completeExam(next, Date.now()); return; }
      setExamIndex((i) => i + 1); setExamChoice(""); setExamInput(""); submittedRef.current = false;
      const nextDeadline = Date.now() + secondsPerQuestion * 1000; setDeadline(nextDeadline); setRemaining(secondsPerQuestion);
    };
  }, [currentExam, view, examType, secondsPerQuestion, remaining, answers, examIndex, examQuestions.length, completeExam]);
  useEffect(() => {
    if (view !== "exam" || !deadline) return;
    timerRef.current = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000)); setRemaining(left);
      if (left <= 0) advanceRef.current(examType === "multiple-choice" ? examChoice : examInput, true);
    }, 150);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [view, deadline, examType, examChoice, examInput]);
  const submitExam = () => advanceRef.current(examType === "multiple-choice" ? examChoice : examInput, false);
  const exitExam = () => { if (window.confirm("Exit this unfinished quiz? Your current session will not be saved.")) { if (timerRef.current) clearInterval(timerRef.current); setView("home"); } };
  const retryExam = () => { setView("config"); };
  const resetProgress = () => {
    if (window.confirm("Reset all saved progress, quiz scores, bookmarks, and achievements? This cannot be undone.")) { setProgress(initialProgress); localStorage.removeItem(storageKey); setView("home"); }
  };
  const wrongIds = [...new Set(progress.attempts.filter((a) => !a.correct).map((a) => a.questionId))];
  const reviewQuestions = progress.attempts.filter((a) => !a.correct).slice(-6).reverse().map((a) => questions.find((q) => q.id === a.questionId)).filter((q): q is Question => !!q);
  const bookmarkedQuestions = progress.bookmarks.map((id) => questions.find((q) => q.id === id)).filter((q): q is Question => !!q);
  const mastered = progress.completedConcepts.length;
  const conceptCount = new Set(questions.map((q) => q.conceptId)).size;
  const topicMastery = [...new Set(questions.map((q) => q.topic))].map((topic) => {
    const topicQuestions = questions.filter((q) => q.topic === topic);
    const concepts = new Set(topicQuestions.map((q) => q.conceptId));
    const completed = new Set(progress.completedConcepts.filter((id) => concepts.has(id)));
    return { topic, subject: topicQuestions[0].subject, total: concepts.size, completed: completed.size };
  });
  const topStreakBadge = progress.bestStreak >= 5;
  const firstQuizBadge = progress.quizRecords.length > 0;
  const perfectBadge = progress.quizRecords.some((r) => r.score === r.total);
  const quickBadge = progress.quizRecords.some((r) => r.score === r.total);
  const lightingBadge = progress.completedConcepts.filter((id) => questions.find((q) => q.conceptId === id)?.subject === "lighting").length >= 8;
  const gameBadge = progress.completedConcepts.filter((id) => questions.find((q) => q.conceptId === id)?.subject === "graphics").length >= 8;
  const comebackBadge = progress.attempts.some((a, i, arr) => !a.correct && arr.slice(i + 1).some((b) => b.questionId === a.questionId && b.correct));
  const completionBadge = mastered >= conceptCount;

  return <main className="min-h-screen pb-14">
    <header className="sticky top-0 z-20 border-b border-[#e9e6e3] bg-[#faf9f6]/95 backdrop-blur-sm">
      <div className="page-wrap flex h-[68px] items-center justify-between">
        <button className="flex items-center gap-2.5 text-left" onClick={() => view === "exam" ? exitExam() : setView("home")} aria-label="Little Lessons home">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eee9f8] text-[#7663ad]"><BookOpen size={19}/></span>
          <span><span className="block text-[15px] font-extrabold tracking-[-.03em]">little lessons</span><span className="block text-[10px] font-bold uppercase tracking-[.12em] text-[#96929f]">COSC101 reviewer</span></span>
        </button>
        {view !== "exam" && <nav className="flex items-center gap-1" aria-label="Main navigation">
          <button className={`quiet-btn ${view === "home" ? "!bg-[#f0ecf7] !text-[#65558f]" : ""}`} onClick={() => setView("home")}><Home size={16}/><span className="hidden sm:inline">Home</span></button>
          <button className={`quiet-btn ${view === "dashboard" ? "!bg-[#f0ecf7] !text-[#65558f]" : ""}`} onClick={() => setView("dashboard")}><ListChecks size={16}/><span className="hidden sm:inline">My progress</span></button>
        </nav>}
        <div className="hidden items-center gap-2 rounded-full border border-[#eee9e4] bg-white px-3 py-1.5 sm:flex"><Zap size={15} className="text-[#c39748]"/><span className="text-xs font-bold">{progress.xp} XP</span><span className="text-[11px] text-[#8a8792]">Lv. {level}</span></div>
      </div>
    </header>

    {view === "home" && <section className="page-wrap fade-in">
      <div className="grid gap-8 pb-8 pt-10 lg:grid-cols-[1.1fr_.9fr] lg:items-center lg:pt-14">
        <div><div className="eyebrow mb-3 flex items-center gap-2"><Sparkles size={14}/> Your study nook</div><h1 className="title max-w-[600px]">Small steps.<br/><span className="text-[#8d7bc4]">Big brain energy.</span></h1><p className="mt-4 max-w-[470px] text-[15px] leading-7 text-[#777583]">A calm little place to practice interactive computer graphics, one question at a time.</p>
          <div className="mt-7 flex flex-wrap gap-3"><button className="primary-btn" onClick={() => setView("config")}><GraduationCap size={17}/> Start a serious quiz</button><button className="secondary-btn" onClick={() => startCasual(scope)}><BookOpen size={17}/> Casual practice</button></div>
        </div>
        <div className="soft-card relative overflow-hidden p-6 sm:p-7"><div className="absolute -right-5 -top-8 h-32 w-32 rounded-full bg-[#e6dff4] opacity-60"/><div className="relative"><div className="flex items-center justify-between"><span className="eyebrow">Your little wins</span><div className="rounded-xl bg-white/80 p-2 text-[#8c79bf]"><Target size={18}/></div></div><div className="mt-6 grid grid-cols-2 gap-3">
            <StatTile icon={<CheckCircle2 size={17}/>} label="Questions answered" value={`${attemptsCount}`} tint="lavender"/><StatTile icon={<Target size={17}/>} label="Overall accuracy" value={`${accuracy}%`} tint="mint"/><StatTile icon={<Trophy size={17}/>} label="Quiz sessions" value={`${progress.quizRecords.length}`} tint="pink"/><StatTile icon={<Star size={17}/>} label="Best score" value={`${bestScore}%`} tint="gold"/>
          </div></div></div>
      </div>
      <div className="card mb-7 p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><div className="eyebrow">Pick your study set</div><h2 className="mt-1 text-lg font-extrabold">What are we learning today?</h2></div><label className="flex items-center gap-2 rounded-xl border border-[#e9e6e3] bg-[#fff] px-3 py-2 text-sm"><span className="subtle">Topic set</span><select className="max-w-[200px] bg-transparent font-bold outline-none" value={scope} onChange={(e) => setScope(e.target.value as Scope)}><option value="all">All topics</option><option value="graphics">Interactive Computer Graphics</option><option value="lighting">Basic Lighting & Environment</option></select><ChevronDown size={14}/></label></div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <ModeCard title="Casual mode" description="Learn at your own pace. Get a little feedback after every answer." bullets={["No time pressure", "Hints and explanations", "Practice your tricky ones"]} icon={<BookOpen size={20}/>} tint="lavender" action="Start practicing" onClick={() => startCasual(scope)}/>
          <ModeCard title="Serious mode" description="Set a timer, focus in, and see how you do at the end." bullets={["Choose your timer and length", "No hints during the quiz", "Detailed review after finishing"]} icon={<GraduationCap size={20}/>} tint="pink" action="Set up a quiz" onClick={() => setView("config")}/>
        </div>
      </div>
      <section className="mb-8"><div className="mb-3 flex items-end justify-between"><div><div className="eyebrow">Gentle progress</div><h2 className="mt-1 text-xl font-extrabold">Your study rhythm</h2></div><button className="quiet-btn text-sm" onClick={() => setView("dashboard")}>View dashboard <ArrowRight size={15}/></button></div>
        <div className="grid gap-4 md:grid-cols-3"><div className="card p-5"><div className="flex justify-between"><div><p className="text-sm font-bold">Daily goal</p><p className="mt-1 text-xs subtle">{todayCount} of {progress.dailyGoal} questions today</p></div><Target className="text-[#8d7bc4]" size={19}/></div><div className="progress-track mt-4"><div className="progress-fill" style={{width:`${Math.min(100,todayCount/progress.dailyGoal*100)}%`}}/></div></div>
          <div className="card p-5"><div className="flex items-center gap-3"><div className="rounded-xl bg-[#fbf3df] p-2.5 text-[#bb9142]"><Zap size={19}/></div><div><p className="text-sm font-bold">Level {level}</p><p className="text-xs subtle">{xpInLevel} / 100 XP to next level</p></div></div><div className="progress-track mt-4"><div className="progress-fill !bg-[#e6c97f]" style={{width:`${xpInLevel}%`}}/></div></div>
          <div className="card p-5"><div className="flex items-center gap-3"><div className="rounded-xl bg-[#e9f5ed] p-2.5 text-[#5a9b72]"><CheckCircle2 size={19}/></div><div><p className="text-sm font-bold">Concept mastery</p><p className="text-xs subtle">{mastered} of {conceptCount} concepts practiced correctly</p></div></div><div className="progress-track mt-4"><div className="progress-fill !bg-[#8ac39e]" style={{width:`${mastered/conceptCount*100}%`}}/></div></div></div>
      </section>
    </section>}

    {view === "casual" && currentCasual && <section className="page-wrap max-w-[820px] fade-in pt-7 sm:pt-10">
      <div className="mb-5 flex items-center justify-between"><button className="quiet-btn" onClick={() => setView("home")}><ArrowLeft size={16}/> End practice</button><div className="flex items-center gap-2 text-sm font-semibold text-[#6c657d]"><Flame size={17} className={streak ? "text-[#da9b54]" : "text-[#b9b4be"}/>{streak} streak</div></div>
      <div className="mb-3 flex items-center justify-between text-xs font-bold text-[#898592]"><span>{scopeName(scope)}</span><span>Question {casualIndex + 1} of {casualPool.length}</span></div><div className="progress-track mb-6"><div className="progress-fill" style={{width:`${((casualIndex+1)/casualPool.length)*100}%`}}/></div>
      <article className="card p-5 sm:p-8"><div className="flex items-start justify-between gap-3"><div><span className="eyebrow">{currentCasual.topic}</span><h1 className="mt-3 text-[22px] font-extrabold leading-snug tracking-[-.025em] sm:text-[27px]">{currentCasual.prompt}</h1></div><button className={`rounded-xl border p-2.5 ${progress.bookmarks.includes(currentCasual.id)?"border-[#d7c9f1] bg-[#f1ecfa] text-[#7864b0]":"border-[#ece9e6] text-[#9d99a2]"}`} onClick={() => toggleBookmark(currentCasual.id)} aria-label={progress.bookmarks.includes(currentCasual.id)?"Remove bookmark":"Bookmark question"}><Bookmark size={18} fill={progress.bookmarks.includes(currentCasual.id)?"currentColor":"none"}/></button></div>
        <div className="mt-6 grid gap-3">{shuffledChoices(currentCasual,`casual-${currentCasual.id}`).map((choice,i)=>{const selected=casualChoice===choice;const state=casualState!=="idle";const cls=state&&choice===currentCasual.answer?"correct":state&&selected&&!casualCorrect?"wrong":selected?"selected":"";return <button key={choice} disabled={state} className={`option ${cls}`} onClick={()=>setCasualChoice(choice)}><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f4f2f5] text-xs font-bold text-[#88838f]">{String.fromCharCode(65+i)}</span><span className="text-sm font-semibold leading-5">{choice}</span>{state&&choice===currentCasual.answer&&<CheckCircle2 className="ml-auto text-[#68a97e]" size={18}/>}</button>})}</div>
        {casualState!=="idle"&&<div className={`mt-5 rounded-2xl p-4 ${casualState==="revealed"?"bg-[#f5f1fc]":casualCorrect?"bg-[#edf7f0]":"bg-[#fff0f0]"}`}><div className="flex items-center gap-2 font-extrabold">{casualState==="revealed"?<Lightbulb size={17}/>:casualCorrect?<CheckCircle2 size={17}/>:<X size={17}/>} {casualState==="revealed"?"Here’s the answer":casualCorrect?"That’s right!":"Not quite yet"}</div><p className="mt-2 text-sm leading-6 text-[#676473]">{currentCasual.explanation}</p><p className="mt-2 text-xs font-semibold text-[#898592]">Source: {currentCasual.sourcePdf.replace("_Reviewer.pdf","").replaceAll("_"," ")}, p. {currentCasual.page}</p></div>}
        <div className="mt-6 flex flex-wrap justify-between gap-3">{casualState==="idle"?<><button className="secondary-btn" onClick={revealCasual}><Lightbulb size={16}/> Reveal answer</button><button className="primary-btn" disabled={!casualChoice} onClick={submitCasual}>Check answer <ArrowRight size={16}/></button></>:<button className="primary-btn ml-auto" onClick={nextCasual}>Next question <ArrowRight size={16}/></button>}</div>
      </article><p className="mt-4 text-center text-xs text-[#96929f]">Questions cycle after the full set. Bookmark the ones you’d like to revisit.</p>
    </section>}

    {view === "config" && <section className="page-wrap max-w-[760px] fade-in pt-7 sm:pt-10"><button className="quiet-btn mb-5" onClick={()=>setView("home")}><ArrowLeft size={16}/> Back</button><div className="mb-6"><div className="eyebrow">Focus time</div><h1 className="mt-2 text-3xl font-extrabold tracking-[-.04em]">Set up your quiz</h1><p className="mt-2 subtle">Make it feel right for today. You’ll see your results after you finish.</p></div>
      <div className="card space-y-7 p-5 sm:p-8"><ChoiceGroup title="Question style" items={[{label:"Multiple choice",value:"multiple-choice"},{label:"Identification",value:"identification"}]} value={examType} onChange={(v)=>setExamType(v as typeof examType)}/>
        <ChoiceGroup title="Time for each question" items={[15,20,30].map((n)=>({label:`${n} seconds`,value:String(n)}))} value={String(secondsPerQuestion)} onChange={(v)=>setSecondsPerQuestion(Number(v))}/>
        <ChoiceGroup title="Number of questions" items={[10,15,20].map((n)=>({label:`${n} questions`,value:String(n),disabled:!questionsForScope(scope).length||questionsForScope(scope).length<n}))} value={String(questionCount)} onChange={(v)=>setQuestionCount(Number(v))}/>
        <div><h3 className="mb-3 text-sm font-extrabold">Topic coverage</h3><div className="grid gap-2 sm:grid-cols-3">{(["all","graphics","lighting"] as Scope[]).map((s)=><button key={s} className={`rounded-xl border px-3 py-3 text-left text-sm font-bold transition ${scope===s?"border-[#9e8dcc] bg-[#f4f0fb] text-[#64558d]":"border-[#e9e6e3] bg-white hover:border-[#c5bce0]"}`} onClick={()=>{setScope(s);const supported=[10,15,20].filter(n=>questionsForScope(s).length>=n);if(supported.length&&!supported.includes(questionCount))setQuestionCount(supported.at(-1)!);}}>{scopeName(s)}<span className="mt-1 block text-xs font-medium text-[#8b8793]">{questionsForScope(s).length} questions available</span></button>)}</div></div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#eeeae7] pt-5"><p className="max-w-[390px] text-xs leading-5 text-[#85818c]">No hints or answer feedback during the quiz. Once an answer is submitted, it’s locked in.</p><button className="primary-btn" disabled={!supportedLengths.includes(questionCount)} onClick={startExam}><GraduationCap size={17}/> Begin quiz</button></div>
      </div>
      {!supportedLengths.length&&<p className="mt-3 rounded-xl bg-[#fff1ee] p-3 text-sm text-[#915d57]">This selection has too few unique questions for the shortest quiz.</p>}
    </section>}

    {view === "exam" && currentExam && <section className="page-wrap max-w-[800px] fade-in pt-5 sm:pt-8">
      <div className="mb-5 flex items-center justify-between"><button className="quiet-btn" onClick={exitExam}><X size={16}/> Exit quiz</button><span className="rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#797582]">{scopeName(lastScope)}</span></div>
      <div className="mb-3 flex items-center justify-between"><p className="text-sm font-extrabold">Question {examIndex+1} <span className="font-medium text-[#918d98]">of {examQuestions.length}</span></p><div className={`flex items-center gap-2 rounded-xl px-3 py-2 font-extrabold ${remaining<=5?"bg-[#fff0ed] text-[#c45e5e]":"bg-[#f0edf7] text-[#71609f]"}`} aria-live="off"><Clock3 size={17}/><span className="tabular-nums">{remaining}s</span></div></div>
      <div className="progress-track mb-6"><div className={`progress-fill ${remaining<=5?"!bg-[#e58f8f]":""}`} style={{width:`${timerPct}%`}}/></div>
      <article className="card p-5 sm:p-8"><span className="eyebrow">{currentExam.topic}</span><h1 className="mt-3 text-[22px] font-extrabold leading-snug tracking-[-.025em] sm:text-[27px]">{currentExam.prompt}</h1>
        {examType==="multiple-choice"?<div className="mt-6 grid gap-3">{shuffledChoices(currentExam,`exam-${examIndex}-${currentExam.id}`).map((choice,i)=><button key={choice} className={`option ${examChoice===choice?"selected":""}`} onClick={()=>setExamChoice(choice)}><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#f4f2f5] text-xs font-bold text-[#88838f]">{String.fromCharCode(65+i)}</span><span className="text-sm font-semibold leading-5">{choice}</span></button>)}</div>:<label className="mt-6 block"><span className="sr-only">Type your answer</span><input value={examInput} onChange={(e)=>setExamInput(e.target.value)} placeholder="Type your answer…" className="min-h-14 w-full rounded-xl border border-[#e9e6e3] bg-white px-4 text-base outline-none focus:border-[#a99bd8]" autoComplete="off"/></label>}
        <div className="mt-7 flex justify-end"><button className="primary-btn" onClick={submitExam} disabled={examType==="multiple-choice"?!examChoice:!examInput.trim()}>Submit answer <ArrowRight size={16}/></button></div>
      </article><p className="mt-4 text-center text-xs text-[#96929f]">Keep your focus; answers and scores appear once you finish.</p>
    </section>}

    {view === "results" && <section className="page-wrap max-w-[930px] fade-in pt-7 sm:pt-10"><div className="text-center"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f2edf9] text-[#8b78bd]"><Trophy size={27}/></div><div className="eyebrow mt-4">Quiz complete</div><h1 className="mt-2 text-3xl font-extrabold tracking-[-.04em]">{lastExam.filter(a=>a.correct).length===lastExam.length?"A perfect little run!":lastExam.filter(a=>a.correct).length>=lastExam.length*.7?"Lovely work. Keep it up.":"Good practice makes progress."}</h1><p className="mt-2 subtle">Here’s how your focus session went.</p></div>
      <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4"><ResultTile label="Final score" value={`${lastExam.filter(a=>a.correct).length} / ${lastExam.length}`} icon={<Trophy size={17}/>} /><ResultTile label="Correct" value={String(lastExam.filter(a=>a.correct).length)} icon={<CheckCircle2 size={17}/>} /><ResultTile label="Incorrect" value={String(lastExam.filter(a=>a.correct===false).length)} icon={<X size={17}/>} /><ResultTile label="Unanswered" value={String(lastExam.filter(a=>a.correct===null).length)} icon={<Clock3 size={17}/>} /></div>
      <div className="card mt-4 flex flex-wrap items-center justify-between gap-4 p-5"><div><p className="text-xs font-bold uppercase tracking-wider text-[#898592]">Accuracy</p><p className="mt-1 text-3xl font-extrabold">{lastExam.length?Math.round(lastExam.filter(a=>a.correct).length/lastExam.length*100):0}%</p></div><div className="text-right"><p className="text-xs font-bold uppercase tracking-wider text-[#898592]">Time spent</p><p className="mt-1 text-2xl font-extrabold">{Math.floor(lastExam.reduce((s,a)=>s+a.time,0)/60)}m {lastExam.reduce((s,a)=>s+a.time,0)%60}s</p></div><div className="rounded-xl bg-[#f3eff9] px-4 py-3 text-sm font-bold text-[#6d5d9b]">+{lastExam.filter(a=>a.correct).length*8+20} XP earned</div></div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2"><div className="card p-5"><h2 className="font-extrabold">Topic breakdown</h2>{Object.entries(lastExam.reduce<Record<string,ExamAnswer[]>>((o,a)=>{const k=a.question.topic;(o[k]??=[]).push(a);return o;},{})).map(([name,rows])=><div key={name} className="mt-4"><div className="flex justify-between text-sm"><span className="font-semibold">{name}</span><span className="text-[#85818c]">{rows.filter(a=>a.correct).length}/{rows.length}</span></div><div className="progress-track mt-2"><div className="progress-fill" style={{width:`${rows.length?rows.filter(a=>a.correct).length/rows.length*100:0}%`}}/></div></div>)}</div><div className="card p-5"><h2 className="font-extrabold">Your new badges</h2><div className="mt-4 flex flex-wrap gap-2">{lastExam.length>0&&lastExam.every(a=>a.correct)&&<Badge title="Perfect Score" icon={<Star size={15}/>} />}{lastExam.length>0&&lastExam.every(a=>a.correct)&&<Badge title="Quick Thinker" icon={<Zap size={15}/>} />}<Badge title="First Steps" icon={<Award size={15}/>} /></div><p className="mt-3 text-xs leading-5 text-[#85818c]">Badges and progress are saved on this device.</p></div></div>
      <div className="mt-7"><div className="mb-3 flex items-end justify-between"><div><div className="eyebrow">Take a closer look</div><h2 className="mt-1 text-xl font-extrabold">Answer review</h2></div><span className="text-xs subtle">{lastExam.length} questions</span></div><div className="space-y-3">{lastExam.map((a,i)=><div key={`${a.question.id}-${i}`} className="card overflow-hidden"><button className="flex w-full items-center gap-3 p-4 text-left" onClick={()=>setExpandedReview(expandedReview===i?null:i)}><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${a.correct===true?"bg-[#eaf6ed] text-[#58976f]":a.correct===false?"bg-[#fff0ef] text-[#c26363]":"bg-[#f1eff3] text-[#85818c]"}`}>{a.correct===true?<Check size={17}/>:a.correct===false?<X size={17}/>:<Clock3 size={16}/>}</span><span className="flex-1 text-sm font-bold leading-5">{i+1}. {a.question.prompt}</span><ChevronDown size={17} className={`text-[#898592] transition-transform ${expandedReview===i?"rotate-180":""}`}/></button>{expandedReview===i&&<div className="border-t border-[#eeeae7] px-4 pb-4 pl-[60px]"><p className="text-sm"><span className="font-bold">Your answer: </span>{a.answer||"No answer"}</p><p className="mt-1 text-sm"><span className="font-bold">Correct answer: </span>{a.question.answer}</p><p className="mt-3 text-sm leading-6 text-[#706d79]">{a.question.explanation}</p><p className="mt-2 text-xs font-semibold text-[#918d98]">Source: {a.question.sourcePdf.replace("_Reviewer.pdf","").replaceAll("_"," ")}, p. {a.question.page}</p></div>}</div>)}</div></div>
      <div className="mt-7 flex flex-wrap justify-center gap-3"><button className="primary-btn" onClick={retryExam}><RotateCcw size={16}/> Retry quiz</button><button className="secondary-btn" onClick={()=>startCasual(lastScope,true)}><BookOpen size={16}/> Practice mistakes</button><button className="secondary-btn" onClick={()=>setView("config")}>New quiz</button><button className="quiet-btn" onClick={()=>setView("home")}>Home</button></div>
    </section>}

    {view === "dashboard" && <section className="page-wrap fade-in pt-7 sm:pt-10"><div className="flex flex-wrap items-end justify-between gap-4"><div><div className="eyebrow">Your learning corner</div><h1 className="mt-2 text-3xl font-extrabold tracking-[-.04em]">My progress</h1><p className="mt-2 subtle">Everything you’ve practiced stays right here on this device.</p></div><button className="secondary-btn" onClick={resetProgress}><RotateCcw size={15}/> Reset progress</button></div>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4"><StatTile icon={<CheckCircle2 size={17}/>} label="Questions answered" value={String(attemptsCount)} tint="lavender"/><StatTile icon={<Target size={17}/>} label="Overall accuracy" value={`${accuracy}%`} tint="mint"/><StatTile icon={<Trophy size={17}/>} label="Completed quizzes" value={String(progress.quizRecords.length)} tint="pink"/><StatTile icon={<Star size={17}/>} label="Personal best" value={`${bestScore}%`} tint="gold"/></div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_.8fr]"><div className="card p-5 sm:p-6"><div className="flex items-center justify-between"><div><div className="eyebrow">Level {level}</div><h2 className="mt-1 text-xl font-extrabold">A little more every day</h2></div><div className="rounded-2xl bg-[#f4f0fb] p-3 text-[#806bb2]"><Zap size={22}/></div></div><div className="mt-5 flex justify-between text-sm"><span className="font-bold">{progress.xp} total XP</span><span className="subtle">{xpInLevel}/100 to level {level+1}</span></div><div className="progress-track mt-2"><div className="progress-fill" style={{width:`${xpInLevel}%`}}/></div><div className="mt-6 flex items-center justify-between rounded-xl bg-[#faf8fd] p-4"><div><p className="text-sm font-extrabold">Daily study goal</p><p className="mt-1 text-xs subtle">{todayCount} questions answered today</p></div><select className="rounded-lg border border-[#e8e3ef] bg-white px-2 py-2 text-sm font-bold" value={progress.dailyGoal} onChange={(e)=>setProgress(p=>({...p,dailyGoal:Number(e.target.value)}))} aria-label="Daily study goal"><option value={5}>5 questions</option><option value={10}>10 questions</option><option value={15}>15 questions</option><option value={20}>20 questions</option></select></div></div>
        <div className="card p-5 sm:p-6"><div className="eyebrow">Topic mastery</div><h2 className="mt-1 text-xl font-extrabold">Concepts you know</h2><div className="mt-4 max-h-[390px] space-y-3 overflow-y-auto pr-2">{topicMastery.map(({topic,subject,total,completed})=><div key={topic}><div className="flex justify-between gap-3 text-xs"><span className="font-semibold">{topic}</span><span className="shrink-0 text-[#85818c]">{completed}/{total}</span></div><div className="progress-track mt-1.5"><div className={`progress-fill ${subject==="lighting"?"!bg-[#e3a8c1]":""}`} style={{width:`${completed/total*100}%`}}/></div></div>)}</div><p className="mt-4 text-xs leading-5 subtle">A concept counts as practiced when you answer one of its questions correctly.</p></div></div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2"><div className="card p-5"><div className="flex items-center gap-2"><Award size={18} className="text-[#ad8e43]"/><h2 className="font-extrabold">Achievements</h2></div><div className="mt-4 grid grid-cols-2 gap-2"><Achievement title="First Steps" detail="Complete your first quiz" earned={firstQuizBadge}/><Achievement title="Quick Thinker" detail="Perfect timed quiz" earned={quickBadge}/><Achievement title="On a Roll" detail="Answer five in a row correctly" earned={topStreakBadge}/><Achievement title="Perfect Score" detail="Get every quiz answer right" earned={perfectBadge}/><Achievement title="Lighting Expert" detail="Master lighting concepts" earned={lightingBadge}/><Achievement title="Game Designer" detail="Master game design concepts" earned={gameBadge}/><Achievement title="Comeback" detail="Correct a missed question" earned={comebackBadge}/><Achievement title="Completionist" detail="Practice every concept" earned={completionBadge}/></div></div>
        <div className="card p-5"><div className="flex items-center gap-2"><Clock3 size={18} className="text-[#8775b8]"/><h2 className="font-extrabold">Recent quiz results</h2></div>{progress.quizRecords.length?<div className="mt-3 space-y-2">{progress.quizRecords.slice(0,5).map(r=><div key={r.id} className="flex items-center justify-between rounded-xl bg-[#faf9f7] px-3 py-3"><div><p className="text-sm font-bold">{r.subject==="all"?"All topics":subjects[r.subject]}</p><p className="mt-1 text-xs subtle">{new Date(r.date).toLocaleDateString()} · {r.total} questions</p></div><span className="rounded-lg bg-[#f0ecf8] px-2.5 py-1.5 text-sm font-extrabold text-[#70609f]">{Math.round(r.score/r.total*100)}%</span></div>)}</div>:<p className="mt-4 text-sm leading-6 subtle">Your completed quizzes will show up here.</p>}</div></div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2"><QuestionList title="Bookmarked questions" icon={<Bookmark size={18}/>} rows={bookmarkedQuestions} empty="Save questions with the bookmark icon while practicing." onPractice={()=>bookmarkedQuestions.length&&startCasual(scope,false,bookmarkedQuestions)}/><QuestionList title="Recently missed" icon={<RotateCcw size={18}/>} rows={reviewQuestions} empty="Questions you miss will appear here for another look." onPractice={()=>wrongIds.length&&startCasual(scope,true)}/></div>
    </section>}
    <footer className="page-wrap mt-12 border-t border-[#e9e6e3] py-6 text-center text-xs text-[#98949d]">Made for curious minds · Study content is sourced from the two COSC101 reviewers.</footer>
  </main>;
}

function StatTile({icon,label,value,tint}:{icon:React.ReactNode;label:string;value:string;tint:"lavender"|"mint"|"pink"|"gold"}){const colors={lavender:"bg-[#f1edf9] text-[#7966ad]",mint:"bg-[#eaf5ed] text-[#57946c]",pink:"bg-[#fbecf2] text-[#b57891]",gold:"bg-[#fbf4e3] text-[#ae8b42]"};return <div className="rounded-xl border border-[#f0edeb] bg-white p-3"><span className={`inline-flex rounded-lg p-2 ${colors[tint]}`}>{icon}</span><p className="mt-2 text-lg font-extrabold tracking-[-.03em]">{value}</p><p className="mt-0.5 text-[11px] leading-4 text-[#85818c]">{label}</p></div>}
function ModeCard({title,description,bullets,icon,tint,action,onClick}:{title:string;description:string;bullets:string[];icon:React.ReactNode;tint:"lavender"|"pink";action:string;onClick:()=>void}){return <div className="rounded-2xl border border-[#ece8e6] bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-md"><div className="flex items-center gap-3"><span className={`rounded-xl p-2.5 ${tint==="lavender"?"bg-[#f0ecf8] text-[#7865af]":"bg-[#faedf3] text-[#b47891]"}`}>{icon}</span><h3 className="text-lg font-extrabold">{title}</h3></div><p className="mt-3 text-sm leading-6 text-[#777583]">{description}</p><ul className="mt-3 space-y-2">{bullets.map(b=><li key={b} className="flex items-center gap-2 text-xs font-semibold text-[#686574]"><CheckCircle2 size={14} className="text-[#8c7ab9]"/>{b}</li>)}</ul><button className="secondary-btn mt-5 w-full" onClick={onClick}>{action}<ArrowRight size={15}/></button></div>}
function ChoiceGroup({title,items,value,onChange}:{title:string;items:{label:string;value:string;disabled?:boolean}[];value:string;onChange:(v:string)=>void}){return <div><h3 className="mb-3 text-sm font-extrabold">{title}</h3><div className="flex flex-wrap gap-2">{items.map(item=><button key={item.value} disabled={item.disabled} className={`rounded-xl border px-4 py-2.5 text-sm font-bold transition ${value===item.value?"border-[#9e8dcc] bg-[#f4f0fb] text-[#64558d]":"border-[#e9e6e3] bg-white hover:border-[#c5bce0]"} disabled:cursor-not-allowed disabled:opacity-40`} onClick={()=>onChange(item.value)}>{item.label}</button>)}</div></div>}
function ResultTile({label,value,icon}:{label:string;value:string;icon:React.ReactNode}){return <div className="card p-4"><span className="text-[#8674b3]">{icon}</span><p className="mt-3 text-xs font-bold uppercase tracking-wider text-[#898592]">{label}</p><p className="mt-1 text-2xl font-extrabold">{value}</p></div>}
function Badge({title,icon}:{title:string;icon:React.ReactNode}){return <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f7f2e5] px-3 py-2 text-xs font-bold text-[#957639]">{icon}{title}</span>}
function Achievement({title,detail,earned}:{title:string;detail:string;earned:boolean}){return <div className={`rounded-xl border p-3 ${earned?"border-[#e9dfc4] bg-[#fbf7ed]":"border-[#efedeb] bg-[#faf9f7] opacity-55"}`}><div className="flex items-center gap-2 text-[#a78b4f]"><Award size={15}/><span className="text-xs font-extrabold text-[#45414e]">{title}</span>{earned&&<Check size={13} className="ml-auto text-[#61a078]"/>}</div><p className="mt-1 text-[10px] leading-4 text-[#898592]">{detail}</p></div>}
function QuestionList({title,icon,rows,empty,onPractice}:{title:string;icon:React.ReactNode;rows:Question[];empty:string;onPractice:()=>void}){return <div className="card p-5"><div className="flex items-center justify-between"><div className="flex items-center gap-2 text-[#8775b8]">{icon}<h2 className="font-extrabold text-[#30303d]">{title}</h2></div>{rows.length>0&&<button className="quiet-btn text-xs" onClick={onPractice}>Practice <ArrowRight size={14}/></button>}</div>{rows.length?<div className="mt-3 space-y-2">{rows.slice(0,5).map(q=><div key={q.id} className="rounded-xl bg-[#faf9f7] p-3"><p className="text-sm font-semibold leading-5">{q.prompt}</p><p className="mt-1 text-[11px] text-[#8a8691]">{q.topic} · {q.sourcePdf.replace("_Reviewer.pdf","").replaceAll("_"," ")}, p. {q.page}</p></div>)}</div>:<p className="mt-3 text-sm leading-6 subtle">{empty}</p>}</div>}
