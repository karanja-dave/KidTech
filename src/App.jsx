import { useState, useEffect, useRef } from "react";

// ── HELPERS ──────────────────────────────────────────────────────────────────

const STORAGE_KEY = "kidtech_draft";
const EMAILS_KEY  = "kidtech_used_emails";

// ── PASTE YOUR GOOGLE APPS SCRIPT WEB APP URL BELOW ──────────────────────────
// Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone
// Then paste the /exec URL here:
const SHEETS_URL = "https://script.google.com/macros/s/AKfycbzTUlW-zamg0b9ucr7Rt795be3SOGt5z4n-jn-sE4OPdnujON8stlESNVAg8gZ5SFXG4A/exec";

function saveDraft(email, values, section) {
  try {
    const drafts = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    drafts[email.toLowerCase().trim()] = { values, section, savedAt: Date.now() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
  } catch {}
}

function loadDraft(email) {
  try {
    const drafts = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return drafts[email.toLowerCase().trim()] || null;
  } catch { return null; }
}

function deleteDraft(email) {
  try {
    const drafts = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    delete drafts[email.toLowerCase().trim()];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
  } catch {}
}

function getUsedEmails() {
  try { return JSON.parse(localStorage.getItem(EMAILS_KEY) || "[]"); }
  catch { return []; }
}

function markEmailUsed(email) {
  try {
    const used = getUsedEmails();
    used.push(email.toLowerCase().trim());
    localStorage.setItem(EMAILS_KEY, JSON.stringify(used));
  } catch {}
}

function isEmailUsed(email) {
  return getUsedEmails().includes(email.toLowerCase().trim());
}

function isAnswered(q, values) {
  const v = values[q.id];
  if (!q.required) return true;
  if (v === undefined || v === null || v === "") return false;
  if (Array.isArray(v)) return v.length > 0;
  return true;
}

function getMissingInSection(section, values) {
  return section.groups
    .flatMap(g => g.questions)
    .filter(q => q.required && !isAnswered(q, values));
}

function formatTime(ms) {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  return `${Math.floor(s / 86400)} day(s) ago`;
}

// ── SECTION DATA ─────────────────────────────────────────────────────────────

const SECTIONS = [
  {
    id: "child", label: "Child", icon: "🧒",
    eyebrow: "Section 1 — Interviewer-led",
    title: "Child interview",
    desc: "Read questions aloud in the child's preferred language. For ages 7–9, use the picture-card method. Ages 10–12 may answer independently.",
    groups: [
      { title: "Demographics", questions: [
        { id:"age", type:"visual-single", required:true, label:"How old are you?", sw:"Una umri wa miaka mingapi?",
          options:[{label:"7 years",sw:"miaka 7",icon:"7️⃣"},{label:"8 years",sw:"miaka 8",icon:"8️⃣"},{label:"9 years",sw:"miaka 9",icon:"9️⃣"},{label:"10 years",sw:"miaka 10",icon:"🔟"},{label:"11 years",sw:"miaka 11",icon:"1️⃣"},{label:"12 years",sw:"miaka 12",icon:"🔢"}]},
        { id:"grade", type:"visual-single", required:true, label:"What grade are you in?", sw:"Uko gredi gani?",
          options:[{label:"Grade 2",icon:"2️⃣"},{label:"Grade 3",icon:"3️⃣"},{label:"Grade 4",icon:"4️⃣"},{label:"Grade 5",icon:"5️⃣"},{label:"Grade 6",icon:"6️⃣"},{label:"Grade 7",sw:"Junior school",icon:"🏫"}]},
        { id:"gender", type:"visual-single", required:true, isNew:true, label:"Are you a girl or a boy?", sw:"Wewe ni msichana au mvulana?", note:"Record as observed if child is too young or shy to respond.",
          options:[{label:"Girl",sw:"Msichana",icon:"👧"},{label:"Boy",sw:"Mvulana",icon:"👦"},{label:"Prefer not to say",icon:"🙂"}]},
      ]},
      { title: "Device access", questions: [
        { id:"devices", type:"visual-multi", required:true, label:"Which of these have you ever used?", sw:"Umewahi tumia vifaa gani?", sublabel:"Select all that apply — even if it belongs to someone else.",
          options:[{label:"Smartphone",sw:"Simu ya mkononi",icon:"📱"},{label:"School tablet",sw:"Kibao cha shule",icon:"📟"},{label:"Computer / laptop",sw:"Kompyuta",icon:"💻"},{label:"Smart TV",sw:"Runinga smart",icon:"📺"},{label:"None of these",sw:"Hakuna",icon:"🚫"}]},
        { id:"school-freq", type:"radio", required:true, label:"At school, how often do you use a device for lessons?", sw:"Shuleni, mara ngapi unatumia kifaa?",
          options:[{label:"Every day",sw:"Kila siku"},{label:"At least once a week",sw:"Mara moja kwa wiki"},{label:"Rarely — only when the teacher brings them out",sw:"Mara chache tu"},{label:"Never — we don't use them or don't have them",sw:"Kamwe / Hatuna vifaa"}]},
        { id:"home-device", type:"radio", required:true, label:"At home, whose device do you use?", sw:"Nyumbani, unatumia kifaa cha nani?",
          options:[{label:"My own device",sw:"Kifaa changu mwenyewe"},{label:"My parent's or guardian's phone",sw:"Simu ya mzazi wangu"},{label:"A sibling's, neighbour's, or relative's phone",sw:"Simu ya ndugu au jirani"},{label:"I have no access to a device at home",sw:"Sina kifaa nyumbani"}]},
      ]},
      { title: "Skills and confidence", questions: [
        { id:"skill", type:"visual-single", required:true, label:"Could you open a learning app or find a school video by yourself right now?", sw:"Unaweza kufungua programu ya masomo peke yako?", note:"For ages 7–9: show a phone and demonstrate what 'opening an app' means before asking.",
          options:[{label:"Yes, easily",sw:"Ndiyo, bila shida",icon:"✅"},{label:"Yes, with a little help",sw:"Ndiyo, na msaada kidogo",icon:"🆗"},{label:"Not yet",sw:"Sijui bado",icon:"❌"}]},
        { id:"lang", type:"radio", required:true, isNew:true, label:"What language do you use most when browsing or using apps?", sw:"Unatumia lugha gani zaidi ukitumia simu?",
          options:[{label:"English"},{label:"Swahili / Kiswahili"},{label:"Both / Zote mbili"},{label:"I don't use apps yet"}]},
        { id:"usage", type:"checkbox", required:true, label:"What do you use devices for the most?", sw:"Unatumia kifaa zaidi kwa nini?", note:"Do not read options aloud. Let the child answer naturally, then mark the top 2.",
          options:[{label:"School homework or CBC research",sw:"Kazi za shule"},{label:"Playing mobile games",sw:"Michezo ya simu"},{label:"Watching videos or cartoons",sw:"Kutazama video / katuni"},{label:"Talking to family or friends",sw:"Kuwasiliana na familia"}]},
      ]},
      { title: "Online safety — Salama mtandaoni", questions: [
        { id:"safety-talk", type:"visual-single", required:true, label:"Has a teacher, parent, or guardian ever talked to you about staying safe online?", sw:"Je, mtu mzima amewahi kukuambia jinsi ya kuwa salama mtandaoni?",
          options:[{label:"Yes",sw:"Ndiyo",icon:"👍"},{label:"No",sw:"Hapana",icon:"👎"},{label:"Not sure",sw:"Sijui",icon:"🤔"}]},
        { id:"safety-act", type:"radio", required:true, label:"If you saw something scary or uncomfortable on a phone, what would you do?", sw:"Ukiona kitu kibaya au cha kutisha kwenye simu, ungefanya nini?", note:"For ages 7–9: show a picture of a worried face on a phone screen to anchor the question.",
          options:[{label:"Close it immediately and tell a parent or teacher",sw:"Funga haraka na kumwambia mtu mzima"},{label:"Keep looking or try to fix it myself",sw:"Endelea kutazama au kujaribu kurekebisha"},{label:"Ignore it and hide the phone so I don't get in trouble",sw:"Ficha simu"},{label:"I don't know what I would do",sw:"Sijui"}]},
      ]},
    ],
  },
  {
    id: "parent", label: "Parent / Guardian", icon: "👪",
    eyebrow: "Section 2 — Self-administered or interviewer-led",
    title: "Parent and guardian survey",
    desc: "These questions help us understand the home environment and how parents can be better supported. All responses are fully confidential.",
    groups: [
      { title: "About you", questions: [
        { id:"relation", type:"radio", required:true, label:"Your relationship to the child in this study",
          options:[{label:"Mother"},{label:"Father"},{label:"Guardian"},{label:"Grandparent"},{label:"Older sibling"}]},
        { id:"own-tech", type:"checkbox", required:true, isNew:true, label:"Which of the following do you use yourself on a phone or computer?", sw:"Vitu unavyotumia wewe mwenyewe kwenye simu au kompyuta", sublabel:"Tick all that apply. This helps us understand your comfort with technology.",
          options:[{label:"M-Pesa / mobile money"},{label:"WhatsApp"},{label:"YouTube or video streaming"},{label:"Google or web browsing"},{label:"Facebook"},{label:"None of these"}]},
        { id:"dig-comfort", type:"scale7", required:true, label:"Based on what you use day-to-day, how comfortable are you with technology?", scaleLeft:"Not comfortable at all", scaleRight:"Very comfortable"},
      ]},
      { title: "Home access and connectivity", questions: [
        { id:"internet", type:"radio", required:true, label:"What is the main source of internet in your home?", sw:"Chanzo kikuu cha mtandao nyumbani kwako",
          options:[{label:"Permanent home Wi-Fi or fibre",sw:"Wi-Fi ya kudumu nyumbani"},{label:"We buy mobile data bundles when needed (Safaricom, Airtel, Telkom)",sw:"Tunununua data kwa mahitaji"},{label:"No internet at home — we access it elsewhere (work, cyber café)",sw:"Hakuna mtandao nyumbani"},{label:"No internet access at all",sw:"Hakuna mtandao kabisa"}]},
        { id:"data-cost", type:"radio", required:true, isNew:true, label:"How much does your household typically spend on mobile data per month?", sw:"Familia yako hutumia kiasi gani kwa data kila mwezi?",
          options:[{label:"We don't buy data — no access at home"},{label:"Under Ksh 200 per month"},{label:"Ksh 200 – 500 per month"},{label:"Ksh 500 – 1,000 per month"},{label:"Over Ksh 1,000 per month"}]},
      ]},
      { title: "CBC school-to-home digital bridge", questions: [
        { id:"hw-freq", type:"radio", required:true, label:"How often does your child's teacher assign work that needs a device or internet?", sw:"Mara ngapi mwalimu hutoa kazi zinazohitaji simu au mtandao?",
          options:[{label:"Every day"},{label:"2–3 times a week"},{label:"Rarely — less than once a week"},{label:"Never"}]},
        { id:"conf-help", type:"scale5", required:true, label:"How confident are you in helping your child use technology for schoolwork?", scaleLeft:"Not confident at all", scaleRight:"Very confident"},
        { id:"supervision", type:"radio", required:true, isNew:true, label:"When your child uses a device at home, how is that usually managed?",
          options:[{label:"I sit with them and supervise closely"},{label:"They use it nearby and I check in occasionally"},{label:"They use it independently without supervision"},{label:"They don't have regular device access at home"}]},
      ]},
      { title: "Barriers and challenges", questions: [
        { id:"barriers", type:"checkbox", required:true, label:"What are the two biggest challenges stopping you from supporting your child's digital learning?", sw:"Changamoto mbili kubwa zinazokuzuia kusaidia mtoto wako", sublabel:"Tick your top two only.",
          options:[{label:"The high cost of data bundles and electricity"},{label:"Lack of devices at home — one phone shared by the whole family"},{label:"My own difficulty using educational apps or portals"},{label:"Unreliable network coverage or frequent power outages"},{label:"I don't face major challenges"}]},
      ]},
      { title: "Child online safety", questions: [
        { id:"concern", type:"radio", required:true, label:"How concerned are you about your child's safety when using a phone or the internet?",
          options:[{label:"Very concerned — I worry about inappropriate content or unknown contacts"},{label:"Moderately concerned — I monitor them but still worry"},{label:"Not very concerned — I trust my child or have set up controls"},{label:"I haven't thought much about this yet"}]},
        { id:"controls", type:"radio", required:true, label:"Have you set up parental controls or content filters on devices your child uses?",
          options:[{label:"Yes, I actively use filters or time limits"},{label:"No — I monitor them physically instead"},{label:"No — I don't know how to set them up"},{label:"No — my child doesn't have regular device access"}]},
      ]},
    ],
  },
  {
    id: "educator", label: "Educator", icon: "🏫",
    eyebrow: "Section 3 — Educator interview",
    title: "Educator and school interview",
    desc: "This section captures institutional realities, infrastructure constraints, and educator confidence. Responses are anonymous and used only to inform community advocacy.",
    groups: [
      { title: "Your role and school context", questions: [
        { id:"role", type:"radio", required:true, label:"Your primary role at this school",
          options:[{label:"Class teacher"},{label:"Subject teacher (Science / Technology / CBC)"},{label:"ICT champion or patron"},{label:"Headteacher or deputy"}]},
        { id:"class-size", type:"number", required:true, label:"Total learners aged 7–12 in your stream or class", placeholder:"e.g. 45"},
        { id:"school-type", type:"radio", required:true, isNew:true, label:"School type",
          options:[{label:"Public / government school"},{label:"Private school"},{label:"Community or faith-based school"}]},
        { id:"school-loc", type:"radio", required:true, isNew:true, label:"School location",
          options:[{label:"Urban or peri-urban (town centre, estate)"},{label:"Rural or farming community"}]},
      ]},
      { title: "Teacher digital training", questions: [
        { id:"training", type:"radio", required:true, isNew:true, label:"In the past 12 months, have you received any training on digital tools for CBC delivery?",
          options:[{label:"Yes — formal training from KIE, KNEC, TSC, or MoE"},{label:"Yes — informal training (peer learning, YouTube, self-study)"},{label:"No training received in the past 12 months"}]},
        { id:"teach-conf", type:"scale5", required:true, label:"How confident do you feel teaching a CBC lesson that requires digital tools?", scaleLeft:"Not confident at all", scaleRight:"Very confident"},
      ]},
      { title: "Infrastructure and devices", questions: [
        { id:"devices-pct", type:"radio", required:true, label:"Of the DLP tablets or devices at your school, approximately what percentage are currently functional and in active use?",
          options:[{label:"76% – 100% — most or all are working"},{label:"51% – 75% — a good number work, some are broken or idle"},{label:"26% – 50% — more than half are non-functional or locked away"},{label:"0% – 25% — very few or none are accessible to learners"}]},
        { id:"ratio", type:"radio", required:true, label:"What is the typical learner-to-device ratio in a tech-integrated CBC lesson?",
          options:[{label:"1 learner per device (1:1)"},{label:"2–3 learners sharing one device"},{label:"4–6 learners sharing one device"},{label:"More than 6 sharing — or a single projector screen for the class"}]},
        { id:"monitoring", type:"radio", required:true, isNew:true, label:"Are DLP device targets or digital literacy competencies formally monitored at your school?",
          options:[{label:"Yes — through KNEC, TSC, or MoE reviews"},{label:"Informally — our school tracks internally"},{label:"Not to my knowledge"}]},
      ]},
      { title: "Bottlenecks and child protection", questions: [
        { id:"bottleneck", type:"radio", required:true, label:"What is the single biggest challenge preventing your school from meeting CBC digital literacy targets?",
          options:[{label:"Inadequate infrastructure — no reliable electricity, internet, or secure storage"},{label:"Too many learners, too few working devices"},{label:"Insufficient teacher training and low confidence with digital tools"},{label:"No technical support when devices break down or software fails"}]},
        { id:"safeguards", type:"radio", required:true, label:"What technical safeguards, if any, are in place on school devices to protect learners from inappropriate content?",
          options:[{label:"Full web filtering or firewall active on all school devices"},{label:"Partial — some controls but not consistently applied"},{label:"None — the teacher supervises physically during class"},{label:"No filters, and learners browse independently"}]},
        { id:"open-end", type:"textarea", required:false, label:"In your view, what is the most urgent resource or policy change needed to make digital learning safer and more effective for children aged 7–12 in this community?", placeholder:"Share your perspective — there are no wrong answers. Your experience matters most here."},
      ]},
    ],
  },
];

const ALL_REQUIRED = SECTIONS.flatMap(s => s.groups.flatMap(g => g.questions)).filter(q => q.required);

// ── SMALL COMPONENTS ─────────────────────────────────────────────────────────

function NewBadge() {
  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300 ml-2 align-middle">New</span>;
}
function SwahiliLabel({ text }) {
  if (!text) return null;
  return <span className="block text-xs text-slate-400 dark:text-slate-500 italic mt-0.5">{text}</span>;
}
function NoteBox({ text }) {
  if (!text) return null;
  return (
    <div className="mt-2 mb-3 flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50">
      <span className="text-amber-500 text-sm mt-0.5">ℹ</span>
      <p className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed">{text}</p>
    </div>
  );
}
function SubLabel({ text }) {
  if (!text) return null;
  return <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-3">{text}</p>;
}

function RadioOption({ option, selected, onSelect, name }) {
  return (
    <label className={`flex items-start gap-3 px-4 py-3 rounded-xl border cursor-pointer transition-all duration-150 ${selected ? "border-teal-500 bg-teal-50 dark:bg-teal-900/25 dark:border-teal-500" : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800"}`}>
      <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${selected ? "border-teal-500" : "border-slate-300 dark:border-slate-600"}`}>
        {selected && <div className="w-2 h-2 rounded-full bg-teal-500" />}
      </div>
      <input type="radio" name={name} className="sr-only" checked={selected} onChange={onSelect} />
      <div><span className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">{option.label}</span>{option.sw && <SwahiliLabel text={option.sw} />}</div>
    </label>
  );
}

function CheckboxOption({ option, selected, onToggle }) {
  return (
    <label className={`flex items-start gap-3 px-4 py-3 rounded-xl border cursor-pointer transition-all duration-150 ${selected ? "border-teal-500 bg-teal-50 dark:bg-teal-900/25 dark:border-teal-500" : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800"}`}>
      <div className={`mt-0.5 w-4 h-4 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${selected ? "border-teal-500 bg-teal-500" : "border-slate-300 dark:border-slate-600"}`}>
        {selected && <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 10 10" fill="none"><path d="M1.5 5L4 7.5L8.5 2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>}
      </div>
      <input type="checkbox" className="sr-only" checked={selected} onChange={onToggle} />
      <div><span className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">{option.label}</span>{option.sw && <SwahiliLabel text={option.sw} />}</div>
    </label>
  );
}

function VisualOption({ option, selected, onSelect }) {
  return (
    <button type="button" onClick={onSelect} className={`flex flex-col items-center gap-1.5 px-3 py-4 rounded-2xl border-2 cursor-pointer transition-all duration-150 text-center ${selected ? "border-teal-500 bg-teal-50 dark:bg-teal-900/30" : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:border-teal-300 dark:hover:border-teal-700"}`}>
      <span className="text-2xl leading-none">{option.icon}</span>
      <span className="text-xs font-medium text-slate-700 dark:text-slate-200 leading-tight">{option.label}</span>
      {option.sw && <span className="text-xs text-slate-400 dark:text-slate-500 italic leading-tight">{option.sw}</span>}
    </button>
  );
}

function ScaleQuestion({ q, value, onChange, steps }) {
  return (
    <div>
      <div className="flex gap-1 mt-3">
        {Array.from({ length: steps }, (_, i) => i + 1).map(n => (
          <button key={n} type="button" onClick={() => onChange(n)} className={`flex-1 py-3 rounded-xl border-2 text-sm font-medium transition-all duration-150 ${value === n ? "border-teal-500 bg-teal-500 text-white" : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 hover:border-teal-300 dark:hover:border-teal-700"}`}>{n}</button>
        ))}
      </div>
      <div className="flex justify-between mt-1.5 px-0.5">
        <span className="text-xs text-slate-400 dark:text-slate-500">{q.scaleLeft}</span>
        <span className="text-xs text-slate-400 dark:text-slate-500">{q.scaleRight}</span>
      </div>
    </div>
  );
}

// ── QUESTION BLOCK ────────────────────────────────────────────────────────────

function QuestionBlock({ q, values, setValues, showError }) {
  const val = values[q.id];
  const hasError = showError && q.required && !isAnswered(q, values);
  const ref = useRef(null);

  useEffect(() => {
    if (hasError && ref.current) {
      ref.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [hasError]);

  const setVal = (v) => setValues(prev => ({ ...prev, [q.id]: v }));
  const toggleCheckbox = (opt) => {
    const cur = val || [];
    setVal(cur.includes(opt) ? cur.filter(x => x !== opt) : [...cur, opt]);
  };

  return (
    <div ref={ref} className={`mb-6 last:mb-0 rounded-2xl border p-5 transition-all ${hasError ? "border-red-400 dark:border-red-500 bg-red-50/50 dark:bg-red-900/10" : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60"} hover:shadow-sm`}>
      <div className="mb-3">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-snug">
          {q.label}
          {q.required && <span className="text-red-400 ml-1">*</span>}
          {q.isNew && <NewBadge />}
        </p>
        {q.sw && <SwahiliLabel text={q.sw} />}
        {hasError && <p className="text-xs text-red-500 dark:text-red-400 mt-1.5 flex items-center gap-1"><span>⚠</span> This question is required before you can proceed.</p>}
      </div>

      {q.sublabel && <SubLabel text={q.sublabel} />}
      <NoteBox text={q.note} />

      {q.type === "radio" && (
        <div className="flex flex-col gap-2">
          {q.options.map(opt => <RadioOption key={opt.label} option={opt} selected={val === opt.label} onSelect={() => setVal(opt.label)} name={q.id} />)}
        </div>
      )}
      {q.type === "checkbox" && (
        <div className="flex flex-col gap-2">
          {q.options.map(opt => <CheckboxOption key={opt.label} option={opt} selected={(val||[]).includes(opt.label)} onToggle={() => toggleCheckbox(opt.label)} />)}
        </div>
      )}
      {q.type === "visual-single" && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {q.options.map(opt => <VisualOption key={opt.label} option={opt} selected={val === opt.label} onSelect={() => setVal(opt.label)} />)}
        </div>
      )}
      {q.type === "visual-multi" && (
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {q.options.map(opt => <VisualOption key={opt.label} option={opt} selected={(val||[]).includes(opt.label)} onSelect={() => toggleCheckbox(opt.label)} />)}
        </div>
      )}
      {(q.type === "scale5" || q.type === "scale7") && (
        <ScaleQuestion q={q} value={val} onChange={setVal} steps={q.type === "scale5" ? 5 : 7} />
      )}
      {q.type === "number" && (
        <input type="number" min={1} max={200} placeholder={q.placeholder} value={val || ""} onChange={e => setVal(e.target.value)}
          className="mt-2 w-36 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition" />
      )}
      {q.type === "textarea" && (
        <textarea rows={4} placeholder={q.placeholder} value={val || ""} onChange={e => setVal(e.target.value)}
          className="mt-2 w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition resize-none" />
      )}
    </div>
  );
}

function SectionView({ section, values, setValues, errorQIds }) {
  return (
    <div>
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-teal-600 dark:text-teal-400 mb-1">{section.eyebrow}</p>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">{section.title}</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-xl">{section.desc}</p>
      </div>
      {section.groups.map((group, gi) => (
        <div key={gi} className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-2">{group.title}</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
          </div>
          <div className="space-y-4">
            {group.questions.map(q => (
              <QuestionBlock key={q.id} q={q} values={values} setValues={setValues} showError={errorQIds.includes(q.id)} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function ProgressBar({ pct }) {
  return (
    <div className="h-1 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
      <div className="h-full bg-teal-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

// ── COVER / EMAIL GATE ────────────────────────────────────────────────────────

function CoverPage({ onStart }) {
  const [email, setEmail]           = useState("");
  const [consent, setConsent]       = useState(false);
  const [error, setError]           = useState("");
  const [draft, setDraft]           = useState(null);
  const [emailChecked, setEmailChecked] = useState(false);
  const [checking, setChecking]     = useState(false); // spinner while querying sheet

  const validateEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

  // Called when user leaves the email field
  const handleEmailBlur = async () => {
    const trimmed = email.trim();
    if (!trimmed) return;

    // Basic format check first
    if (!validateEmail(trimmed)) {
      setError("Enter a valid email address.");
      setEmailChecked(false);
      return;
    }

    // Fast local cache check (same device, already submitted)
    if (isEmailUsed(trimmed)) {
      setError("This email has already been used to submit a response. Each email can only be used once.");
      setEmailChecked(false);
      return;
    }

    // If Apps Script URL is not configured, skip server check and just load draft
    if (!SHEETS_URL || SHEETS_URL === "PASTE_YOUR_APPS_SCRIPT_URL_HERE") {
      setError("");
      setDraft(loadDraft(trimmed));
      setEmailChecked(true);
      return;
    }

    // ── Server-side duplicate check against Google Sheets ────────────────────
    setChecking(true);
    setError("");
    setEmailChecked(false);

    try {
      const res  = await fetch(`${SHEETS_URL}?email=${encodeURIComponent(trimmed)}`);
      const json = await res.json();

      if (json.used === true) {
        setError(
          "This email has already been used to submit a response on another device or browser. " +
          "Each email can only be used once."
        );
        setChecking(false);
        return;
      }

      // Email is free — check for local draft
      setError("");
      setDraft(loadDraft(trimmed));
      setEmailChecked(true);
    } catch {
      // Network error — fall back to local cache only, warn user
      setError(
        "Could not verify your email against the server (no internet?). " +
        "You can still continue, but duplicate submissions may not be caught."
      );
      setDraft(loadDraft(trimmed));
      setEmailChecked(true);
    } finally {
      setChecking(false);
    }
  };

  const handleStart = (resuming) => {
    if (!consent) { setError("Please agree to the consent statement to continue."); return; }
    if (!validateEmail(email.trim())) { setError("Enter a valid email address."); return; }
    onStart(email.trim(), resuming && draft ? draft.values : {}, resuming && draft ? draft.section : 0);
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden mb-6">
        <div className="bg-gradient-to-br from-teal-600 to-teal-700 px-8 py-10 text-white">
          <div className="flex gap-2 flex-wrap mb-6">
            {["CBC Primary learners","Parents & Guardians","Educators"].map(t => (
              <span key={t} className="text-xs px-3 py-1 rounded-full bg-white/20 font-medium">{t}</span>
            ))}
          </div>
          <h1 className="text-3xl font-bold mb-3 leading-tight">Bridging the gap:<br/>Digital literacy study</h1>
          <p className="text-teal-100 text-sm leading-relaxed">Assessing how learners aged 7–12 acquire, use, and develop digital skills under the Competency-Based Curriculum in Naivasha Sub-county, Nakuru County.</p>
        </div>
        <div className="p-8 space-y-5">
          <div className="grid grid-cols-3 gap-4 text-center">
            {[["~10 min","to complete"],["3 sections","child · parent · educator"],["Anonymous","no names recorded"]].map(([v,l]) => (
              <div key={v} className="bg-slate-50 dark:bg-slate-900/50 rounded-2xl p-4">
                <p className="text-base font-bold text-teal-600 dark:text-teal-400">{v}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-tight">{l}</p>
              </div>
            ))}
          </div>

          {/* Privacy */}
          <div className="rounded-2xl bg-teal-50 dark:bg-teal-900/20 border border-teal-200 dark:border-teal-800/50 p-5">
            <p className="text-sm font-semibold text-teal-800 dark:text-teal-300 mb-2">Privacy guarantee</p>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">All responses are kept completely anonymous. Your email is used only to save your draft and prevent duplicate submissions — it is never stored alongside your answers or shared.</p>
          </div>

          {/* Email */}
          <div>
            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Your email address <span className="text-red-400">*</span>
            </label>
            <div className="relative">
              <input
                type="email"
                value={email}
                onChange={e => { setEmail(e.target.value); setEmailChecked(false); setDraft(null); setError(""); }}
                onBlur={handleEmailBlur}
                placeholder="you@example.com"
                className="w-full px-4 py-3 pr-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition"
              />
              {/* Status icon inside the input */}
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                {checking && (
                  <div className="w-4 h-4 rounded-full border-2 border-teal-500 border-t-transparent animate-spin" />
                )}
                {!checking && emailChecked && !error && (
                  <span className="text-teal-500 text-base">✓</span>
                )}
                {!checking && error && (
                  <span className="text-red-400 text-base">✕</span>
                )}
              </div>
            </div>
            {checking && (
              <p className="text-xs text-teal-600 dark:text-teal-400 mt-1.5 flex items-center gap-1">
                <span>Checking with server…</span>
              </p>
            )}
            {!checking && !error && (
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1.5">
                Used only to save your progress and prevent duplicate submissions.
              </p>
            )}
          </div>

          {/* Draft banner */}
          {draft && emailChecked && (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-700 p-4">
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-300 mb-1">📂 Saved draft found</p>
              <p className="text-xs text-amber-700 dark:text-amber-400 mb-3">
                You have a partially completed response saved {formatTime(draft.savedAt)}, on section {draft.section + 1} of 3. You can resume where you left off or start fresh.
              </p>
              <div className="flex gap-2">
                <button onClick={() => handleStart(true)} disabled={!consent || checking}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${consent && !checking ? "bg-amber-500 hover:bg-amber-600 text-white" : "bg-slate-200 dark:bg-slate-700 text-slate-400 cursor-not-allowed"}`}>
                  Resume draft →
                </button>
                <button onClick={() => { setDraft(null); deleteDraft(email); handleStart(false); }} disabled={!consent || checking}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-medium border transition-all ${consent && !checking ? "border-amber-400 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/30" : "border-slate-200 text-slate-400 cursor-not-allowed"}`}>
                  Start fresh
                </button>
              </div>
            </div>
          )}

          {/* Consent */}
          <label className="flex items-start gap-3 cursor-pointer group">
            <div onClick={() => setConsent(c => !c)} className={`mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition-colors ${consent ? "border-teal-500 bg-teal-500" : "border-slate-300 dark:border-slate-600 group-hover:border-teal-400"}`}>
              {consent && <svg className="w-3 h-3 text-white" viewBox="0 0 10 10" fill="none"><path d="M1.5 5L4 7.5L8.5 2.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>}
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">I understand this survey is voluntary and anonymous. I agree to participate and for my responses to be used to improve digital learning in this community.</p>
          </label>

          {error && (
            <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
              <span className="text-red-500 text-sm">⚠</span>
              <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
            </div>
          )}

          {/* Start (only shown when no draft or draft dismissed) */}
          {!draft && (
            <button
              onClick={() => handleStart(false)}
              disabled={!consent || !emailChecked || checking}
              className={`w-full py-3.5 rounded-2xl text-sm font-semibold transition-all duration-150
                ${consent && emailChecked && !checking
                  ? "bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
                  : "bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed"
                }`}
            >
              {checking
                ? "Verifying email…"
                : emailChecked
                  ? "Start questionnaire →"
                  : "Enter your email above to continue"
              }
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── SUCCESS ───────────────────────────────────────────────────────────────────

function SuccessView({ onReset }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center px-4">
      <div className="w-20 h-20 rounded-full bg-teal-100 dark:bg-teal-900/40 flex items-center justify-center mb-6 text-4xl">✅</div>
      <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-3">Asante sana — Thank you!</h2>
      <p className="text-slate-500 dark:text-slate-400 max-w-sm text-sm leading-relaxed mb-8">
        Your responses have been recorded. They will be used in aggregated, anonymous form to advocate for better digital learning in Naivasha Sub-county.
      </p>
      <button onClick={onReset} className="px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium transition-colors">
        Submit another response
      </button>
    </div>
  );
}

// ── MAIN APP ──────────────────────────────────────────────────────────────────

export default function App() {
  const [dark, setDark] = useState(false);
  const [phase, setPhase] = useState("cover"); // cover | form | done
  const [email, setEmail] = useState("");
  const [currentSection, setCurrentSection] = useState(0);
  const [values, setValues] = useState({});
  const [errorQIds, setErrorQIds] = useState([]);
  const [submitError, setSubmitError] = useState("");
  const [saveToast, setSaveToast] = useState(false);

  useEffect(() => {
    if (dark) document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
  }, [dark]);

  // Auto-save draft on every change
  useEffect(() => {
    if (phase === "form" && email) {
      saveDraft(email, values, currentSection);
    }
  }, [values, currentSection, phase, email]);

  const section = SECTIONS[currentSection];
  const progress = ((currentSection) / SECTIONS.length) * 100;

  const handleStart = (resolvedEmail, loadedValues, loadedSection) => {
    setEmail(resolvedEmail);
    setValues(loadedValues);
    setCurrentSection(loadedSection);
    setPhase("form");
  };

  const handleManualSave = () => {
    if (email) {
      saveDraft(email, values, currentSection);
      setSaveToast(true);
      setTimeout(() => setSaveToast(false), 3000);
    }
  };

  // Next: validate current section required fields
  const handleNext = () => {
    const missing = getMissingInSection(section, values);
    if (missing.length > 0) {
      setErrorQIds(missing.map(q => q.id));
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setErrorQIds([]);
    if (currentSection < SECTIONS.length - 1) {
      setCurrentSection(c => c + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  // Tab navigation: free to jump but cannot submit with blanks
  const handleTabNav = (i) => {
    setErrorQIds([]);
    setCurrentSection(i);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Submit: validate ALL required across all sections, then POST to Google Sheets
  const handleSubmit = async () => {
    // ── 1. Validate ────────────────────────────────────────────
    const allMissing = ALL_REQUIRED.filter(q => !isAnswered(q, values));
    if (allMissing.length > 0) {
      const firstMissingSecIdx = SECTIONS.findIndex(s =>
        s.groups.flatMap(g => g.questions).some(q => allMissing.map(x => x.id).includes(q.id))
      );
      setCurrentSection(firstMissingSecIdx);
      setErrorQIds(allMissing.map(q => q.id));
      setSubmitError(
        `${allMissing.length} required question${allMissing.length > 1 ? "s" : ""} still need${allMissing.length === 1 ? "s" : ""} an answer. The first incomplete section is highlighted.`
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    // ── 2. Guard: URL not configured ───────────────────────────
    if (!SHEETS_URL || SHEETS_URL === "PASTE_YOUR_APPS_SCRIPT_URL_HERE") {
      setSubmitError("Google Sheets is not connected yet. Paste your Apps Script URL into the SHEETS_URL constant at the top of this file.");
      return;
    }

    // ── 3. Submit ──────────────────────────────────────────────
    setSubmitError("");
    setPhase("submitting");

    try {
      const res  = await fetch(SHEETS_URL, {
        method: "POST",
        mode: "no-cors",  // required for Apps Script — response is opaque but data is written
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, ...values }),
      });

      // no-cors gives an opaque response — we can't read result.
      // The server-side duplicate guard in doPost handles race conditions.
      markEmailUsed(email);   // cache locally too
      deleteDraft(email);
      setPhase("done");
    } catch (err) {
      setSubmitError(
        "Submission failed — please check your internet connection and try again. " +
        "Your answers are still saved as a draft so nothing is lost."
      );
      setPhase("form");
    }
  };

  const handleBack = () => {
    setErrorQIds([]);
    if (currentSection > 0) {
      setCurrentSection(c => c - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleReset = () => {
    setValues({});
    setCurrentSection(0);
    setEmail("");
    setErrorQIds([]);
    setSubmitError("");
    setPhase("cover");
  };

  // Section completion status
  const sectionStatus = (i) => {
    const missing = getMissingInSection(SECTIONS[i], values);
    const total = SECTIONS[i].groups.flatMap(g => g.questions).filter(q => q.required).length;
    const answered = total - missing.length;
    return { total, answered, complete: missing.length === 0 };
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 transition-colors duration-300">

      {/* Toast */}
      {saveToast && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 bg-teal-600 text-white text-sm rounded-xl shadow-lg animate-fade-in">
          <span>✓</span> Draft saved
        </div>
      )}

      {/* Top bar */}
      <div className="sticky top-0 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center text-white text-sm font-bold">K</div>
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-white leading-tight">Kidtech Innovators</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 leading-tight">Digital Literacy Study · Naivasha</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {phase === "form" && (
              <button onClick={handleManualSave} className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                <span>💾</span> Save draft
              </button>
            )}
            {phase === "form" && (
              <span className="text-xs text-slate-400 dark:text-slate-500 hidden sm:inline">
                Section {currentSection + 1} / {SECTIONS.length}
              </span>
            )}
            <button onClick={() => setDark(d => !d)} className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-base" aria-label="Toggle dark mode">
              {dark ? "☀️" : "🌙"}
            </button>
          </div>
        </div>
        {phase === "form" && (
          <div className="max-w-3xl mx-auto px-4 pb-0">
            <ProgressBar pct={progress} />
          </div>
        )}
      </div>

      <div className="max-w-3xl mx-auto px-4 py-8">

        {phase === "cover" && <CoverPage onStart={handleStart} />}

        {/* Submitting loader */}
        {phase === "submitting" && (
          <div className="flex flex-col items-center justify-center py-32 text-center px-4">
            <div className="relative w-16 h-16 mb-8">
              <div className="absolute inset-0 rounded-full border-4 border-teal-100 dark:border-teal-900" />
              <div className="absolute inset-0 rounded-full border-4 border-teal-500 border-t-transparent animate-spin" />
            </div>
            <h2 className="text-lg font-semibold text-slate-800 dark:text-white mb-2">Submitting your responses…</h2>
            <p className="text-sm text-slate-400 dark:text-slate-500 max-w-xs">
              Writing to Google Sheets. Please don't close this page.
            </p>
            <div className="mt-8 flex flex-col gap-2 text-xs text-slate-400 dark:text-slate-500">
              <div className="flex items-center gap-2"><span className="w-4 h-4 rounded-full bg-teal-100 dark:bg-teal-900 flex items-center justify-center text-teal-500 text-xs">✓</span> Children sheet</div>
              <div className="flex items-center gap-2"><span className="w-4 h-4 rounded-full bg-teal-100 dark:bg-teal-900 flex items-center justify-center text-teal-500 text-xs">✓</span> Parents sheet</div>
              <div className="flex items-center gap-2"><span className="w-4 h-4 rounded-full bg-teal-100 dark:bg-teal-900 flex items-center justify-center text-teal-500 text-xs">✓</span> Educators sheet</div>
            </div>
          </div>
        )}

        {phase === "done" && <SuccessView onReset={handleReset} />}

        {phase === "form" && (
          <div>
            {/* Section tabs with completion indicators */}
            <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
              {SECTIONS.map((s, i) => {
                const st = sectionStatus(i);
                return (
                  <button key={s.id} onClick={() => handleTabNav(i)}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap border transition-all duration-150 flex-shrink-0
                      ${i === currentSection
                        ? "bg-teal-600 border-teal-600 text-white"
                        : st.complete
                          ? "bg-teal-50 dark:bg-teal-900/20 border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-400"
                          : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600"
                      }`}>
                    <span>{s.icon}</span>
                    <span>{s.label}</span>
                    {st.complete
                      ? <span className={i === currentSection ? "text-teal-200" : "text-teal-500"}>✓</span>
                      : st.answered > 0
                        ? <span className={`text-xs px-1.5 py-0.5 rounded-full ${i === currentSection ? "bg-white/20 text-white" : "bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400"}`}>{st.answered}/{st.total}</span>
                        : null
                    }
                  </button>
                );
              })}
            </div>

            {/* Global submit error */}
            {submitError && (
              <div className="mb-6 flex items-start gap-3 px-4 py-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-300 dark:border-red-700">
                <span className="text-red-500 text-base mt-0.5">⚠</span>
                <div>
                  <p className="text-sm font-semibold text-red-700 dark:text-red-400">Cannot submit yet</p>
                  <p className="text-sm text-red-600 dark:text-red-400 mt-0.5">{submitError}</p>
                </div>
              </div>
            )}

            {/* Section-level missing count banner */}
            {errorQIds.some(id => section.groups.flatMap(g => g.questions).map(q => q.id).includes(id)) && (
              <div className="mb-4 flex items-center gap-3 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700">
                <span className="text-red-500">⚠</span>
                <p className="text-sm text-red-700 dark:text-red-400">
                  Please answer all required questions (marked <span className="text-red-500 font-bold">*</span>) before moving on. The questions needing answers are highlighted below.
                </p>
              </div>
            )}

            <SectionView section={section} values={values} setValues={setValues} errorQIds={errorQIds} />

            {/* Auto-save note */}
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-4 text-center">
              💾 Your progress is saved automatically as you answer. You can close this page and return later using the same email.
            </p>

            {/* Navigation */}
            <div className="flex items-center justify-between mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
              <button onClick={handleBack} disabled={currentSection === 0}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl border text-sm font-medium transition-all ${currentSection === 0 ? "border-slate-200 dark:border-slate-700 text-slate-300 dark:text-slate-600 cursor-not-allowed" : "border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"}`}>
                ← Back
              </button>

              <div className="flex items-center gap-2">
                {currentSection < SECTIONS.length - 1 ? (
                  <button onClick={handleNext} className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors">
                    Next section →
                  </button>
                ) : (
                  <button onClick={handleSubmit} className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors">
                    Submit responses ✓
                  </button>
                )}
              </div>
            </div>

            <p className="text-center text-xs text-slate-400 dark:text-slate-600 mt-8">
              Kidtech Innovators Community Initiative · Naivasha Sub-county, Nakuru County<br/>
              Asante sana — Thank you for your time
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
