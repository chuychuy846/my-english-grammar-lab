import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BookOpen, CheckCircle2, Clock, AlertCircle, Sparkles, Compass,
  PenTool, Bot, BookMarked, BarChart3, User, Settings, LogOut,
  ChevronRight, ChevronDown, Search, Filter, Bookmark, Award,
  ArrowRight, RotateCcw, Check, X, Eye, EyeOff, HelpCircle,
  Layers, Target, Flame, Calendar, Edit3, Send, ShieldCheck,
  Menu, Sun, Moon, ExternalLink, FileText, ListChecks, RefreshCw,
  AlertTriangle, Play, Lock, Unlock, Info, Plus, Trash2, Key
} from 'lucide-react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, Cell
} from 'recharts';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged,
  updateProfile
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  collection
} from 'firebase/firestore';

// ============================================================================
// 1. FIREBASE INITIALIZATION & STRICT PATH HELPERS
// ============================================================================
const firebaseConfig = typeof __firebase_config !== 'undefined'
  ? JSON.parse(__firebase_config)
  : {
      apiKey: "demo-api-key",
      authDomain: "demo-project.firebaseapp.com",
      projectId: "demo-project"
    };

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'my-english-grammar-lab';

// ============================================================================
// 2. GEMINI API HELPER WITH EXPONENTIAL BACKOFF
// ============================================================================
async function callGeminiAPI({ userQuery, systemPrompt, customApiKey = "" }) {
  const apiKey = customApiKey.trim() || "";
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;

  const payload = {
    contents: [{ parts: [{ text: userQuery }] }],
    ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {})
  };

  let attempt = 0;
  const maxRetries = 3;

  while (attempt <= maxRetries) {
    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        if (response.status === 429 && attempt < maxRetries) {
          await new Promise(r => setTimeout(r, Math.pow(2, attempt) * 1000));
          attempt++;
          continue;
        }
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `API Error (${response.status})`);
      }

      const result = await response.json();
      const text = result?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error("Phản hồi từ AI trống hoặc không đúng định dạng.");
      return text;
    } catch (err) {
      if (attempt < maxRetries) {
        await new Promise(r => setTimeout(r, Math.pow(2, attempt) * 1000));
        attempt++;
      } else {
        throw err;
      }
    }
  }
}

// ============================================================================
// 3. COMPLETE 20-TOPIC KNOWLEDGE BASE STRICTLY EXTRACTED FROM "Grammar summary.pdf" (167 PAGES)
// ============================================================================
const STAGES_META = [
  {
    id: 1,
    code: "STAGE 1",
    title: "Accuracy",
    viTitle: "Độ chính xác nền tảng (Band 6.0 → 6.5)",
    description: "Kiểm soát lỗi sai cơ bản về chia động từ, thì, mạo từ, danh từ, tham chiếu, giới từ và ranh giới câu.",
    accent: "#5B89B3",
    bgSoft: "bg-[#7FA6C9]/15",
    textAccent: "text-[#4A759E]"
  },
  {
    id: 2,
    code: "STAGE 2",
    title: "Building Grammatical Range",
    viTitle: "Mở rộng độ đa dạng ngữ pháp (Band 6.5)",
    description: "Kết nối mệnh đề logic bằng liên từ, mệnh đề quan hệ, mệnh đề danh từ, câu điều kiện, động từ khuyết thiếu và câu bị động.",
    accent: "#6B9481",
    bgSoft: "bg-[#8AB09E]/15",
    textAccent: "text-[#547C69]"
  },
  {
    id: 3,
    code: "STAGE 3",
    title: "Refinement and Flexibility",
    viTitle: "Tinh chỉnh & Linh hoạt học thuật (Band 6.5 → 7.0+)",
    description: "Cô đọng câu bằng rút gọn mệnh đề, mệnh đề phân từ, so sánh chuẩn logic, cụm danh từ phức, cấu trúc song song và đa dạng cấu trúc tự nhiên.",
    accent: "#8B78B5",
    bgSoft: "bg-[#A594C8]/15",
    textAccent: "text-[#74619E]"
  }
];

const IELTS_TOPICS = [
  "Technology & Education",
  "Public Transport & Urbanisation",
  "Environment & Plastic Waste",
  "Health & Modern Lifestyles",
  "Government Policies & Society",
  "Work, Career & Remote Working",
  "Social Media & Communication"
];

const GRAMMAR_TOPICS = [
  // ===================== STAGE 1: ACCURACY =====================
  {
    id: 1,
    stage: 1,
    code: "01",
    title: "Subject–verb agreement",
    viTitle: "Sự hòa hợp giữa chủ ngữ và động từ",
    pdfPages: "PDF pp. 2–6 (Lý thuyết), pp. 47–50 & 160–167 (Bài tập)",
    errorCategory: "Subject–verb agreement",
    coreHabit: "Find the subject → Check singular/plural → Choose the verb → Self-check → Get feedback → Rewrite.",
    theory: {
      definition: "Sự hòa hợp giữa chủ ngữ và động từ có nghĩa là động từ phải phù hợp với chủ ngữ về số ít (singular), số nhiều (plural) và ngôi.",
      whenToUse: "Áp dụng trong mọi câu tiếng Anh có động từ chia thì (finite verb), đặc biệt quan trọng trong IELTS Writing khi chủ ngữ là cụm danh từ dài có cụm giới từ (of + noun) hoặc mệnh đề quan hệ xen giữa.",
      howToUse: "Quy tắc vàng (PDF p. 3): Phải xác định **chủ ngữ chính (real/main subject)** trước khi chia động từ. Không được chia động từ đại theo danh từ đứng gần nhất. Với cụm `A as well as / along with / together with B`, chia động từ theo **A**.",
      structures: [
        { label: "Singular Subject", formula: "Singular Subject + is / was / has / does / V(s/es)", note: "The government plays / has introduced..." },
        { label: "Plural Subject", formula: "Plural Subject + are / were / have / do / V(bare)", note: "Governments play / have introduced..." },
        { label: "The number of vs. A number of", formula: "The number of + N(plural) + V(singular)  |  A number of + N(plural) + V(plural)", note: "The number = chủ ngữ số ít; A number of = nhiều (số nhiều)." },
        { label: "Indefinite / Distributive Singulars", formula: "Each / Every / Either / Neither + N(singular) + V(singular); Everyone/Everybody + V(singular)", note: "Không dịch thô 'Every' sang tiếng Việt thành số nhiều." },
        { label: "Accompaniment Phrases", formula: "A, as well as / along with / together with B, + V (chia theo A)", note: "Các cụm này chỉ bổ sung thông tin, không làm đổi số của chủ ngữ chính." }
      ],
      examples: [
        { en: "The **government plays** an important role in social development.", vi: "Chính phủ đóng một vai trò quan trọng trong sự phát triển xã hội.", isOriginal: true },
        { en: "The **quality** of educational services **has** improved.", vi: "Chất lượng của các dịch vụ giáo dục đã được cải thiện. (Chủ ngữ chính là quality, không phải services).", isOriginal: true },
        { en: "The **benefits** of using renewable energy **outweigh** the disadvantages.", vi: "Những lợi ích của việc sử dụng năng lượng tái tạo vượt trội hơn những bất lợi. (Chủ ngữ chính là benefits - số nhiều).", isOriginal: true },
        { en: "**Each student has** different learning needs.", vi: "Mỗi học sinh có những nhu cầu học tập khác nhau.", isOriginal: true },
        { en: "The **government**, along with several private organisations, **is** investing in renewable energy.", vi: "Chính phủ, cùng với một số tổ chức tư nhân, đang đầu tư vào năng lượng tái tạo.", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "The number of students have increased.", right: "The number of students has increased.", reason: "Chủ ngữ chính là 'the number' (số ít), không phải 'students'." },
        { wrong: "The effects of air pollution is serious.", right: "The effects of air pollution are serious.", reason: "Chủ ngữ chính là 'effects' (số nhiều), không chia theo 'pollution'." },
        { wrong: "Every employee need appropriate training.", right: "Every employee needs appropriate training.", reason: "'Every + danh từ số ít' luôn đi với động từ chia số ít." }
      ],
      comparison: "Phân biệt **The number of + N(số nhiều) + V(số ít)** (chỉ con số/số lượng thống kê) với **A number of + N(số nhiều) + V(số nhiều)** (mang nghĩa 'nhiều...'). Ví dụ: *The number of students studying online has increased* vs. *A number of students choose to study abroad*.",
      quickNotes: [
        "Luôn gạch chân chủ ngữ chính trước khi viết động từ.",
        "Kiểm tra kỹ các động từ bất quy tắc: is/are, was/were, has/have, does/do.",
        "Cảnh giác với các danh từ số nhiều đứng ngay trước động từ trong cụm 'of + N'."
      ]
    },
    practice: {
      topic: "University education",
      modelSentences: [
        "University education plays an important role in preparing young people for the workplace.",
        "Many students prefer courses that offer practical skills and flexible study options.",
        "The quality of university courses depends on several factors, including teaching methods and facilities.",
        "The number of students studying online has increased significantly in recent years."
      ],
      noticeQuestions: [
        "1. Trong câu 3 ('The quality of university courses depends...'), danh từ nào thực sự quyết định dạng của động từ 'depends'?",
        "2. Trong câu 4 ('The number of students studying online has increased...'), tại sao động từ là 'has' chứ không phải 'have' dù ngay trước nó là 'students'?",
        "3. So sánh câu 1 ('education plays') và câu 2 ('students prefer'): quy luật chia động từ hiện tại đơn là gì?"
      ],
      discoverPrompts: [
        { label: "A singular subject usually takes a ________ verb.", placeholder: "singular..." },
        { label: "When other nouns come between the subject and the verb, I should first ________.", placeholder: "find the main subject..." }
      ],
      discoverCheckRule: "Singular subject → singular verb | Plural subject → plural verb. Khi chủ ngữ có nhiều danh từ, hãy tìm **main subject**, không nhìn vào danh từ đứng gần động từ. Ví dụ: *The quality of online courses is important* (quality = main subject).",
      recallItems: [
        { id: "r1", type: "mcq", question: "The benefits of university education (is / are) widely recognised.", options: ["is", "are"], answer: "are", explanation: "Chủ ngữ chính là 'benefits' (số nhiều)." },
        { id: "r2", type: "mcq", question: "The number of international students (has / have) risen sharply.", options: ["has", "have"], answer: "has", explanation: "'The number of' luôn chia động từ số ít theo 'the number'." },
        { id: "r3", type: "mcq", question: "Every employee in these companies (need / needs) digital skills.", options: ["need", "needs"], answer: "needs", explanation: "'Every + singular noun' đi với động từ số ít." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "fill", prompt: "The university library ________ (provide) students with useful study resources every day.", answer: "provides", hint: "Main subject: 'The university library' (số ít)." },
        { id: "g2", band: "6.0", type: "fill", prompt: "Many students ________ (prefer) courses that include practical activities.", answer: "prefer", hint: "Main subject: 'Many students' (số nhiều)." },
        { id: "g3", band: "6.0", type: "fill", prompt: "The number of students studying online ________ (increase) rapidly in recent years.", answer: "has increased", hint: "Main subject: 'The number' (số ít) + 'in recent years' (Present Perfect)." },
        { id: "g4", band: "6.5", type: "construction", prompt: "Xây dựng câu hoàn chỉnh (Band 6.5): The quality of public services / affect / people's quality of life.", sampleAnswer: "The quality of public services affects people's quality of life.", hint: "Chủ ngữ chính là 'quality' (số ít)." },
        { id: "g5", band: "6.5", type: "construction", prompt: "Xây dựng câu hoàn chỉnh (Band 6.5): The effects of air pollution / be / particularly serious in large cities.", sampleAnswer: "The effects of air pollution are particularly serious in large cities.", hint: "Chủ ngữ chính là 'effects' (số nhiều)." },
        { id: "g6", band: "6.5", type: "mcq", prompt: "Chọn đáp án đúng (Band 6.5): A number of young people ________ to study abroad each year.", options: ["choose", "chooses", "is choosing"], answer: "choose", explanation: "'A number of + N(số nhiều)' đi với động từ số nhiều." },
        { id: "g7", band: "6.5", type: "correction", prompt: "Sửa lỗi sai (Band 6.5): The government, along with several private organisations, are investing in renewable energy.", answer: "The government, along with several private organisations, is investing in renewable energy.", hint: "Với 'along with', chia động từ theo chủ ngữ đầu tiên ('The government')." },
        { id: "g8", band: "7.0", type: "construction", prompt: "Xây dựng câu hoàn chỉnh (Band 7.0): The increasing cost of university education / place / financial pressure on many families.", sampleAnswer: "The increasing cost of university education places financial pressure on many families.", hint: "Chủ ngữ chính là 'cost' (số ít), không phải 'education'." },
        { id: "g9", band: "7.0", type: "construction", prompt: "Xây dựng câu hoàn chỉnh (Band 7.0): The benefits of studying at a university with modern facilities / not always / outweigh / the additional costs.", sampleAnswer: "The benefits of studying at a university with modern facilities do not always outweigh the additional costs.", hint: "Chủ ngữ chính là 'benefits' (số nhiều)." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Xây dựng câu hoàn chỉnh (Band 7.0): A number of factors, including the quality of teaching and employment opportunities, / influence / students' choice of university.", sampleAnswer: "A number of factors, including the quality of teaching and employment opportunities, influence students' choice of university.", hint: "'A number of factors' là số nhiều." }
      ],
      independentPrompt: "Write 5–7 connected sentences about: 'What makes a university education valuable to students?' Try to use: a clear singular subject, a plural subject, a longer subject with 'of + noun', and 'the number of' or 'a number of'.",
      checklist: [
        "Tôi đã xác định main subject của mỗi câu.",
        "Tôi đã kiểm tra subject là singular hay plural.",
        "Tôi không chọn động từ chỉ vì danh từ đứng gần động từ nhất.",
        "Tôi đã kiểm tra cẩn thận các long subjects và cụm the number of / a number of."
      ]
    }
  },

  // ===================== TOPIC 2 =====================
  {
    id: 2,
    stage: 1,
    code: "02",
    title: "Verb tenses and consistency",
    viTitle: "Thì của động từ và tính nhất quán về thì",
    pdfPages: "PDF pp. 6–15 (Lý thuyết), pp. 50–53 (Bài tập)",
    errorCategory: "Verb tenses",
    coreHabit: "Think about the time → Choose the tense → Check the verb form → Check consistency → Self-correct → Rewrite.",
    theory: {
      definition: "Thì của động từ cho biết một hành động hoặc tình trạng xảy ra vào thời điểm nào và có mối liên hệ gì với các mốc thời gian khác. Tính nhất quán về thì (Tense consistency) là sử dụng thì hợp lý trong câu/đoạn văn theo đúng mốc thời gian muốn diễn đạt.",
      whenToUse: "Trước khi chọn thì, luôn tự hỏi: 'Hành động này xảy ra khi nào và có liên hệ với hiện tại không?' (PDF p. 7). Tính nhất quán về thì KHÔNG có nghĩa là chỉ dùng 1 thì duy nhất cả đoạn, mà chỉ đổi thì khi mốc thời gian hoặc ý nghĩa thay đổi hợp lý.",
      howToUse: "Tài liệu tập trung vào 5 thì cốt lõi trong IELTS Writing (PDF pp. 8–13): Present Simple, Present Continuous, Present Perfect, Past Simple, và Future Simple (will).",
      structures: [
        { label: "Present Simple", formula: "S + V(s/es)  |  S + do/does not + V", note: "Sự thật hiển nhiên, tình trạng chung ổn định, thói quen." },
        { label: "Present Continuous", formula: "S + am/is/are + V-ing", note: "Hành động đang diễn ra, tình trạng tạm thời hoặc xu hướng đang thay đổi hiện nay." },
        { label: "Present Perfect", formula: "S + have/has + V3", note: "Hành động/thay đổi bắt đầu trong quá khứ và còn liên quan/kéo dài đến hiện tại (KHÔNG đi với mốc quá khứ đã kết thúc)." },
        { label: "Past Simple", formula: "S + Ved/V2  |  S + did not + V", note: "Hành động đã xảy ra và kết thúc hoàn toàn trong quá khứ (in 2015, in the past...)." },
        { label: "Future Simple", formula: "S + will + V(bare)", note: "Dự đoán, kỳ vọng hoặc hệ quả có thể xảy ra trong tương lai." }
      ],
      examples: [
        { en: "Technology **plays** an important role in modern communication.", vi: "Công nghệ đóng vai trò quan trọng trong giao tiếp hiện đại. (Sự thật chung - Present Simple).", isOriginal: true },
        { en: "The demand for online education **is increasing**.", vi: "Nhu cầu giáo dục trực tuyến đang gia tăng. (Xu hướng đang thay đổi - Present Continuous).", isOriginal: true },
        { en: "Since the early 2000s, smartphones **have changed** the way people communicate.", vi: "Từ đầu những năm 2000, điện thoại thông minh đã thay đổi cách con người giao tiếp. (Liên hệ hiện tại - Present Perfect).", isOriginal: true },
        { en: "The government **introduced** the policy in 2015.", vi: "Chính phủ đã ban hành chính sách này vào năm 2015. (Đã kết thúc trong quá khứ - Past Simple).", isOriginal: true },
        { en: "Greater investment in education **will create** more employment opportunities.", vi: "Đầu tư nhiều hơn vào giáo dục sẽ tạo ra nhiều cơ hội việc làm hơn. (Dự đoán tương lai).", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "The number of students has increased in 2010.", right: "The number of students increased in 2010.", reason: "Không dùng Present Perfect với một mốc thời gian quá khứ cụ thể đã kết thúc ('in 2010')." },
        { wrong: "The government introduced a new policy in 2020, and it reduces air pollution significantly.", right: "The government introduced a new policy in 2020, and it reduced air pollution significantly.", reason: "Đổi thì vô lý từ quá khứ ('introduced') sang hiện tại ('reduces') khi mô tả cùng sự kiện quá khứ." },
        { wrong: "The government introduces the policy in 2020.", right: "The government introduced the policy in 2020.", reason: "Dùng thì hiện tại đơn cho sự kiện đã kết thúc trong quá khứ." }
      ],
      comparison: "Phân biệt **Present Perfect** (*The population has increased significantly* - không có mốc quá khứ kết thúc, nhấn mạnh kết quả hiện tại) vs. **Past Simple** (*The population increased between 2000 and 2010* - có mốc quá khứ đã kết thúc). Ngoài ra phân biệt **Present Continuous** (*is increasing* - đang thay đổi) vs. **Present Simple** (*is high* - tình trạng ổn định).",
      quickNotes: [
        "Đổi thì hợp lý khi mốc thời gian đổi: 'Governments play (hiện tại) an important role... For example, the government introduced (2015) several policies.'",
        "Tránh máy móc chọn thì chỉ dựa vào 1 từ khóa; hãy xét toàn bộ dòng thời gian của câu."
      ]
    },
    practice: {
      topic: "Changes in technology and communication",
      modelSentences: [
        "Technology plays an important role in modern communication.",
        "In the past, people relied more heavily on letters and landline phones.",
        "Since the early 2000s, smartphones have changed the way people communicate.",
        "Today, many people use messaging apps to stay in contact with others."
      ],
      noticeQuestions: [
        "1. Gạch chân các động từ chính trong 4 câu trên. Câu nào diễn tả một sự việc đã kết thúc hoàn toàn trong quá khứ?",
        "2. Câu 3 sử dụng thì gì ('have changed') và cụm từ thời gian nào giúp em nhận ra mối liên hệ với hiện tại?",
        "3. Tại sao tác giả lại chuyển từ Present Simple (câu 1) → Past Simple (câu 2) → Present Perfect (câu 3) → Present Simple (câu 4)?"
      ],
      discoverPrompts: [
        { label: "I use past simple when ________.", placeholder: "an action happened and finished in the past..." },
        { label: "I use present perfect when ________.", placeholder: "a past action/change is connected to the present..." }
      ],
      discoverCheckRule: "Present simple → general facts/current situations | Past simple → finished past events | Present perfect → past actions/changes connected to the present. Luôn tự hỏi: 'When does this happen?' và 'Is it connected to now?'",
      recallItems: [
        { id: "r1", type: "mcq", question: "Chọn thì phù hợp cho tình huống: 'a policy introduced in 2020'", options: ["Past simple", "Present perfect", "Present simple"], answer: "Past simple", explanation: "Mốc thời gian 2020 đã kết thúc hoàn toàn." },
        { id: "r2", type: "mcq", question: "Chọn thì phù hợp: 'a change that has happened over the last 20 years'", options: ["Past simple", "Present perfect", "Future simple"], answer: "Present perfect", explanation: "Sự thay đổi kéo dài từ quá khứ đến hiện tại." },
        { id: "r3", type: "mcq", question: "The government (has launched / launched) the programme in 2018.", options: ["has launched", "launched"], answer: "launched", explanation: "Có mốc thời gian cụ thể trong quá khứ 'in 2018'." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "fill", prompt: "Online learning ________ (become) increasingly popular in recent years.", answer: "has become", hint: "'in recent years' chỉ sự thay đổi kéo dài đến hiện tại." },
        { id: "g2", band: "6.0", type: "fill", prompt: "The university ________ (introduce) its first online course in 2018.", answer: "introduced", hint: "Mốc thời gian 'in 2018' đã kết thúc." },
        { id: "g3", band: "6.0", type: "fill", prompt: "Many universities ________ (offer) flexible online courses today.", answer: "offer", hint: "Tình trạng chung ở hiện tại." },
        { id: "g4", band: "6.5", type: "construction", prompt: "Xây dựng câu (Band 6.5): Public attitudes towards recycling / change / significantly / over the past decade.", sampleAnswer: "Public attitudes towards recycling have changed significantly over the past decade.", hint: "'over the past decade' → Present Perfect." },
        { id: "g5", band: "6.5", type: "construction", prompt: "Xây dựng câu (Band 6.5): People / use / letters more frequently in the past.", sampleAnswer: "People used letters more frequently in the past.", hint: "'in the past' → Past Simple." },
        { id: "g6", band: "6.5", type: "correction", prompt: "Sửa lỗi nhất quán thì (Band 6.5): The government introduced a new environmental policy in 2020, and it reduces air pollution.", answer: "The government introduced a new environmental policy in 2020, and it reduced air pollution.", hint: "Cả hai hành động đều thuộc sự kiện năm 2020." },
        { id: "g7", band: "6.5", type: "fill", prompt: "The use of smartphones ________ (increase) rapidly since 2010.", answer: "has increased", hint: "'since 2010' nối quá khứ với hiện tại." },
        { id: "g8", band: "7.0", type: "construction", prompt: "Xây dựng câu (Band 7.0): Since online learning became more accessible, many universities / offer / more flexible courses.", sampleAnswer: "Since online learning became more accessible, many universities have offered more flexible courses.", hint: "Mệnh đề sau 'Since' chia quá khứ đơn, mệnh đề chính chia hiện tại hoàn thành." },
        { id: "g9", band: "7.0", type: "construction", prompt: "Xây dựng câu (Band 7.0): Over the past few decades, the way people communicate / change / considerably, but face-to-face interaction / remain / important.", sampleAnswer: "Over the past few decades, the way people communicate has changed considerably, but face-to-face interaction remains important.", hint: "Vế 1 là thay đổi từ quá khứ đến nay; vế 2 là sự thật hiện tại." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Xây dựng câu (Band 7.0): When the new transport system / open / in 2019, few people / use / it; however, its popularity / increase / considerably since then.", sampleAnswer: "When the new transport system opened in 2019, few people used it; however, its popularity has increased considerably since then.", hint: "2 động từ đầu ở năm 2019 (Past Simple), động từ cuối có 'since then' (Present Perfect)." }
      ],
      independentPrompt: "Write 5–7 connected sentences about how technology, education, or transport has changed over time. Include at least one general/current situation, one finished past event, and one past change connected to the present.",
      checklist: [
        "Tôi đã tự hỏi 'When does this happen?' trước khi chọn thì.",
        "Tôi không dùng Present Perfect với mốc thời gian quá khứ đã kết thúc (in 2019, in 2020...).",
        "Tôi không thay đổi thì vô cớ trong cùng một chuỗi ý.",
        "Tôi có thể giải thích lý do chọn thì cho từng động từ."
      ]
    }
  },

  // ===================== TOPIC 3 =====================
  {
    id: 3,
    stage: 1,
    code: "03",
    title: "Articles",
    viTitle: "Mạo từ: a/an, the, zero article (Ø)",
    pdfPages: "PDF pp. 15–16 (Lý thuyết), pp. 53–57 (Bài tập)",
    errorCategory: "Articles",
    coreHabit: "Check the noun → Singular/plural/uncountable → Specific/general → Choose the article → Self-check → Rewrite.",
    theory: {
      definition: "Mạo từ (a/an, the, hoặc không dùng mạo từ Ø) đứng trước danh từ để xác định danh từ đó là một đối tượng chưa xác định, một đối tượng cụ thể mà người đọc nhận diện được, hay đang nói khái quát chung.",
      whenToUse: "Trước mọi danh từ trong tiếng Anh, hãy kiểm tra 2 bước (PDF p. 54): (1) Danh từ đó là số ít đếm được, số nhiều, hay không đếm được? (2) Nó mang nghĩa cụ thể (specific) hay nói chung (general)?",
      howToUse: "Dùng **a/an** cho 1 danh từ đếm được số ít chưa xác định (chọn a/an theo **âm thanh phát âm**, không phải chữ cái viết). Dùng **the** khi người đọc/nghe xác định được chính xác đối tượng nào (có thể đi với số ít, số nhiều và không đếm được). Dùng **Ø (Zero article)** khi nói chung với danh từ số nhiều hoặc không đếm được.",
      structures: [
        { label: "a / an", formula: "a + consonant sound + N(singular countable)  |  an + vowel sound + N(singular countable)", note: "a university (/j/), an hour (/aʊ/), an important issue." },
        { label: "the (Specific)", formula: "the + N (singular / plural / uncountable) đã xác định", note: "The hospital in my neighbourhood is overcrowded." },
        { label: "Zero Article (Ø)", formula: "Ø + N(plural) hoặc Ø + N(uncountable) khi nói chung", note: "Ø Hospitals provide essential services. / Ø Education is important." }
      ],
      examples: [
        { en: "The government should build **a hospital**.", vi: "Chính phủ nên xây dựng một bệnh viện (bất kỳ, chưa xác định).", isOriginal: true },
        { en: "**The hospital** in my neighbourhood is overcrowded.", vi: "Bệnh viện ở khu phố của tôi đang quá tải (đã xác định nhờ cụm 'in my neighbourhood').", isOriginal: true },
        { en: "**Ø Hospitals** provide essential services.", vi: "Các bệnh viện nói chung cung cấp những dịch vụ thiết yếu.", isOriginal: true },
        { en: "**Ø Education** is important for society.", vi: "Giáo dục (nói chung) rất quan trọng đối với xã hội.", isOriginal: true },
        { en: "Many students want to study at **a university** abroad.", vi: "Nhiều sinh viên muốn học tại một trường đại học ở nước ngoài (university bắt đầu bằng phụ âm /j/ nên dùng 'a').", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "Government should build hospital.", right: "The government should build a hospital.", reason: "Danh từ đếm được số ít ('hospital') không thể đứng một mình mà thiếu mạo từ." },
        { wrong: "The education is important.", right: "Education is important.", reason: "Không dùng 'the' khi nói về danh từ không đếm được ('education') theo nghĩa chung." },
        { wrong: "an university / a hour", right: "a university / an hour", reason: "Chọn a/an dựa vào âm thanh (pronunciation), không dựa vào mặt chữ (spelling)." }
      ],
      comparison: "Đừng nhầm lẫn rằng 'the' chỉ đi với số ít! Theo PDF p. 16, **the** có thể đi với cả 3 loại danh từ khi xác định: *the hospital* (số ít), *the hospitals* (số nhiều), *the education system* (không đếm được). Ngoài ra, có cụm bổ nghĩa phía sau chưa chắc đã dùng *the* nếu vẫn nói chung: *information about university admissions* vs. *the information provided by the university*.",
      quickNotes: [
        "Danh từ đếm được số ít hầu như không bao giờ đứng trơ trọi một mình.",
        "Luôn đọc thành tiếng âm đầu tiên của từ đứng sau a/an để kiểm tra nguyên âm/phụ âm."
      ]
    },
    practice: {
      topic: "Education and universities",
      modelSentences: [
        "Many students want to study at a university abroad.",
        "The university they choose can have a major influence on their future.",
        "Universities provide students with opportunities to develop new skills.",
        "Education is essential for personal and professional development."
      ],
      noticeQuestions: [
        "1. Tại sao câu 1 dùng 'a university' nhưng câu 2 lại chuyển thành 'The university'?",
        "2. Trong câu 3 ('Universities provide...') và câu 4 ('Education is...'), tại sao không có mạo từ trước 'Universities' và 'Education'?",
        "3. Tại sao trước 'university' lại dùng 'a' chứ không phải 'an' dù chữ cái đầu là 'u'?"
      ],
      discoverPrompts: [
        { label: "I use a/an when ________.", placeholder: "referring to one non-specific singular countable noun..." },
        { label: "I choose a/an based on the ________ of the following word, not simply its spelling.", placeholder: "sound / pronunciation..." }
      ],
      discoverCheckRule: "a/an → one non-specific singular countable noun (chọn theo âm thanh: a university, an hour) | the → specific noun that the reader can identify | Ø → general plural or uncountable nouns.",
      recallItems: [
        { id: "r1", type: "mcq", question: "Chọn mạo từ đúng: ________ education is essential for economic growth.", options: ["Ø (No article)", "The", "An"], answer: "Ø (No article)", explanation: "Education là danh từ không đếm được đang nói nghĩa chung." },
        { id: "r2", type: "mcq", question: "Chọn mạo từ đúng: ________ university in my city offers scholarships.", options: ["The", "A", "Ø"], answer: "The", explanation: "Đã xác định cụ thể là trường đại học ở thành phố của tôi." },
        { id: "r3", type: "mcq", question: "Chọn dạng đúng: Waiting for ________ hour in traffic is exhausting.", options: ["an", "a", "Ø"], answer: "an", explanation: "'hour' phát âm bắt đầu bằng nguyên âm /aʊ/." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Viết câu hoàn chỉnh thêm mạo từ đúng (Band 6.0): Government / should build / hospital / in rural area.", sampleAnswer: "The government should build a hospital in a rural area.", hint: "'hospital' và 'rural area' là danh từ đếm được số ít chưa xác định." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Viết câu hoàn chỉnh (Band 6.0): Education / play / important role / in society.", sampleAnswer: "Education plays an important role in society.", hint: "'Education' nói chung (Ø), 'important role' số ít bắt đầu bằng nguyên âm (an)." },
        { id: "g3", band: "6.0", type: "construction", prompt: "Viết câu hoàn chỉnh (Band 6.0): University / in my city / offer / wide range of courses.", sampleAnswer: "The university in my city offers a wide range of courses.", hint: "'University in my city' đã xác định (The); 'a wide range of' là cụm cố định." },
        { id: "g4", band: "6.5", type: "mcq", prompt: "Chọn câu sử dụng mạo từ chính xác (Band 6.5):", options: ["The hospitals provide essential services for public.", "Hospitals provide essential services for the public.", "A hospitals provide essential services."], answer: "Hospitals provide essential services for the public.", explanation: "Hospitals nói chung dùng Ø; 'the public' là cụm danh từ xác định." },
        { id: "g5", band: "6.5", type: "correction", prompt: "Sửa lỗi mạo từ (Band 6.5): Studying at an university abroad can be a valuable experience.", answer: "Studying at a university abroad can be a valuable experience.", hint: "Chú ý âm đầu của 'university'." },
        { id: "g6", band: "6.5", type: "fill", prompt: "The government introduced a new policy yesterday. ________ policy aims to reduce air pollution.", answer: "The", hint: "Danh từ 'policy' đã được nhắc ở câu trước nên giờ đã xác định." },
        { id: "g7", band: "6.5", type: "correction", prompt: "Sửa lỗi mạo từ (Band 6.5): The technology has changed the way students access the information.", answer: "Technology has changed the way students access information.", hint: "'Technology' và 'information' ở đây đều nói nghĩa chung." },
        { id: "g8", band: "7.0", type: "mcq", prompt: "Chọn phương án tự nhiên nhất (Band 7.0): Students often struggle to evaluate ________ provided by unverified websites.", options: ["the information", "an information", "informations"], answer: "the information", explanation: "Information là danh từ không đếm được, và ở đây đã được xác định cụ thể bởi 'provided by unverified websites'." },
        { id: "g9", band: "7.0", type: "correction", prompt: "Sửa lỗi mạo từ (Band 7.0): Access to reliable information about the university admissions is crucial.", answer: "Access to reliable information about university admissions is crucial.", hint: "'university admissions' ở đây là danh từ số nhiều nói chung." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 1 câu (Band 7.0) dùng cả Ø (cho danh từ không đếm được nói chung) và 'the' (cho 1 danh từ cụ thể được xác định bởi cụm giới từ).", sampleAnswer: "Education is vital, and the quality of teaching in rural schools needs improvement.", hint: "Ví dụ: Education (Ø) ... the quality of teaching in rural schools (specific)." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'Healthcare or Education in your country'. Try to naturally use: at least one a/an + singular countable noun, one 'the' + specific noun, and one Ø + plural or uncountable noun.",
      checklist: [
        "Nếu danh từ là số ít đếm được, tôi đã dùng a/an/the chưa?",
        "Nếu dùng 'the', người đọc có xác định chính xác tôi đang nói tới cái gì không?",
        "Nếu nói về danh từ số nhiều hoặc không đếm được nói chung, tôi đã bỏ 'the' (Ø) chưa?",
        "Tôi đã chọn a/an dựa trên âm thanh (sound) chưa?"
      ]
    }
  },

  // ===================== TOPIC 4 =====================
  {
    id: 4,
    stage: 1,
    code: "04",
    title: "Countable & uncountable nouns",
    viTitle: "Danh từ đếm được và không đếm được",
    pdfPages: "PDF pp. 17–18 (Lý thuyết), pp. 57–61 (Bài tập)",
    errorCategory: "Countable/uncountable",
    coreHabit: "Identify the noun → Countable or uncountable? → Singular or plural? → Choose the correct determiner/quantity word → Self-check → Rewrite.",
    theory: {
      definition: "Countable nouns là những danh từ có thể đếm được bằng số (one student, two students) và có cả dạng số ít lẫn số nhiều. Uncountable nouns là những danh từ không thể đếm từng đơn vị riêng lẻ và thường không có dạng số nhiều -s.",
      whenToUse: "Áp dụng mỗi khi sử dụng danh từ và từ chỉ lượng (many, much, few, little, a number of, an amount of) trong IELTS Writing, đặc biệt với nhóm danh từ 'bẫy' thường gặp trong IELTS.",
      howToUse: "Tự kiểm tra: 'Tôi có thể nói one ___, two ___ không?' Nếu có → Countable (dùng many/few). Nếu không → Uncountable (dùng much/little, chia động từ số ít, và dùng đơn vị đếm như **a piece of / a type of / an item of** khi cần).",
      structures: [
        { label: "Countable Plural", formula: "many / few / a number of + N(plural) + V(plural)", note: "many problems, few students" },
        { label: "Uncountable", formula: "much / little / an amount of + N(uncountable) + V(singular)", note: "much information, little progress. KHÔNG thêm -s!" },
        { label: "Unit Counters", formula: "a piece of / two pieces of / a type of / an item of + N(uncountable)", note: "two pieces of advice, three pieces of information, two items of equipment" }
      ],
      examples: [
        { en: "**Many students** study abroad every year.", vi: "Nhiều sinh viên đi du học mỗi năm.", isOriginal: true },
        { en: "Studying overseas requires **a lot of money** and **much preparation**.", vi: "Du học đòi hỏi nhiều tiền bạc và sự chuẩn bị.", isOriginal: true },
        { en: "Students need **reliable information** and **two pieces of advice** before choosing a course.", vi: "Sinh viên cần thông tin đáng tin cậy và hai lời khuyên trước khi chọn khóa học.", isOriginal: true },
        { en: "The university purchased **two items of equipment** for the laboratory.", vi: "Trường đại học đã mua hai thiết bị cho phòng thí nghiệm.", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "informations / advices / researches / equipments", right: "information / advice / research / equipment", reason: "Đây là nhóm danh từ không đếm được kinh điển trong IELTS, tuyệt đối không thêm -s." },
        { wrong: "Students need many information about universities.", right: "Students need much / a lot of information about universities.", reason: "'many' chỉ dùng cho danh từ đếm được số nhiều; 'information' là không đếm được." },
        { wrong: "Information are easy to find online.", right: "Information is easy to find online.", reason: "Danh từ không đếm được luôn đi với động từ chia số ít." }
      ],
      comparison: "Lưu ý ngoại lệ nâng cao (PDF p. 18): Một số danh từ có thể vừa đếm được vừa không đếm được tùy nghĩa. Ví dụ: **Time** mang nghĩa *thời gian* thì không đếm được (*much time*), nhưng mang nghĩa *số lần* thì đếm được (*two times, many times*). Tương tự với **experience** (kinh nghiệm nói chung vs. một trải nghiệm cụ thể).",
      quickNotes: [
        "Danh sách vàng cần thuộc lòng (Uncountable): information, advice, research, progress, equipment, accommodation, employment, money, knowledge.",
        "Đừng dịch máy móc từ tiếng Việt ('những thông tin', 'nhiều lời khuyên') sang số nhiều tiếng Anh."
      ]
    },
    practice: {
      topic: "Education and student life",
      modelSentences: [
        "Many students choose to study abroad every year.",
        "However, studying overseas requires a lot of money.",
        "Students also need reliable information about universities and courses.",
        "Some universities provide useful advice for international students."
      ],
      noticeQuestions: [
        "1. Phân loại các danh từ sau trong 4 câu trên thành C (Countable) hoặc U (Uncountable): students, money, information, universities, advice.",
        "2. Tại sao 'students' và 'universities' có đuôi -s/-es còn 'information' và 'advice' thì không?",
        "3. Từ chỉ số lượng 'Many' đi với loại danh từ nào trong câu 1?"
      ],
      discoverPrompts: [
        { label: "I use many/few with ________ nouns.", placeholder: "countable plural..." },
        { label: "When I need to count an uncountable noun like advice, I use ________.", placeholder: "a piece of / two pieces of..." }
      ],
      discoverCheckRule: "Countable → có singular + plural, đi với many/few. Uncountable → không có plural -s, chia động từ số ít, đi với much/little. Muốn đếm dùng: a piece of / a type of / an item of.",
      recallItems: [
        { id: "r1", type: "mcq", question: "Chọn từ chỉ lượng đúng: ________ progress has been made in reducing pollution.", options: ["Little", "Few", "Many"], answer: "Little", explanation: "'progress' là danh từ không đếm được nên dùng 'Little'." },
        { id: "r2", type: "mcq", question: "Chọn dạng đúng: The professor gave me ________.", options: ["two pieces of advice", "two advices", "many advice"], answer: "two pieces of advice", explanation: "'advice' không đếm được, phải mượn đơn vị 'pieces of'." },
        { id: "r3", type: "mcq", question: "Chọn dạng đúng: Recent ________ shows that sleep affects memory.", options: ["research", "researches", "a research"], answer: "research", explanation: "'research' khi nói chung là danh từ không đếm được và chia động từ số ít." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Viết câu hoàn chỉnh (Band 6.0): schools / provide / students / useful information", sampleAnswer: "Schools provide students with useful information.", hint: "'information' không thêm -s." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Viết câu hoàn chỉnh (Band 6.0): students / need / good advice / before choosing a university", sampleAnswer: "Students need good advice before choosing a university.", hint: "'advice' không dùng 'a' và không thêm -s." },
        { id: "g3", band: "6.5", type: "fill", prompt: "Many students have ________ (few / little) money to spend on accommodation.", answer: "little", hint: "'money' là danh từ không đếm được." },
        { id: "g4", band: "6.5", type: "correction", prompt: "Sửa lỗi danh từ (Band 6.5): Universities conduct many researches to improve education.", answer: "Universities conduct much research (or a lot of research) to improve education.", hint: "'research' là uncountable noun." },
        { id: "g5", band: "6.5", type: "correction", prompt: "Sửa lỗi danh từ (Band 6.5): Modern hospitals need expensive equipments.", answer: "Modern hospitals need expensive equipment.", hint: "'equipment' không có dạng số nhiều." },
        { id: "g6", band: "6.5", type: "mcq", prompt: "Chọn đáp án đúng (Band 6.5): Finding affordable ________ is difficult in major cities.", options: ["accommodation", "accommodations", "an accommodation"], answer: "accommodation", explanation: "'accommodation' (chỗ ở) trong tiếng Anh-Anh/IELTS là danh từ không đếm được." },
        { id: "g7", band: "7.0", type: "construction", prompt: "Viết câu (Band 7.0) so sánh lượng thông tin (information) trên mạng với số lượng nguồn đáng tin cậy (reliable sources).", sampleAnswer: "Although there is a huge amount of information online, there are relatively few reliable sources.", hint: "Dùng 'amount of / much' cho information, và 'number of / few' cho reliable sources." },
        { id: "g8", band: "7.0", type: "correction", prompt: "Sửa lỗi (Band 7.0): Students make poor decisions when they receive too many information and not enough advices.", answer: "Students make poor decisions when they receive too much information and not enough advice.", hint: "Cả 'information' và 'advice' đều không đếm được." },
        { id: "g9", band: "7.0", type: "construction", prompt: "Viết câu (Band 7.0) sử dụng cụm 'a type of' hoặc 'a piece of' với một danh từ không đếm được.", sampleAnswer: "Career counselling is a valuable type of advice that schools should offer.", hint: "Ví dụ: a piece of advice / a type of research / an item of equipment." },
        { id: "g10", band: "7.0", type: "mcq", prompt: "Phân biệt nghĩa của 'time' (Band 7.0): Students who revise their essays several ________ usually make ________ mistakes.", options: ["times / fewer", "time / less", "times / less"], answer: "times / fewer", explanation: "'times' nghĩa là 'số lần' (đếm được); 'mistakes' đếm được nên dùng 'fewer'." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'Studying abroad or Online learning'. Naturally use at least 2 plural countable nouns, 2 uncountable nouns (e.g., information, advice, money, research), and appropriate quantity words.",
      checklist: [
        "Tôi có vô tình thêm -s vào information, advice, research, equipment, accommodation không?",
        "Tôi đã dùng many/few với danh từ đếm được số nhiều và much/little với danh từ không đếm được chưa?",
        "Tôi đã chia động từ số ít cho các danh từ không đếm được chưa?"
      ]
    }
  },

  // ===================== TOPIC 5 =====================
  {
    id: 5,
    stage: 1,
    code: "05",
    title: "Pronouns and referencing",
    viTitle: "Đại từ và cách tham chiếu",
    pdfPages: "PDF pp. 18–19 (Lý thuyết), pp. 61–64 (Bài tập)",
    errorCategory: "Pronouns",
    coreHabit: "Choose a reference word → Identify what it refers to → Check clarity → Check grammatical agreement → Self-correct → Rewrite.",
    theory: {
      definition: "Đại từ và từ tham chiếu (it, they, this, these, who, which, that) được dùng để tránh lặp lại danh từ nhiều lần và giúp kết nối các ý tưởng trong câu/đoạn văn một cách mạch lạc.",
      whenToUse: "Dùng khi muốn nhắc lại một danh từ hoặc một ý vừa nêu ở trước, NHƯNG chỉ dùng khi người đọc có thể nhận diện ngay lập tức từ đó đang thay thế cho cái gì.",
      howToUse: "Theo PDF pp. 18–19: Dùng **it/they** để thay thế trực tiếp cho danh từ (đảm bảo hòa hợp số ít/số nhiều). Dùng **this/these** (hoặc **this + danh từ tóm tắt** như *this problem, this situation*) để tham chiếu đến cả một ý tưởng hoặc tình huống trước đó. Dùng **who/which/that** để nối danh từ với thông tin bổ sung.",
      structures: [
        { label: "it / they", formula: "Singular Noun → it  |  Plural Noun → they / them / their", note: "Online learning is convenient. It allows students..." },
        { label: "this / these (+ Summary Noun)", formula: "Previous Idea/Situation → This (+ problem / trend / situation) + V", note: "Thêm danh từ tóm tắt sau 'This' giúp tránh mơ hồ tuyệt đối!" },
        { label: "Relative Referencing", formula: "Noun + who / which / that + V", note: "Students who study regularly often perform better." }
      ],
      examples: [
        { en: "Online learning is convenient. **It** allows students to study anywhere.", vi: "Học trực tuyến rất tiện lợi. Nó cho phép sinh viên học ở bất cứ đâu. (it = online learning).", isOriginal: true },
        { en: "Many people work long hours. **This** can affect their health.", vi: "Nhiều người làm việc nhiều giờ. Điều này có thể ảnh hưởng đến sức khỏe của họ. (this = việc làm việc nhiều giờ).", isOriginal: true },
        { en: "Long working hours can affect people's health. **This problem** is particularly common among office workers.", vi: "Làm việc nhiều giờ có thể ảnh hưởng sức khỏe. Vấn đề này đặc biệt phổ biến ở nhân viên văn phòng.", isOriginal: true },
        { en: "**Students who** study regularly often perform better.", vi: "Những học sinh học tập thường xuyên thường đạt kết quả tốt hơn.", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "Many students work part-time while studying. This causes problems.", right: "Many students work part-time while studying. This situation / Working part-time causes problems.", reason: "Đứng một mình, 'This' có thể gây mơ hồ (không rõ chỉ việc làm thêm, việc học, hay cả hai)." },
        { wrong: "People should exercise because it is healthy.", right: "People should exercise because regular physical activity is beneficial to their health.", reason: "Trước đó chỉ có động từ 'exercise', chưa có danh từ rõ ràng cho 'it' thay thế." },
        { wrong: "Online learning is convenient. Online learning allows students to study anywhere. Online learning is affordable.", right: "Online learning is convenient. It allows students to study anywhere and is also affordable.", reason: "Lặp lại cùng một danh từ quá nhiều lần gây nặng nề." }
      ],
      comparison: "Quy tắc vàng Band 7.0 (PDF p. 63): **Avoid repetition ≠ Always use pronouns**. Nếu trong câu trước có hai danh từ số nhiều (ví dụ: *parents* và *schools*), việc dùng *they* ở câu sau sẽ gây mơ hồ không biết chỉ ai. Trong trường hợp đó, lặp lại danh từ (*schools*) sẽ rõ ràng và tốt hơn dùng đại từ!",
      quickNotes: [
        "Mẹo kiểm tra (PDF p. 64): Che câu phía trước đi — bạn có còn hiểu từ 'it/this/they' đang chỉ cái gì không?",
        "Khi tham chiếu cả một câu trước, dùng 'This + noun' (This trend, This issue, This policy) là vũ khí cực mạnh trong IELTS Writing."
      ]
    },
    practice: {
      topic: "Online learning",
      modelSentences: [
        "Online learning has become increasingly popular among university students. It allows them to study from almost anywhere.",
        "Many universities now offer online courses, and these provide greater flexibility for students.",
        "Students who study online can often organise their schedules more easily.",
        "However, this flexibility can also create problems for students who lack self-discipline."
      ],
      noticeQuestions: [
        "1. Trong câu 1, 'It' thay thế cho cụm danh từ nào, và 'them' thay thế cho danh từ nào?",
        "2. Trong câu 2, 'these' tham chiếu đến danh từ nào ở vế trước?",
        "3. Trong câu 4, cụm 'this flexibility' giúp người đọc liên kết với ý nào ở câu 2 và câu 3?"
      ],
      discoverPrompts: [
        { label: "I use it/they to refer back to ________.", placeholder: "a specific singular or plural noun..." },
        { label: "Before using a pronoun, I should ask: ________", placeholder: "What exactly does this refer to?" }
      ],
      discoverCheckRule: "it/they → refer back to a noun | this/these → refer to a noun or an idea/situation mentioned before | who/which/that → connect a noun to extra information. Trước khi dùng đại từ, luôn hỏi: 'What exactly does this refer to?'",
      recallItems: [
        { id: "r1", type: "mcq", question: "Many people work long hours. ________ can affect their health.", options: ["This", "They", "It"], answer: "This", explanation: "'This' dùng để tham chiếu đến cả một tình huống/ý tưởng vừa nêu." },
        { id: "r2", type: "mcq", question: "Universities are expanding online programmes because ________ attract international students.", options: ["they", "it", "this"], answer: "they", explanation: "Thay thế cho danh từ số nhiều 'online programmes'." },
        { id: "r3", type: "mcq", question: "Khi trong câu trước có 2 nhóm người (parents và teachers), cách nào rõ nghĩa nhất ở câu sau?", options: ["Lặp lại danh từ cụ thể (e.g., Teachers...)", "Dùng 'They' cho ngắn gọn"], answer: "Lặp lại danh từ cụ thể (e.g., Teachers...)", explanation: "Tránh mơ hồ tham chiếu (ambiguous reference)." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Nối 2 câu dùng 'it' (Band 6.0): Online learning is convenient. Online learning allows students to study anywhere.", sampleAnswer: "Online learning is convenient. It allows students to study anywhere.", hint: "Thay 'Online learning' ở câu 2 bằng 'It'." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Nối 2 câu dùng 'who' (Band 6.0): Some students study online. These students have limited access to universities.", sampleAnswer: "Students who have limited access to universities often study online.", hint: "Dùng mệnh đề quan hệ 'who' sau 'Students'." },
        { id: "g3", band: "6.0", type: "construction", prompt: "Nối 2 câu dùng 'this' (Band 6.0): Many employees now work from home. Working from home can reduce commuting time.", sampleAnswer: "Many employees now work from home. This (situation) can reduce commuting time.", hint: "Dùng 'This' hoặc 'This trend/situation' ở đầu câu 2." },
        { id: "g4", band: "6.5", type: "correction", prompt: "Làm rõ tham chiếu (Band 6.5): People should exercise because it is healthy.", answer: "People should exercise because regular physical activity is beneficial to their health.", hint: "'it' chưa có danh từ rõ ràng phía trước; hãy nêu thẳng danh từ." },
        { id: "g5", band: "6.5", type: "fill", prompt: "Governments are investing in public transport, and ________ measures are expected to reduce congestion.", answer: "these", hint: "Tham chiếu đến danh từ số nhiều 'measures/investments' hoặc dùng 'these measures'." },
        { id: "g6", band: "6.5", type: "correction", prompt: "Giảm lặp từ (Band 6.5): Social media is popular. Social media connects people, but social media can be addictive.", answer: "Social media is popular. It connects people, but it can also be addictive.", hint: "Thay các lần lặp của 'Social media' bằng 'it'." },
        { id: "g7", band: "7.0", type: "correction", prompt: "Sửa lỗi mơ hồ đại từ (Band 7.0): Parents often pressure schools to improve exam results, and they sometimes struggle with stress.", answer: "Parents often pressure schools to improve exam results, and students (or schools) sometimes struggle with stress.", hint: "'they' không rõ chỉ 'parents' hay 'schools' (hoặc học sinh)." },
        { id: "g8", band: "7.0", type: "construction", prompt: "Viết 2 câu liên kết (Band 7.0) về mạng xã hội và giới trẻ, dùng 'This + danh từ tóm tắt' ở câu 2 để tham chiếu toàn bộ ý câu 1.", sampleAnswer: "Many teenagers spend several hours a day on social media. This habit can negatively affect their concentration.", hint: "Ví dụ: This habit / This trend / This phenomenon..." },
        { id: "g9", band: "7.0", type: "mcq", prompt: "Chọn câu có tham chiếu chuẩn xác nhất (Band 7.0):", options: ["Many students work part-time while studying. This can be difficult for them.", "Many students work part-time while studying. Balancing both responsibilities can be difficult for them."], answer: "Balancing both responsibilities can be difficult for them.", explanation: "Diễn đạt rõ ràng thay vì để 'This' mơ hồ không biết chỉ việc đi làm hay việc học." },
        { id: "g10", band: "7.0", type: "correction", prompt: "Sửa đại từ quan hệ (Band 7.0): People which live in major cities often face higher living costs.", answer: "People who live in major cities often face higher living costs.", hint: "Dùng 'who' cho người, không dùng 'which'." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'Remote working or Social media'. Avoid unnecessary noun repetition by using it/they, this/these (+ summary noun), and who/which/that clearly.",
      checklist: [
        "Mỗi từ it/they/this/these của tôi có tham chiếu rõ ràng đến 1 danh từ hoặc ý cụ thể không?",
        "Đại từ it/they có khớp số ít/số nhiều với danh từ nó thay thế không?",
        "Có chỗ nào tôi nên lặp lại danh từ để tránh gây hiểu nhầm giữa 2 đối tượng không?"
      ]
    }
  },

  // ===================== TOPIC 6 =====================
  {
    id: 6,
    stage: 1,
    code: "06",
    title: "Prepositions",
    viTitle: "Giới từ (Thời gian, Địa điểm & Collocations)",
    pdfPages: "PDF pp. 19–20 (Lý thuyết), pp. 64–68 (Bài tập)",
    errorCategory: "Prepositions",
    coreHabit: "Understand the relationship → Choose the preposition → Check the word + preposition combination → Check naturalness → Self-correct → Rewrite.",
    theory: {
      definition: "Giới từ (Prepositions) dùng để thể hiện mối quan hệ về thời gian, địa điểm, phương hướng và sự liên kết ngữ pháp giữa các từ trong câu.",
      whenToUse: "Dùng khi diễn đạt mốc/khoảng thời gian, vị trí không gian, và đặc biệt là các cụm kết hợp từ cố định (word + preposition collocations) thường gặp trong IELTS Writing.",
      howToUse: "Tuyệt đối **không dịch giới từ trực tiếp từ tiếng Việt sang tiếng Anh** (ví dụ: tiếng Việt nói 'thảo luận về' nhưng tiếng Anh là *discuss something*, không có *about*). Hãy học giới từ đi liền thành cụm với động từ/tính từ/danh từ.",
      structures: [
        { label: "Time: in / on / at", formula: "in + tháng/năm/mùa/thế kỷ  |  on + thứ/ngày cụ thể  |  at + giờ/điểm thời gian", note: "in 2026, in July | on Monday, on 15 August | at 6:30, at noon" },
        { label: "Place: in / on / at", formula: "in + không gian kín/thành phố/quốc gia  |  on + bề mặt/đường phố  |  at + địa điểm cụ thể", note: "in Vietnam, in Hanoi | on the street, on the table | at the station, at school" },
        { label: "IELTS Collocations", formula: "depend on | focus on | result in | contribute to | be interested in | play a role in", note: "Sau giới từ + V-ing / Noun." }
      ],
      examples: [
        { en: "Public transport plays an important role **in** reducing traffic congestion.", vi: "Giao thông công cộng đóng vai trò quan trọng trong việc giảm ùn tắc giao thông.", isOriginal: true },
        { en: "Governments should **focus on** improving public transport and **contribute to** sustainable development.", vi: "Chính phủ nên tập trung vào việc cải thiện giao thông công cộng và đóng góp vào sự phát triển bền vững.", isOriginal: true },
        { en: "The policy was introduced **in** 2020 **in** Hanoi.", vi: "Chính sách được ban hành vào năm 2020 tại Hà Nội.", isOriginal: true },
        { en: "Economic growth often **depends on** investment in education.", vi: "Tăng trưởng kinh tế thường phụ thuộc vào sự đầu tư cho giáo dục.", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "discuss about the problem", right: "discuss the problem", reason: "'discuss' là ngoại động từ, không cần giới từ 'about' (lỗi dịch từ tiếng Việt 'thảo luận về')." },
        { wrong: "depend of / focus in", right: "depend on / focus on", reason: "Sai giới từ đi kèm cụm động từ cố định." },
        { wrong: "Many people moved to the city on 2020.", right: "Many people moved to the city in 2020.", reason: "Với năm, tháng hoặc giai đoạn dài, phải dùng 'in', không dùng 'on'." }
      ],
      comparison: "Phân biệt các cụm động từ chỉ nguyên nhân – kết quả hay dùng trong IELTS: **result in + kết quả** (*Lack of investment results in poor infrastructure*) vs. **result from + nguyên nhân** (*Poor infrastructure results from a lack of investment*); **contribute to + Noun/V-ing** (đóng góp/góp phần vào).",
      quickNotes: [
        "Học theo cụm: depend on, focus on, result in, contribute to, be interested in, responsible for, effect on.",
        "Nhớ nguyên tắc: Giới từ + V-ing (in reducing, on improving, to developing)."
      ]
    },
    practice: {
      topic: "Public transport and urban life",
      modelSentences: [
        "Public transport plays an important role in reducing traffic congestion.",
        "Many people travel by bus or train to work every day.",
        "In large cities, public transport is often more convenient than driving.",
        "Governments should focus on improving public transport and contribute to the development of sustainable cities."
      ],
      noticeQuestions: [
        "1. Gạch chân tất cả giới từ trong 4 câu trên. Giới từ nào chỉ địa điểm/không gian? Giới từ nào đi theo cụm động từ cố định?",
        "2. Sau các giới từ 'in' (câu 1) và 'on' (câu 4), động từ theo sau chia ở dạng gì?",
        "3. Trong tiếng Việt ta nói 'tập trung vào' và 'đóng góp vào', tại sao tiếng Anh lại dùng 2 giới từ khác nhau ('focus on' vs. 'contribute to')?"
      ],
      discoverPrompts: [
        { label: "I use in for ________; on for ________; at for ________.", placeholder: "months/years/cities; days/streets; exact times/points..." },
        { label: "Collocations: depend + ___; focus + ___; contribute + ___; result + ___.", placeholder: "on / on / to / in..." }
      ],
      discoverCheckRule: "Time & Place: in (periods/cities), on (days/streets), at (exact points). Collocations: depend on, focus on, contribute to, result in, be interested in. Không dịch từng từ từ tiếng Việt.",
      recallItems: [
        { id: "r1", type: "mcq", question: "The new metro line opened ________ 2024.", options: ["in", "on", "at"], answer: "in", explanation: "Dùng 'in' trước năm." },
        { id: "r2", type: "mcq", question: "Air pollution can result ________ serious health problems.", options: ["in", "to", "on"], answer: "in", explanation: "Cụm cố định: result in + hậu quả." },
        { id: "r3", type: "mcq", question: "Students often depend ________ online resources for research.", options: ["on", "of", "in"], answer: "on", explanation: "Cụm cố định: depend on." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Viết câu hoàn chỉnh (Band 6.0): education / play / important role / in / society", sampleAnswer: "Education plays an important role in society.", hint: "play an important role in..." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Viết câu hoàn chỉnh (Band 6.0): students / depend / on / teachers / for guidance", sampleAnswer: "Students depend on teachers for guidance.", hint: "depend on someone for something." },
        { id: "g3", band: "6.0", type: "fill", prompt: "Many commuters arrive ________ the train station ________ 7:30 a.m.", answer: "at / at", hint: "Địa điểm cụ thể (at the station) và giờ chính xác (at 7:30 a.m.)." },
        { id: "g4", band: "6.5", type: "correction", prompt: "Sửa lỗi giới từ (Band 6.5): In this essay, I will discuss about the benefits of online learning.", answer: "In this essay, I will discuss the benefits of online learning.", hint: "'discuss' không đi với 'about'." },
        { id: "g5", band: "6.5", type: "fill", prompt: "Governments should focus ________ (improve) public healthcare facilities.", answer: "on improving", hint: "focus on + V-ing." },
        { id: "g6", band: "6.5", type: "fill", prompt: "Investing in renewable energy can contribute ________ reducing carbon emissions.", answer: "to", hint: "contribute to + V-ing/Noun." },
        { id: "g7", band: "6.5", type: "correction", prompt: "Sửa lỗi giới từ (Band 6.5): Success in university largely depends of students' self-discipline.", answer: "Success in university largely depends on students' self-discipline.", hint: "depend on, không phải depend of." },
        { id: "g8", band: "7.0", type: "construction", prompt: "Viết 1 câu (Band 7.0) chứa đồng thời 2 cụm động từ có giới từ: 'focus on' và 'result in'.", sampleAnswer: "If governments focus on improving public transport, this policy could result in lower traffic congestion.", hint: "focus on + V-ing ... result in + Noun." },
        { id: "g9", band: "7.0", type: "correction", prompt: "Sửa lỗi giới từ (Band 7.0): The conference held on July in Vietnam focused in climate change.", answer: "The conference held in July in Vietnam focused on climate change.", hint: "Tháng dùng 'in July', và 'focus on'." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 1 câu (Band 7.0) về một vấn đề xã hội có dùng giới từ chỉ thời gian, giới từ chỉ nơi chốn và 1 collocation (e.g., contribute to / have an effect on).", sampleAnswer: "In recent years, traffic congestion in major cities has had a negative effect on people's health.", hint: "In + thời gian, in + nơi chốn, effect on..." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'Public transport or Education'. Naturally use at least one preposition of time, one preposition of place, and two prepositional collocations (depend on, focus on, contribute to, result in).",
      checklist: [
        "Tôi đã kiểm tra in/on/at đúng theo khoảng thời gian/ngày/giờ và không gian/bề mặt/điểm chưa?",
        "Tôi có dịch giới từ trực tiếp từ tiếng Việt sang (như discuss about, depend of) không?",
        "Động từ đứng sau giới từ của tôi đã chia dạng V-ing chưa?"
      ]
    }
  },

  // ===================== TOPIC 7 =====================
  {
    id: 7,
    stage: 1,
    code: "07",
    title: "Sentence boundaries",
    viTitle: "Ranh giới câu: Câu thiếu (Fragment), Câu nối sai (Run-on / Comma splice)",
    pdfPages: "PDF pp. 20–21 (Lý thuyết), pp. 68–72 (Bài tập)",
    errorCategory: "Sentence boundaries",
    coreHabit: "Find the subject + finite verb → Check if the idea is complete → Identify how clauses are connected → Check punctuation → Self-correct → Rewrite.",
    theory: {
      definition: "Kiểm soát ranh giới câu (Sentence boundaries) là đảm bảo mọi câu viết ra đều trọn vẹn về cấu trúc (Subject + finite verb + complete idea) và các ý độc lập được nối với nhau đúng quy tắc dấu câu/liên từ.",
      whenToUse: "Áp dụng trong MỌI câu viết. Đây là tiêu chí sống còn để vượt qua Band 6.0 và tiến tới Band 6.5–7.0 trong IELTS Writing, vì lỗi Fragment và Comma splice làm giảm điểm Grammatical Range and Accuracy rất nặng.",
      howToUse: "Một câu hoàn chỉnh phải có ít nhất 1 mệnh đề độc lập (S + V chia thì + ý trọn vẹn). Khi có 2 câu hoàn chỉnh, tuyệt đối **không dùng dấu phẩy đơn** để nối chúng (Comma splice). Hãy dùng dấu chấm (.), dấu chấm phẩy (;), hoặc liên từ phù hợp.",
      structures: [
        { label: "Complete Sentence", formula: "Subject + Finite Verb + Complete Idea.", note: "Many young people use social media." },
        { label: "Separate with Full Stop", formula: "Clause 1. However / Therefore, Clause 2.", note: "Public transport is convenient. However, it can be overcrowded." },
        { label: "Join with Conjunction", formula: "Clause 1, so/but/and Clause 2.  |  Because/Although Clause 1, Clause 2.", note: "Many people use public transport because it is affordable." }
      ],
      examples: [
        { en: "Many people use public transport **because it is affordable**.", vi: "Nhiều người dùng giao thông công cộng vì nó giá cả phải chăng. (Câu phức hoàn chỉnh).", isOriginal: true },
        { en: "Public transport is convenient**. However,** it can be overcrowded.", vi: "Giao thông công cộng tiện lợi. Tuy nhiên, nó có thể quá đông đúc. (Tách 2 câu bằng dấu chấm).", isOriginal: true },
        { en: "Governments should improve public transport **so that** fewer people need to use private cars.", vi: "Chính phủ nên cải thiện giao thông công cộng để ít người cần dùng xe cá nhân hơn.", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "Because social media is convenient.", right: "Because social media is convenient, many young people use it.", reason: "Sentence Fragment (Câu thiếu): Mệnh đề bắt đầu bằng 'Because/Although/When/If' là mệnh đề phụ thuộc, không thể đứng một mình làm câu hoàn chỉnh." },
        { wrong: "Social media is convenient, it can be addictive.", right: "Social media is convenient, but it can be addictive. / Social media is convenient. However, it can be addictive.", reason: "Comma Splice: Tuyệt đối không dùng một dấu phẩy đơn độc để nối hai mệnh đề độc lập." },
        { wrong: "Social media is convenient it can be addictive.", right: "Social media is convenient, yet it can be addictive.", reason: "Run-on sentence: Hai câu hoàn chỉnh dính liền nhau không có dấu câu hoặc từ nối." }
      ],
      comparison: "Đừng nhầm lẫn (PDF p. 20): **Một câu dài không tự động là một câu phức (complex sentence) hay một câu Band 7.0**. Nối 4–5 ý bằng *and... and... because... although...* sẽ làm mất sự rõ ràng (clarity). Độ chính xác và ranh giới rõ ràng luôn đứng trước độ dài!",
      quickNotes: [
        "Từ nối như 'However', 'Therefore', 'Moreover' là trạng từ liên kết (conjunctive adverbs), KHÔNG phải liên từ nối câu bằng dấu phẩy. Phải đặt dấu chấm (.) hoặc dấu chấm phẩy (;) trước chúng!",
        "Tự kiểm tra: Đọc từng câu một cách độc lập — nó có đứng một mình như một ý hoàn chỉnh được không?"
      ]
    },
    practice: {
      topic: "Public transport",
      modelSentences: [
        "Many people use public transport because it is affordable.",
        "Public transport is convenient. However, it can be overcrowded.",
        "Because public transport is cheaper than driving. [Fragment - Lỗi]",
        "Many people prefer buses, they are often unreliable. [Comma splice - Lỗi]",
        "Governments should improve public transport so that fewer people need to use private cars."
      ],
      noticeQuestions: [
        "1. Trong 5 câu trên, câu nào là câu thiếu (Fragment) vì bắt đầu bằng 'Because' nhưng thiếu mệnh đề chính?",
        "2. Câu số 4 mắc lỗi gì khi dùng dấu phẩy để nối hai mệnh đề độc lập ('Many people prefer buses' và 'they are often unreliable')?",
        "3. Quan sát câu 2: trước từ 'However' tác giả dùng dấu câu gì?"
      ],
      discoverPrompts: [
        { label: "A complete sentence needs: ________ + ________ + ________.", placeholder: "Subject + finite verb + complete idea..." },
        { label: "I should not connect two complete sentences with only ________.", placeholder: "a comma..." }
      ],
      discoverCheckRule: "Complete sentence = Subject + finite verb + complete idea. Không dùng dấu phẩy đơn để nối 2 câu hoàn chỉnh (Comma splice). Câu bắt đầu bằng because/although/if/when bắt buộc phải có main clause đi kèm.",
      recallItems: [
        { id: "r1", type: "mcq", question: "Phân loại câu sau: 'Although public transport is convenient.'", options: ["Fragment (Câu thiếu)", "Comma splice", "Complete sentence"], answer: "Fragment (Câu thiếu)", explanation: "Mới chỉ có mệnh đề phụ thuộc với 'Although', thiếu mệnh đề chính." },
        { id: "r2", type: "mcq", question: "Phân loại câu sau: 'Many people use cars, they are convenient.'", options: ["Comma splice (Lỗi nối câu bằng dấu phẩy)", "Fragment", "Complete sentence"], answer: "Comma splice (Lỗi nối câu bằng dấu phẩy)", explanation: "Hai mệnh đề hoàn chỉnh bị nối bằng dấu phẩy đơn." },
        { id: "r3", type: "mcq", question: "Cách sửa nào đúng cho: 'Public transport is convenient, however it is crowded.'?", options: ["Public transport is convenient. However, it is crowded.", "Public transport is convenient, however, it is crowded."], answer: "Public transport is convenient. However, it is crowded.", explanation: "Trước 'However' cần dấu chấm hoặc chấm phẩy để tách 2 mệnh đề độc lập." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Hoàn thành câu thiếu (Band 6.0): Although public transport is convenient, ________.", sampleAnswer: "Although public transport is convenient, many people still prefer private cars.", hint: "Thêm một mệnh đề chính (S + V) hoàn chỉnh phía sau." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Nối hai ý sau bằng liên từ phù hợp (Band 6.0): Public transport is affordable. Many people use it.", sampleAnswer: "Public transport is affordable, so many people use it.", hint: "Quan hệ nguyên nhân – kết quả (so / because)." },
        { id: "g3", band: "6.0", type: "correction", prompt: "Sửa lỗi ranh giới câu (Band 6.0): Public transport is convenient, however it can be overcrowded.", answer: "Public transport is convenient. However, it can be overcrowded.", hint: "Tách bằng dấu chấm trước 'However,'." },
        { id: "g4", band: "6.5", type: "correction", prompt: "Sửa lỗi Comma Splice (Band 6.5): Online education is flexible, students can study at their own pace.", answer: "Online education is flexible, so students can study at their own pace. (or: Online education is flexible. Students can study at their own pace.)", hint: "Thêm liên từ 'so' hoặc tách thành 2 câu." },
        { id: "g5", band: "6.5", type: "correction", prompt: "Sửa lỗi Fragment (Band 6.5): Because many people live far from their workplaces.", answer: "Because many people live far from their workplaces, they need reliable public transport.", hint: "Bổ sung mệnh đề chính." },
        { id: "g6", band: "6.5", type: "mcq", prompt: "Chọn câu đúng ngữ pháp và dấu câu (Band 6.5):", options: ["Cars are expensive, therefore many people use buses.", "Cars are expensive; therefore, many people use buses.", "Cars are expensive therefore many people use buses."], answer: "Cars are expensive; therefore, many people use buses.", explanation: "'therefore' cần dấu chấm hoặc chấm phẩy đứng trước." },
        { id: "g7", band: "6.5", type: "correction", prompt: "Sửa lỗi Run-on sentence (Band 6.5): Technology improves communication it also creates distractions.", answer: "Technology improves communication, but it also creates distractions.", hint: "Thêm dấu phẩy và liên từ tương phản 'but'." },
        { id: "g8", band: "7.0", type: "correction", prompt: "Cải thiện độ rõ ràng & ranh giới câu (Band 7.0): Public transport is convenient because it is affordable and it is widely available and many people use it although it can be overcrowded.", answer: "Public transport is convenient because it is affordable and widely available. Consequently, many people use it although it can sometimes be overcrowded.", hint: "Tách câu quá dài nhồi nhét nhiều 'and' thành 2 câu mạch lạc." },
        { id: "g9", band: "7.0", type: "construction", prompt: "Viết 2 câu liên kết về 1 vấn đề IELTS (Band 7.0): dùng 1 câu đơn ngắn cho ý chính và 1 câu giải thích phía sau.", sampleAnswer: "Traffic congestion is a major urban problem. When too many commuters rely on private cars, roads become severely overcrowded.", hint: "Câu 1 ngắn gọn, câu 2 giải thích rõ." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 2–3 câu giải thích vấn đề, nguyên nhân và hậu quả (Band 7.0), kết hợp dấu chấm và liên từ chuẩn xác không mắc fragment/comma splice.", sampleAnswer: "Air pollution has worsened in many cities. This problem occurs mainly because industrial emissions have increased, so governments must enforce stricter regulations.", hint: "Kiểm tra dấu câu giữa các mệnh đề." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'Living in a big city vs. the countryside'. Include at least one short simple sentence, one sentence with a dependent clause (because/although/when), and verify there are zero comma splices or fragments.",
      checklist: [
        "Mỗi câu của tôi đều có Subject + Finite Verb + Complete Idea chưa?",
        "Nếu câu bắt đầu bằng because/although/if/when, tôi đã có mệnh đề chính đi kèm chưa?",
        "Tôi có vô tình dùng một dấu phẩy đơn để nối hai câu hoàn chỉnh không?"
      ]
    }
  },

  // ===================== STAGE 2: BUILDING GRAMMATICAL RANGE =====================
  // ===================== TOPIC 8 =====================
  {
    id: 8,
    stage: 2,
    code: "08",
    title: "Conjunctions",
    viTitle: "Liên từ (Câu ghép & Câu phức)",
    pdfPages: "PDF pp. 21–25 (Lý thuyết), pp. 72–76 (Bài tập)",
    errorCategory: "Sentence structure",
    coreHabit: "Identify the relationship → Choose the conjunction → Check the clause structure → Check logic → Self-correct → Rewrite.",
    theory: {
      definition: "Liên từ (Conjunctions) dùng để nối các từ, cụm từ hoặc mệnh đề và thể hiện mối quan hệ logic giữa hai ý (bổ sung, tương phản, nguyên nhân, kết quả, điều kiện, thời gian, mục đích).",
      whenToUse: "Dùng khi muốn kết nối hai ý tưởng có liên quan thành câu ghép (Compound sentence) hoặc câu phức (Complex sentence) để nâng cao Grammatical Range trong IELTS Writing.",
      howToUse: "Phân biệt 2 nhóm chính (PDF pp. 22–25): (1) **Coordinating conjunctions** (and, but, yet, so, or, nor) nối 2 mệnh đề độc lập ngang hàng — nhớ đặt dấu phẩy trước liên từ. (2) **Subordinating conjunctions** (because, since, as, although, even though, though, if, unless, when, while, so that...) nối mệnh đề phụ thuộc với mệnh đề chính.",
      structures: [
        { label: "Compound Sentence", formula: "S + V, + and / but / yet / so / or + S + V", note: "Đặt dấu phẩy trước liên từ khi nối 2 mệnh đề độc lập." },
        { label: "Complex (Dependent First)", formula: "Subordinating Conjunction + S + V, + S + V", note: "Mệnh đề phụ đứng trước → BẮT BUỘC có dấu phẩy ở giữa." },
        { label: "Complex (Dependent Second)", formula: "S + V + Subordinating Conjunction + S + V", note: "Mệnh đề phụ đứng sau → Thường KHÔNG cần dấu phẩy." }
      ],
      examples: [
        { en: "Public transport is convenient, **and** it reduces traffic congestion.", vi: "Giao thông công cộng tiện lợi, và nó làm giảm ùn tắc giao thông. (Coordinating - Bổ sung).", isOriginal: true },
        { en: "**Although** cars are convenient, they contribute to air pollution.", vi: "Mặc dù ô tô tiện lợi, chúng góp phần gây ô nhiễm không khí. (Subordinating - Tương phản).", isOriginal: true },
        { en: "Many people drive **because** public transport is unreliable.", vi: "Nhiều người lái xe vì giao thông công cộng không đáng tin cậy. (Subordinating - Nguyên nhân).", isOriginal: true },
        { en: "Governments should improve public transport **so that** fewer people rely on cars.", vi: "Chính phủ nên cải thiện giao thông công cộng để ít người phụ thuộc vào ô tô hơn. (Mục đích).", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "Although it is expensive, but it is effective.", right: "Although it is expensive, it is effective. / It is expensive, but it is effective.", reason: "Tuyệt đối KHÔNG dùng cả 'although' và 'but' trong cùng một câu (lỗi dịch từ tiếng Việt 'Mặc dù... nhưng...')." },
        { wrong: "Public transport is unreliable, because many people choose to drive.", right: "Public transport is unreliable, so many people choose to drive.", reason: "Sai mối quan hệ logic: vế sau là kết quả (so), không phải nguyên nhân (because)." },
        { wrong: "Cars are convenient but they cause pollution.", right: "Cars are convenient, but they cause pollution.", reason: "Thiếu dấu phẩy trước coordinating conjunction khi nối hai mệnh đề độc lập." }
      ],
      comparison: "So sánh sắc thái (PDF p. 76): *Although cars are convenient, they contribute to pollution* (Câu phức - nhấn mạnh mệnh đề chính về ô nhiễm) vs. *Cars are convenient, but they contribute to pollution* (Câu ghép - hai vế ngang hàng). Cả hai đều đúng ngữ pháp nhưng khác trọng tâm thông tin.",
      quickNotes: [
        "Vị trí mệnh đề phụ quyết định dấu phẩy: Đứng đầu câu → có phẩy; Đứng sau mệnh đề chính → không phẩy.",
        "Không dùng 'and' liên tục để nối 3–4 mệnh đề thành một câu dài lê thê."
      ]
    },
    practice: {
      topic: "Public transport and urban traffic",
      modelSentences: [
        "Public transport is affordable, and it can reduce traffic congestion.",
        "Many people use cars because public transport is unreliable.",
        "Although driving is convenient, it can contribute to air pollution.",
        "Governments should improve public transport so that fewer people need to use private cars."
      ],
      noticeQuestions: [
        "1. Trong 4 câu trên, câu nào nối 2 mệnh đề độc lập ngang hàng (Coordinating conjunction) và có dấu phẩy trước liên từ?",
        "2. Trong câu 2 và câu 3, tại sao câu 3 có dấu phẩy ở giữa còn câu 2 thì không?",
        "3. Mối quan hệ logic mà 'so that' thể hiện trong câu 4 là gì (nguyên nhân, kết quả, hay mục đích)?"
      ],
      discoverPrompts: [
        { label: "A coordinating conjunction connects ________; a subordinating conjunction connects ________.", placeholder: "two equal independent clauses; a dependent clause to a main clause..." },
        { label: "When a dependent clause comes first, I put a ________ after it.", placeholder: "comma..." }
      ],
      discoverCheckRule: "Coordinating (and, but, so, or, yet) nối 2 mệnh đề độc lập (có dấu phẩy trước liên từ). Subordinating (because, although, if, when, so that...) nối mệnh đề phụ với mệnh đề chính (phẩy nếu mệnh đề phụ đứng đầu).",
      recallItems: [
        { id: "r1", type: "mcq", question: "Xác định mối quan hệ của liên từ: 'Governments should improve buses so that fewer people drive.'", options: ["Purpose (Mục đích)", "Result (Kết quả)", "Reason (Nguyên nhân)"], answer: "Purpose (Mục đích)", explanation: "'so that' diễn tả mục đích của hành động." },
        { id: "r2", type: "mcq", question: "Mệnh đề 'because public transport is unreliable' có thể đứng một mình thành câu không?", options: ["Không (Dependent clause)", "Có (Independent clause)"], answer: "Không (Dependent clause)", explanation: "Mệnh đề bắt đầu bằng liên từ phụ thuộc không thể đứng độc lập." },
        { id: "r3", type: "mcq", question: "Chọn câu đúng dấu câu:", options: ["Although cars are fast, they cause pollution.", "Although cars are fast they cause pollution.", "Although cars are fast, but they cause pollution."], answer: "Although cars are fast, they cause pollution.", explanation: "Mệnh đề phụ đứng đầu có dấu phẩy, và không dùng 'but' cùng 'although'." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Nối 2 ý dùng 'and' (Band 6.0): Public transport is affordable. It can reduce traffic congestion.", sampleAnswer: "Public transport is affordable, and it can reduce traffic congestion.", hint: "Đặt dấu phẩy trước 'and'." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Nối 2 ý thể hiện sự tương phản (Band 6.0): Living in a city is convenient. Housing can be expensive.", sampleAnswer: "Although living in a city is convenient, housing can be expensive. (or: Living in a city is convenient, but housing can be expensive.)", hint: "Dùng 'Although' hoặc ', but'." },
        { id: "g3", band: "6.0", type: "fill", prompt: "Many students choose online courses ________ they offer flexible study schedules.", answer: "because (or since / as)", hint: "Diễn tả nguyên nhân." },
        { id: "g4", band: "6.5", type: "correction", prompt: "Sửa lỗi liên từ (Band 6.5): Although online learning is flexible, but some students lack self-discipline.", answer: "Although online learning is flexible, some students lack self-discipline.", hint: "Bỏ 'but' khi đã có 'Although'." },
        { id: "g5", band: "6.5", type: "correction", prompt: "Sửa lỗi logic liên từ (Band 6.5): Public transport is unreliable, because many commuters prefer private cars.", answer: "Public transport is unreliable, so many commuters prefer private cars.", hint: "Vế sau là kết quả (so), không phải nguyên nhân." },
        { id: "g6", band: "6.5", type: "fill", prompt: "________ governments invest more in renewable energy, air quality will not improve.", answer: "Unless", hint: "Liên từ điều kiện phủ định ('Trừ khi...')." },
        { id: "g7", band: "6.5", type: "construction", prompt: "Viết câu (Band 6.5) giải thích mục đích của một chính sách chính phủ dùng 'so that'.", sampleAnswer: "Governments should subsidise public transport so that low-income workers can commute affordably.", hint: "S + V + so that + S + can/will + V." },
        { id: "g8", band: "7.0", type: "mcq", prompt: "Chọn câu có dấu câu và cấu trúc tự nhiên nhất (Band 7.0):", options: ["Cars are convenient, yet they contribute significantly to urban air pollution.", "Cars are convenient yet, they contribute significantly to urban air pollution.", "Because cars are convenient yet they cause pollution."], answer: "Cars are convenient, yet they contribute significantly to urban air pollution.", explanation: "Coordinating conjunction 'yet' nối 2 mệnh đề độc lập có dấu phẩy đứng trước." },
        { id: "g9", band: "7.0", type: "construction", prompt: "Viết 1 câu phức (Band 7.0) đặt mệnh đề phụ thuộc lên đầu câu để nhấn mạnh sự tương phản về giáo dục trực tuyến.", sampleAnswer: "While online courses provide great convenience, they cannot fully replace face-to-face interaction.", hint: "While / Although + S + V, S + V." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 2–3 câu liên kết (Band 7.0) trình bày một vấn đề, nguyên nhân và giải pháp; chỉ dùng liên từ khi làm rõ quan hệ logic, kết hợp dấu chấm hợp lý.", sampleAnswer: "Urban traffic congestion is worsening rapidly. This occurs because city populations are growing, so authorities must expand public transit networks.", hint: "Kết hợp câu đơn và câu ghép/phức." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'Environmental protection or Work-life balance'. Naturally use at least one coordinating conjunction (and, but, so, yet) and two subordinating conjunctions showing different relationships (reason, contrast, condition, purpose).",
      checklist: [
        "Liên từ tôi chọn có diễn tả đúng quan hệ logic (nguyên nhân, kết quả, tương phản, mục đích) không?",
        "Tôi có vô tình dùng cả 'Although' và 'but' trong cùng một câu không?",
        "Tôi đã đặt dấu phẩy đúng vị trí (trước coordinating conjunction; sau mệnh đề phụ đứng đầu câu) chưa?"
      ]
    }
  },

  // ===================== TOPIC 9 =====================
  {
    id: 9,
    stage: 2,
    code: "09",
    title: "Relative clauses",
    viTitle: "Mệnh đề quan hệ",
    pdfPages: "PDF pp. 26–27 (Lý thuyết), pp. 76–80 (Bài tập)",
    errorCategory: "Sentence structure",
    coreHabit: "Find the noun → Identify the relationship → Choose the relative word → Check the reference → Check sentence length → Rewrite.",
    theory: {
      definition: "Mệnh đề quan hệ (Relative clause) là một mệnh đề (S + V) đứng ngay sau một danh từ để bổ sung thông tin làm rõ hoặc mô tả thêm cho danh từ đó mà không cần tách thành câu mới.",
      whenToUse: "Dùng khi muốn gộp hai câu ngắn có chung một danh từ thành một câu giàu thông tin và mạch lạc hơn trong IELTS Writing.",
      howToUse: "Xác định danh từ đứng trước là người, vật/sự việc, địa điểm hay sở hữu để chọn đại từ/trạng từ quan hệ chuẩn xác: **who** (người), **which** (vật/sự việc), **that** (người hoặc vật trong mệnh đề xác định), **where** (địa điểm = in/at which), **whose** (sở hữu/mối quan hệ).",
      structures: [
        { label: "who (People)", formula: "Noun (person) + who + V / (S + V)", note: "Students who study regularly often perform better." },
        { label: "which / that (Things)", formula: "Noun (thing/idea) + which / that + V / (S + V)", note: "The policy that the government introduced reduced pollution." },
        { label: "where (Places)", formula: "Noun (place) + where + S + V", note: "Cities where public transport is efficient tend to have fewer cars." },
        { label: "whose (Possession)", formula: "Noun + whose + Noun + V", note: "Students whose parents are teachers..." }
      ],
      examples: [
        { en: "**Students who** study regularly often perform better.", vi: "Những học sinh học tập thường xuyên thường đạt kết quả tốt hơn.", isOriginal: true },
        { en: "Online courses, **which** are becoming increasingly popular, allow students to study more flexibly.", vi: "Các khóa học trực tuyến, vốn đang ngày càng phổ biến, cho phép sinh viên học linh hoạt hơn.", isOriginal: true },
        { en: "**Cities where** public transport is efficient tend to have fewer cars.", vi: "Những thành phố nơi giao thông công cộng hiệu quả thường có ít ô tô hơn.", isOriginal: true },
        { en: "**Companies that** offer flexible working arrangements often attract talented employees.", vi: "Các công ty cung cấp chế độ làm việc linh hoạt thường thu hút được nhân viên tài năng.", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "People which live in cities often face higher living costs.", right: "People who live in cities often face higher living costs.", reason: "Không dùng 'which' để thay thế cho danh từ chỉ người ('People')." },
        { wrong: "Students who parents are highly educated...", right: "Students whose parents are highly educated...", reason: "Chỉ quan hệ sở hữu ('bố mẹ của học sinh') phải dùng 'whose', không dùng 'who'." },
        { wrong: "Students study regularly often perform better.", right: "Students who study regularly often perform better.", reason: "Không được lược bỏ đại từ quan hệ 'who' khi nó đóng vai trò chủ ngữ của mệnh đề quan hệ." }
      ],
      comparison: "Cảnh báo vị trí đặt mệnh đề (PDF p. 80): Mệnh đề quan hệ phải đứng sát danh từ nó bổ nghĩa. Trong câu *'The government introduced a policy for young people in cities which was expensive'*, từ *which* đứng ngay sau *cities* gây hiểu nhầm rằng thành phố đắt đỏ thay vì chính sách (*policy*) đắt đỏ!",
      quickNotes: [
        "Mẹo tự kiểm tra: Gạch chân mệnh đề quan hệ và vẽ mũi tên về danh từ ngay trước nó — mũi tên có trỏ đúng đối tượng bạn muốn mô tả không?",
        "Nếu mệnh đề quan hệ quá dài làm câu rối, hãy tách thành hai câu đơn giản và rõ ràng hơn."
      ]
    },
    practice: {
      topic: "Education and universities",
      modelSentences: [
        "Students who study regularly often perform better in exams.",
        "Online courses, which are becoming increasingly popular, allow students to study more flexibly.",
        "Universities that offer practical training may prepare students better for employment.",
        "Many students choose universities where they can gain practical experience."
      ],
      noticeQuestions: [
        "1. Trong 4 câu trên, mỗi mệnh đề quan hệ đang bổ sung thông tin cho danh từ nào đứng ngay trước nó?",
        "2. Tại sao câu 1 dùng 'who', câu 2 dùng 'which', và câu 4 dùng 'where'?",
        "3. Nếu bỏ đi phần mệnh đề quan hệ trong câu 2 (', which are becoming increasingly popular,'), câu chính còn lại có đủ nghĩa không?"
      ],
      discoverPrompts: [
        { label: "who refers to ________; which refers to ________; where refers to ________; whose shows ________.", placeholder: "people; things; places; possession..." },
        { label: "The relative clause should sit close to the ________ it describes.", placeholder: "noun..." }
      ],
      discoverCheckRule: "who → people | which → things | that → people/things (defining) | where → places | whose → possession/relationship. Mệnh đề quan hệ phải đặt sát danh từ mà nó mô tả.",
      recallItems: [
        { id: "r1", type: "mcq", question: "Students ________ parents support their education often achieve higher grades.", options: ["whose", "who", "which"], answer: "whose", explanation: "Chỉ quan hệ sở hữu (parents của students)." },
        { id: "r2", type: "mcq", question: "Cities ________ public transport is reliable attract more residents.", options: ["where", "which", "who"], answer: "where", explanation: "'Cities' là địa điểm diễn ra hành động (where = in which)." },
        { id: "r3", type: "mcq", question: "The policy ________ the government introduced reduced air pollution.", options: ["that / which", "who", "where"], answer: "that / which", explanation: "'The policy' là vật/khái niệm." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Nối 2 câu dùng 'who' (Band 6.0): Some students study regularly. They usually perform better in exams.", sampleAnswer: "Students who study regularly usually perform better in exams.", hint: "Đặt 'who study regularly' ngay sau 'Students'." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Nối 2 câu dùng 'which' hoặc 'that' (Band 6.0): The government introduced a new policy. The policy aims to reduce traffic congestion.", sampleAnswer: "The government introduced a new policy that/which aims to reduce traffic congestion.", hint: "Thay 'The policy' ở câu 2 bằng 'that/which'." },
        { id: "g3", band: "6.0", type: "construction", prompt: "Nối 2 câu dùng 'whose' (Band 6.0): Some students come from low-income families. Their access to private education is limited.", sampleAnswer: "Students whose access to private education is limited often come from low-income families.", hint: "whose + noun." },
        { id: "g4", band: "6.5", type: "correction", prompt: "Sửa lỗi đại từ quan hệ (Band 6.5): Employees which work from home often report higher job satisfaction.", answer: "Employees who/that work from home often report higher job satisfaction.", hint: "'Employees' là người." },
        { id: "g5", band: "6.5", type: "fill", prompt: "Many graduates prefer working in companies ________ they have opportunities for career advancement.", answer: "where", hint: "Chỉ nơi chốn/môi trường làm việc." },
        { id: "g6", band: "6.5", type: "correction", prompt: "Sửa lỗi thiếu đại từ quan hệ (Band 6.5): People live in rural areas sometimes lack access to specialised healthcare.", answer: "People who live in rural areas sometimes lack access to specialised healthcare.", hint: "Không được lược bỏ 'who' khi làm chủ ngữ." },
        { id: "g7", band: "6.5", type: "construction", prompt: "Viết 1 câu mô tả một vấn đề xã hội ảnh hưởng đến giới trẻ, sử dụng 'that' hoặc 'which' (Band 6.5).", sampleAnswer: "Cyberbullying is a serious problem that affects many young people today.", hint: "Noun + that/which + V." },
        { id: "g8", band: "7.0", type: "correction", prompt: "Sửa lỗi vị trí tham chiếu mơ hồ (Band 7.0): The government introduced a policy for young people in cities which was very expensive.", answer: "The government introduced a very expensive policy for young people in cities. (or: The policy that the government introduced for young people in cities was very expensive.)", hint: "Đưa mệnh đề quan hệ lại sát danh từ 'policy' để tránh hiểu nhầm là 'cities' đắt đỏ." },
        { id: "g9", band: "7.0", type: "mcq", prompt: "Chọn câu sử dụng 'which' vs 'where' chính xác (Band 7.0):", options: ["Countries where invest heavily in education tend to prosper.", "Countries which invest heavily in education tend to prosper.", "Countries whose invest heavily in education tend to prosper."], answer: "Countries which invest heavily in education tend to prosper.", explanation: "Sau đại từ quan hệ là động từ 'invest' (chủ ngữ), nên phải dùng 'which/that', không dùng 'where'." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 2 câu liên kết về một chính sách hoặc xu hướng xã hội (Band 7.0); dùng 1 mệnh đề quan hệ giúp câu chính xác và giàu thông tin hơn.", sampleAnswer: "Many cities are investing in electric buses. These vehicles, which produce zero tailpipe emissions, help improve urban air quality.", hint: "Đảm bảo mệnh đề quan hệ ngắn gọn, rõ ràng." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'Modern workplaces or Urban living'. Naturally include 2–3 relative clauses describing a person/group (who/whose), a policy/thing (which/that), and a place (where).",
      checklist: [
        "Mỗi mệnh đề quan hệ của tôi có đứng sát ngay sau danh từ mà nó mô tả không?",
        "Tôi đã phân biệt đúng who (người), whose (sở hữu), which (vật), where (nơi chốn + S + V) chưa?",
        "Mệnh đề quan hệ của tôi có gọn gàng, rõ nghĩa và không quá dài dòng không?"
      ]
    }
  },

  // ===================== TOPIC 10 =====================
  {
    id: 10,
    stage: 2,
    code: "10",
    title: "Noun clauses",
    viTitle: "Mệnh đề danh từ",
    pdfPages: "PDF pp. 27 (Lý thuyết), pp. 80–87 (Bài tập)",
    errorCategory: "Sentence structure",
    coreHabit: "Find the whole clause → Identify its function → Choose the correct connector → Check statement word order → Check meaning → Rewrite.",
    theory: {
      definition: "Mệnh đề danh từ (Noun clause) là một mệnh đề hoàn chỉnh (S + V) đóng vai trò như một danh từ trong câu (làm chủ ngữ hoặc tân ngữ), thường dùng để diễn đạt ý kiến, niềm tin, sự thật hoặc câu hỏi gián tiếp.",
      whenToUse: "Rất hữu ích trong IELTS Writing Task 2 khi trình bày quan điểm (*Many people believe that...*), nhấn mạnh giải pháp (*What governments need to do is...*), hoặc nêu sự chưa chắc chắn (*It is unclear whether...*).",
      howToUse: "Sử dụng 3 từ nối cốt lõi (PDF p. 27): **that** (giới thiệu ý kiến/sự thật), **what** (mang nghĩa 'điều mà / những gì mà' = *the thing(s) that*), và **whether/if** (giới thiệu câu hỏi gián tiếp Yes/No). **Quy tắc tối quan trọng**: Luôn dùng trật tự từ của câu khẳng định (**S + V**), tuyệt đối KHÔNG đảo ngữ như câu hỏi trực tiếp.",
      structures: [
        { label: "that + Clause (Idea/Fact)", formula: "S + believe / argue / suggest + that + S + V", note: "Many people believe that education should be free." },
        { label: "what + Clause ('The thing that')", formula: "What + S + V + is/are + Noun / (to) V", note: "What governments need to do is improve public transport." },
        { label: "whether / if (Indirect Question)", formula: "It is unclear / Researchers investigate + whether/if + S + V", note: "Dùng trật tự S + V, KHÔNG đảo trợ động từ lên trước S!" }
      ],
      examples: [
        { en: "Many people believe **that education should be free**.", vi: "Nhiều người tin rằng giáo dục nên được miễn phí. (that giới thiệu quan điểm).", isOriginal: true },
        { en: "**What governments need to do** is improve public transport.", vi: "Điều mà chính phủ cần làm là cải thiện giao thông công cộng. (what = the thing that).", isOriginal: true },
        { en: "It is unclear **whether this policy will work**.", vi: "Vẫn chưa rõ liệu chính sách này có hiệu quả hay không. (Câu hỏi gián tiếp).", isOriginal: true },
        { en: "I don't know **where the school is**.", vi: "Tôi không biết ngôi trường nằm ở đâu. (Trật tự câu khẳng định: the school is).", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "People wonder whether will this policy work.", right: "People wonder whether this policy will work.", reason: "Sau whether/if phải dùng trật tự câu khẳng định (S + V: this policy will work), không đảo 'will' lên trước chủ ngữ." },
        { wrong: "I don't know where is the school.", right: "I don't know where the school is.", reason: "Câu hỏi gián tiếp không đảo động từ 'is' lên trước 'the school'." },
        { wrong: "People believe what education is important.", right: "People believe that education is important.", reason: "Không dùng 'what' thay cho 'that' để giới thiệu một sự thật/ý kiến hoàn chỉnh; 'what' có nghĩa là 'cái gì / điều mà'." }
      ],
      comparison: "Phân biệt **that** vs. **what** (PDF p. 86): *People believe **that** education is important* (nối với một mệnh đề đầy đủ ý nghĩa) vs. ***What** students need is more practical training* (bản thân *what* đóng vai trò như 'the thing that' làm tân ngữ của *need*). Ngoài ra lưu ý: *'What governments should improve public transport.'* là câu thiếu (fragment) vì thiếu động từ chính của cả câu!",
      quickNotes: [
        "Mẹo kiểm tra: Có thể thay cả mệnh đề danh từ bằng từ 'this' hoặc 'something' không? (Many people believe [that...] = Many people believe [this]).",
        "Mệnh đề danh từ bắt đầu bằng 'What...' làm chủ ngữ luôn cần một động từ chính (is/are/remains...) ở phía sau."
      ]
    },
    practice: {
      topic: "Online education and public policy",
      modelSentences: [
        "Many people believe that online education can improve access to learning.",
        "What students need is greater flexibility in their study schedules.",
        "It is unclear whether online courses can provide the same level of interaction as traditional classes.",
        "Researchers are investigating whether online learning affects students' motivation."
      ],
      noticeQuestions: [
        "1. Gạch chân các mệnh đề danh từ bắt đầu bằng 'that', 'what', 'whether' trong 4 câu trên. Trong câu 2, mệnh đề 'What students need' đóng vai trò gì trong câu?",
        "2. Trong câu 3 ('whether online courses can provide...'), trợ động từ 'can' đứng trước hay sau chủ ngữ 'online courses'?",
        "3. Sự khác nhau về nghĩa giữa 'that' (câu 1) và 'what' (câu 2) là gì?"
      ],
      discoverPrompts: [
        { label: "I use that to introduce ________; what to mean ________; whether/if to introduce ________.", placeholder: "an idea/fact; the thing(s) that; an indirect yes/no question..." },
        { label: "In a noun clause, I use ________ word order (not question word order).", placeholder: "statement..." }
      ],
      discoverCheckRule: "Noun clause hoạt động như một danh từ trong câu. that → idea/fact | what → 'the thing(s) that' | whether/if → indirect yes/no question. Luôn dùng trật tự từ câu khẳng định (S + V).",
      recallItems: [
        { id: "r1", type: "mcq", question: "Chọn câu đúng trật tự từ:", options: ["I don't know whether the policy will work.", "I don't know whether will the policy work."], answer: "I don't know whether the policy will work.", explanation: "Câu hỏi gián tiếp giữ nguyên trật tự S + V." },
        { id: "r2", type: "mcq", question: "Chọn từ nối đúng: ________ young people need today is practical career guidance.", options: ["What", "That", "Whether"], answer: "What", explanation: "'What' = 'The thing that' làm chủ ngữ của 'is'." },
        { id: "r3", type: "mcq", question: "Chọn từ nối đúng: Many researchers argue ________ technology will transform education.", options: ["that", "what", "where"], answer: "that", explanation: "Giới thiệu một quan điểm/ý kiến hoàn chỉnh." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Hoàn thành câu với mệnh đề danh từ bắt đầu bằng 'that' (Band 6.0): Many people believe that ________.", sampleAnswer: "Many people believe that governments should invest more in public education.", hint: "that + S + V." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Hoàn thành câu với 'What...' (Band 6.0): What governments need to do is ________.", sampleAnswer: "What governments need to do is improve public transport infrastructure.", hint: "Sau 'is' dùng động từ nguyên mẫu hoặc cụm danh từ." },
        { id: "g3", band: "6.0", type: "construction", prompt: "Hoàn thành câu với 'whether' (Band 6.0): It is unclear whether ________.", sampleAnswer: "It is unclear whether this new regulation will reduce traffic congestion.", hint: "whether + S + V (không đảo ngữ)." },
        { id: "g4", band: "6.5", type: "correction", prompt: "Sửa lỗi trật tự từ (Band 6.5): Researchers are investigating how can air pollution be reduced in major cities.", answer: "Researchers are investigating how air pollution can be reduced in major cities.", hint: "Đưa 'can' về sau chủ ngữ 'air pollution'." },
        { id: "g5", band: "6.5", type: "correction", prompt: "Sửa lỗi dùng 'what' thay 'that' (Band 6.5): Many experts agree what regular exercise improves mental health.", answer: "Many experts agree that regular exercise improves mental health.", hint: "Dùng 'that' để giới thiệu sự thật/quan điểm." },
        { id: "g6", band: "6.5", type: "fill", prompt: "________ makes online learning attractive to working adults is its flexibility.", answer: "What", hint: "Đóng vai trò chủ ngữ mang nghĩa 'Điều mà...'." },
        { id: "g7", band: "6.5", type: "correction", prompt: "Sửa lỗi câu thiếu (Band 6.5): What schools should teach students financial management.", answer: "What schools should teach students is financial management. (or: Schools should teach students financial management.)", hint: "Mệnh đề 'What schools should teach students' mới chỉ là chủ ngữ, cần động từ chính 'is'." },
        { id: "g8", band: "7.0", type: "mcq", prompt: "Chọn câu chuẩn xác ngữ pháp (Band 7.0):", options: ["The public wants to know whether will the new tax reduce plastic waste.", "The public wants to know whether the new tax will reduce plastic waste.", "The public wants to know that the new tax will reduce plastic waste."], answer: "The public wants to know whether the new tax will reduce plastic waste.", explanation: "'wants to know' đi với câu hỏi gián tiếp 'whether + S + V'." },
        { id: "g9", band: "7.0", type: "construction", prompt: "Viết 1 câu (Band 7.0) bắt đầu bằng 'What...' làm chủ ngữ để đề xuất giải pháp cho vấn đề ô nhiễm đô thị.", sampleAnswer: "What urban planners must prioritise is the expansion of green spaces and public transit.", hint: "What + S + V + is + Noun phrase." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 2 câu liên kết về công nghệ giáo dục (Band 7.0), sử dụng cả 'that' và 'whether' một cách tự nhiên.", sampleAnswer: "Educators acknowledge that digital tools can enhance classroom engagement. However, it remains uncertain whether these tools improve long-term academic performance.", hint: "Kiểm tra trật tự S + V sau whether." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'Government policies or Technology in education'. Naturally use 2–3 noun clauses (including 'that' for an opinion/fact, and 'what' or 'whether/if').",
      checklist: [
        "Tôi đã phân biệt đúng that (ý kiến/sự thật), what (điều mà), và whether/if (câu hỏi gián tiếp) chưa?",
        "Trong mệnh đề danh từ của tôi, trật tự từ đã là S + V (câu khẳng định) thay vì đảo ngữ câu hỏi chưa?",
        "Nếu câu bắt đầu bằng 'What...', tôi đã có động từ chính cho cả câu chưa?"
      ]
    }
  },

  // ===================== TOPIC 11 =====================
  {
    id: 11,
    stage: 2,
    code: "11",
    title: "Conditionals",
    viTitle: "Câu điều kiện (Loại 0, 1, 2, 3)",
    pdfPages: "PDF pp. 28–29 (Lý thuyết), pp. 87–95 (Bài tập)",
    errorCategory: "Sentence structure",
    coreHabit: "Decide the meaning → Choose the conditional type → Check the if-clause → Check the result clause → Check logic → Rewrite.",
    theory: {
      definition: "Câu điều kiện (Conditionals) dùng để diễn đạt một điều kiện (If-clause) và kết quả có thể xảy ra (Main clause) nếu điều kiện đó được đáp ứng.",
      whenToUse: "Trước khi chọn công thức câu điều kiện, hãy xác định **ý nghĩa thực tế** bạn muốn nói (PDF p. 29): Sự thật chung (Zero), Khả năng có thật ở tương lai (First), Giả định không có thật/khó xảy ra ở hiện tại (Second), hay Giả định trái với quá khứ (Third).",
      howToUse: "Không trộn lẫn công thức giữa các loại câu điều kiện. **Quy tắc cốt lõi**: Trong câu điều kiện thông thường, tuyệt đối KHÔNG dùng *would* hoặc *will* ngay sau *if*.",
      structures: [
        { label: "Zero Conditional (General Truth)", formula: "If + Present Simple, Present Simple", note: "Sự thật chung, quy luật luôn đúng." },
        { label: "First Conditional (Real Future)", formula: "If + Present Simple, will / can / may + V(bare)", note: "Điều kiện có khả năng thực sự xảy ra ở hiện tại/tương lai." },
        { label: "Second Conditional (Hypothetical Present)", formula: "If + Past Simple (were), would / could + V(bare)", note: "Tình huống giả định, không có thật hoặc khó xảy ra ở hiện tại (were không mang nghĩa quá khứ)." },
        { label: "Third Conditional (Imaginary Past)", formula: "If + Past Perfect (had + V3), would / could + have + V3", note: "Giả định một điều không xảy ra trong quá khứ và kết quả khác trong quá khứ." }
      ],
      examples: [
        { en: "If people **exercise**, they **feel** healthier.", vi: "Nếu mọi người tập thể dục, họ cảm thấy khỏe mạnh hơn. (Zero - Quy luật chung).", isOriginal: true },
        { en: "If governments **invest** more, public transport **will improve**.", vi: "Nếu chính phủ đầu tư nhiều hơn, giao thông công cộng sẽ được cải thiện. (First - Khả năng thực tế).", isOriginal: true },
        { en: "If I **were** the government, I **would invest** more.", vi: "Nếu tôi là chính phủ, tôi sẽ đầu tư nhiều hơn. (Second - Giả định không có thật ở hiện tại).", isOriginal: true },
        { en: "If the government **had acted** earlier, the problem **would have been** less serious.", vi: "Nếu chính phủ đã hành động sớm hơn, vấn đề có lẽ đã ít nghiêm trọng hơn. (Third - Giả định quá khứ).", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "If governments will invest, transport would improve.", right: "If governments invest, transport will improve. (hoặc: If governments invested, transport would improve.)", reason: "Trộn sai cấu trúc giữa câu điều kiện loại 1 và loại 2." },
        { wrong: "If governments would invest more, transport would improve.", right: "If governments invested more, transport would improve.", reason: "Không dùng 'would' trực tiếp trong mệnh đề 'If'." },
        { wrong: "Hiểu nhầm 'were' trong Second Conditional là thì quá khứ.", right: "'were' ở đây thể hiện tình huống giả định ở hiện tại.", reason: "Trong văn viết trang trọng, dùng 'were' cho cả I/he/she/it." }
      ],
      comparison: "So sánh **First** vs. **Second Conditional** (PDF p. 28): *If the government **invests** more, public transport **will** improve* (người viết tin rằng việc đầu tư có khả năng thực sự xảy ra) vs. *If the government **invested** more, public transport **would** improve* (người viết chỉ đang giả định/tưởng tượng một kịch bản ít khả năng hoặc chưa có thật hiện nay).",
      quickNotes: [
        "Nếu mệnh đề 'If' đứng đầu câu, luôn có dấu phẩy ngăn cách với mệnh đề chính.",
        "Thì quá khứ đơn trong loại 2 KHÔNG nói về quá khứ, mà nói về độ giả định (hypothetical)."
      ]
    },
    practice: {
      topic: "Public transport and government policy",
      modelSentences: [
        "If people use public transport regularly, they can reduce traffic congestion.",
        "If governments invest more in public transport, traffic will become less severe.",
        "If public transport were more reliable, more people would choose it.",
        "If the government had improved the system earlier, fewer people would have relied on private cars."
      ],
      noticeQuestions: [
        "1. So sánh dạng động từ ở mệnh đề 'If' và mệnh đề kết quả trong 4 câu trên: câu nào diễn tả một sự thật chung, và câu nào diễn tả một kịch bản giả định ở hiện tại?",
        "2. Trong câu 3 ('If public transport were more reliable...'), từ 'were' có nghĩa là giao thông công cộng đã từng đáng tin cậy trong quá khứ không?",
        "3. Câu 4 ('had improved... would have relied') nói về mốc thời gian nào và có thể thay đổi được thực tế đó không?"
      ],
      discoverPrompts: [
        { label: "First conditional: If + ________ → ________.", placeholder: "present simple → will + base verb..." },
        { label: "Second conditional: If + ________ → ________.", placeholder: "past simple → would + base verb..." }
      ],
      discoverCheckRule: "Zero: If + present → present | First: If + present → will + V | Second: If + past → would + V (hypothetical present) | Third: If + had + V3 → would have + V3 (imaginary past). Không dùng 'would' ngay sau 'if'.",
      recallItems: [
        { id: "r1", type: "mcq", question: "Xác định loại câu điều kiện: 'If public transport were more affordable, more people would use it.'", options: ["Second conditional (Giả định hiện tại)", "First conditional", "Third conditional"], answer: "Second conditional (Giả định hiện tại)", explanation: "If + past simple (were), would + base verb." },
        { id: "r2", type: "mcq", question: "Chọn câu đúng ngữ pháp:", options: ["If governments invested more, public transport would improve.", "If governments would invest more, public transport would improve.", "If governments will invest more, public transport would improve."], answer: "If governments invested more, public transport would improve.", explanation: "Không dùng 'would' trong mệnh đề If, và không trộn loại 1 với loại 2." },
        { id: "r3", type: "mcq", question: "If the government ________ earlier, the environmental crisis would have been avoided.", options: ["had acted", "acted", "would act"], answer: "had acted", explanation: "Third conditional: If + had + V3." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Hoàn thành câu điều kiện loại 0 (Sự thật chung - Band 6.0): If people ________, they ________.", sampleAnswer: "If people eat too much fast food, they gain weight.", hint: "If + hiện tại đơn, hiện tại đơn." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Hoàn thành câu điều kiện loại 1 (Khả năng tương lai - Band 6.0): If the government introduces ________, ________.", sampleAnswer: "If the government introduces stricter traffic laws, road accidents will decrease.", hint: "If + hiện tại đơn, will + V." },
        { id: "g3", band: "6.0", type: "construction", prompt: "Hoàn thành câu điều kiện loại 2 (Giả định hiện tại - Band 6.0): If your city were ________, ________.", sampleAnswer: "If my city were less polluted, more people would cycle to work.", hint: "If + were, would + V." },
        { id: "g4", band: "6.5", type: "correction", prompt: "Sửa lỗi trộn câu điều kiện (Band 6.5): If schools will provide free laptops, students would study more effectively.", answer: "If schools provide free laptops, students will study more effectively. (or: If schools provided free laptops, students would study more effectively.)", hint: "Đưa về cùng loại 1 hoặc cùng loại 2." },
        { id: "g5", band: "6.5", type: "fill", prompt: "If authorities ________ (not / address) plastic waste soon, marine ecosystems will suffer severe damage.", answer: "do not address", hint: "First conditional: If + present simple." },
        { id: "g6", band: "6.5", type: "fill", prompt: "If local councils ________ (build) more cycle lanes ten years ago, fewer residents would have bought cars.", answer: "had built", hint: "Third conditional ('ten years ago'): If + had + V3." },
        { id: "g7", band: "6.5", type: "correction", prompt: "Sửa lỗi 'would' sau 'if' (Band 6.5): If companies would offer flexible hours, employee productivity would rise.", answer: "If companies offered flexible hours, employee productivity would rise.", hint: "Bỏ 'would' trong mệnh đề 'If', chia quá khứ đơn 'offered'." },
        { id: "g8", band: "7.0", type: "mcq", prompt: "Chọn câu diễn tả chính xác tình huống giả định không có thật ở hiện tại (Band 7.0):", options: ["If every citizen owned a private car, urban traffic would completely collapse.", "If every citizen owns a private car, urban traffic would completely collapse.", "If every citizen had owned a private car, urban traffic will collapse."], answer: "If every citizen owned a private car, urban traffic would completely collapse.", explanation: "Giả định không có thật ở hiện tại dùng Second Conditional." },
        { id: "g9", band: "7.0", type: "construction", prompt: "Viết câu điều kiện loại 3 (Band 7.0) về một quyết định trong quá khứ không thể thay đổi và hệ quả khác có thể đã xảy ra.", sampleAnswer: "If governments had invested in renewable energy decades ago, carbon emissions would have been much lower today.", hint: "If + had + V3, would have + V3." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 2 câu liên kết (Band 7.0) phân biệt một khả năng thực tế (First conditional) và một kịch bản giả định (Second conditional).", sampleAnswer: "If the city expands its bus network next year, commuting times will decrease. However, if the entire system were free, tax rates would have to rise significantly.", hint: "Dùng cả loại 1 và loại 2 đúng ngữ cảnh." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'Healthcare, Education, or Environmental policies'. Naturally use 2–3 conditional sentences (including at least one realistic possibility and one hypothetical situation).",
      checklist: [
        "Tôi đã xác định đúng ý nghĩa (sự thật chung / tương lai có thể / giả định hiện tại / giả định quá khứ) trước khi chọn thì chưa?",
        "Tôi có vô tình đặt 'would' hoặc 'will' ngay sau 'if' không?",
        "Thì ở mệnh đề 'If' và mệnh đề chính có khớp đúng cùng một loại câu điều kiện không?"
      ]
    }
  },

  // ===================== TOPIC 12 =====================
  {
    id: 12,
    stage: 2,
    code: "12",
    title: "Modal verbs",
    viTitle: "Động từ khiếm khuyết",
    pdfPages: "PDF pp. 29–31 (Lý thuyết), pp. 95–101 (Bài tập)",
    errorCategory: "Verb tenses",
    coreHabit: "Decide the meaning → Choose the appropriate modal → Check modal + base verb → Check strength → Check naturalness → Rewrite.",
    theory: {
      definition: "Động từ khiếm khuyết (Modal verbs: can, could, may, might, should, must, will) dùng để thể hiện mức độ chắc chắn, khả năng, sự cần thiết, lời khuyên hoặc dự đoán của người viết.",
      whenToUse: "Rất quan trọng trong IELTS Writing để diễn đạt lập luận thận trọng (hedging) hoặc đưa ra đề xuất/giải pháp phù hợp về sắc thái mạnh yếu.",
      howToUse: "Về cấu trúc: Luôn dùng **Modal + base verb** (động từ nguyên mẫu không 'to', không -s, -ed, -ing). Về ý nghĩa: Không dùng các modal như những từ đồng nghĩa thay thế tùy tiện; hãy chọn dựa trên **độ mạnh (strength)** của ý bạn muốn nói.",
      structures: [
        { label: "Base Structure", formula: "S + modal verb + V(bare)", note: "should invest, could reduce, must protect (KHÔNG có 'to' hay '-s')." },
        { label: "Possibility (Khả năng xảy ra)", formula: "may / might / could + V(bare)", note: "may (có khả năng), might (ít chắc chắn hơn), could (một khả năng có thể xảy ra)." },
        { label: "Ability / General Possibility", formula: "can + V(bare)", note: "Public transport can reduce congestion (chức năng/khả năng nói chung)." },
        { label: "Advice vs. Strong Necessity", formula: "should (nên - lời khuyên)  <  must (phải - nghĩa vụ/cần thiết rất mạnh)", note: "Trong IELTS, đừng lạm dụng 'must' chỉ vì nghe có vẻ mạnh hơn." },
        { label: "Strong Prediction", formula: "will + V(bare)", note: "Mức độ chắc chắn cao hơn may/might/could." }
      ],
      examples: [
        { en: "Public transport **can reduce** congestion in large cities.", vi: "Giao thông công cộng có thể làm giảm ùn tắc ở các thành phố lớn. (Khả năng chung).", isOriginal: true },
        { en: "This policy **might be** expensive for smaller cities.", vi: "Chính sách này có thể sẽ tốn kém đối với các thành phố nhỏ hơn. (Dự đoán thận trọng).", isOriginal: true },
        { en: "Governments **should invest** more in public transport.", vi: "Chính phủ nên đầu tư nhiều hơn vào giao thông công cộng. (Đề xuất/lời khuyên).", isOriginal: true },
        { en: "Governments **must protect** vulnerable groups.", vi: "Chính phủ phải bảo vệ các nhóm dễ bị tổn thương. (Sự cần thiết mạnh mẽ).", isOriginal: true },
        { en: "The demand for housing **will increase**.", vi: "Nhu cầu về nhà ở sẽ tăng lên. (Dự đoán chắc chắn).", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "Governments should to invest more. / Public transport can reduces congestion.", right: "Governments should invest more. / Public transport can reduce congestion.", reason: "Sau modal verb luôn là động từ nguyên mẫu không 'to', không chia -s/-ed/-ing." },
        { wrong: "Governments must provide free university education. (khi chỉ muốn gợi ý giải pháp)", right: "Governments should provide free university education.", reason: "'must' thể hiện nghĩa vụ bắt buộc quá mạnh; với giải pháp gợi ý trong IELTS nên dùng 'should'." },
        { wrong: "Lặp lại 'should' trong 4 câu liên tiếp.", right: "Kết hợp cấu trúc hoặc đổi sang 'must also ensure / could consider'.", reason: "Đúng ngữ pháp nhưng thiếu tự nhiên (repetitive)." }
      ],
      comparison: "Thang đo mức độ khuyến nghị (PDF p. 97): **Governments could invest more** (một phương án có thể cân nhắc) → **Governments should invest more** (lời khuyên hợp lý, nên làm) → **Governments must invest more** (nghĩa vụ cấp bách, bắt buộc).",
      quickNotes: [
        "Trong IELTS Writing Task 2, dùng 'may / might / could' giúp lập luận học thuật khách quan, tránh khẳng định cực đoan.",
        "Kiểm tra nhanh: Sau modal verb là động từ nguyên thể trần (base verb)."
      ]
    },
    practice: {
      topic: "Public transport and urban planning",
      modelSentences: [
        "Public transport can reduce traffic congestion in large cities.",
        "Better infrastructure could encourage more people to use buses and trains.",
        "This policy might be expensive for smaller cities.",
        "Governments should invest more in public transport.",
        "They must also ensure that the system is safe and reliable."
      ],
      noticeQuestions: [
        "1. Gạch chân tất cả modal verbs trong 5 câu trên. Động từ đứng ngay sau chúng ở dạng nào?",
        "2. So sánh 'should' (câu 4) và 'must' (câu 5): từ nào thể hiện mức độ bắt buộc/cần thiết mạnh hơn?",
        "3. Trong câu 3, tại sao tác giả dùng 'might' thay vì 'will' khi nói về chi phí cho các thành phố nhỏ?"
      ],
      discoverPrompts: [
        { label: "After a modal verb, I always use ________.", placeholder: "a base verb (without 'to' or '-s')..." },
        { label: "The difference between should and must is ________.", placeholder: "should is advice/recommendation, while must is strong necessity..." }
      ],
      discoverCheckRule: "Modal + base verb. can → ability/general possibility | may/might/could → possibility | should → advice | must → strong necessity | will → strong prediction.",
      recallItems: [
        { id: "r1", type: "mcq", question: "Sửa lỗi sai: 'The government must to protect vulnerable groups.'", options: ["The government must protect vulnerable groups.", "The government must protecting vulnerable groups."], answer: "The government must protect vulnerable groups.", explanation: "Sau modal verb không dùng 'to'." },
        { id: "r2", type: "mcq", question: "Modal nào diễn tả một khả năng chưa chắc chắn (hedging) tốt nhất trong IELTS?", options: ["might / could", "must", "will"], answer: "might / could", explanation: "might/could thể hiện sự thận trọng khi chưa có bằng chứng chắc chắn 100%." },
        { id: "r3", type: "mcq", question: "Sắp xếp từ yếu đến mạnh: could invest → ________ → must invest.", options: ["should invest", "will invest", "can invest"], answer: "should invest", explanation: "could (gợi ý nhẹ) < should (lời khuyên nên làm) < must (bắt buộc)." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Hoàn thành câu diễn tả khả năng chung (Band 6.0): Technology can ________.", sampleAnswer: "Technology can improve access to education for students in remote areas.", hint: "can + base verb." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Hoàn thành câu đưa ra lời khuyên cho chính phủ (Band 6.0): Governments should ________.", sampleAnswer: "Governments should invest more in renewable energy sources.", hint: "should + base verb." },
        { id: "g3", band: "6.0", type: "correction", prompt: "Sửa lỗi dạng động từ (Band 6.0): Public transport can reduces air pollution in cities.", answer: "Public transport can reduce air pollution in cities.", hint: "Bỏ -s sau 'can'." },
        { id: "g4", band: "6.5", type: "fill", prompt: "If air pollution continues to worsen, respiratory illnesses ________ (might / must) increase significantly.", answer: "might", hint: "Dự đoán hệ quả có thể xảy ra." },
        { id: "g5", band: "6.5", type: "mcq", prompt: "Chọn modal phù hợp nhất để đưa ra giải pháp gợi ý hợp lý (Band 6.5): Schools ________ integrate financial literacy into their curriculum.", options: ["should", "must", "will"], answer: "should", explanation: "Đưa ra khuyến nghị hợp lý nên dùng 'should' thay vì 'must'." },
        { id: "g6", band: "6.5", type: "correction", prompt: "Sửa lỗi (Band 6.5): Companies should to provide better training for new employees.", answer: "Companies should provide better training for new employees.", hint: "should + base verb (không có 'to')." },
        { id: "g7", band: "6.5", type: "construction", prompt: "Viết câu nêu một yêu cầu mang tính an toàn bắt buộc đối với nhà chức trách (Band 6.5) dùng 'must'.", sampleAnswer: "Authorities must enforce strict safety regulations on construction sites.", hint: "must + base verb." },
        { id: "g8", band: "7.0", type: "mcq", prompt: "Chọn câu thể hiện lập luận học thuật thận trọng chuẩn Band 7.0:", options: ["Automation could lead to job losses in certain manufacturing sectors.", "Automation will definitely destroy all jobs in the future.", "Automation must destroy jobs in manufacturing."], answer: "Automation could lead to job losses in certain manufacturing sectors.", explanation: "'could' diễn đạt khả năng có cơ sở mà không khẳng định cực đoan." },
        { id: "g9", band: "7.0", type: "construction", prompt: "Viết 1 câu khuyến nghị giải pháp (should) và 1 câu nhấn mạnh nghĩa vụ cấp bách (must) về vấn đề môi trường (Band 7.0).", sampleAnswer: "Governments should encourage recycling programmes, and they must strictly penalise illegal industrial waste dumping.", hint: "Thể hiện rõ sự khác biệt mức độ giữa should và must." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 2–3 câu liên kết về công nghệ AI (Band 7.0) dùng ít nhất 3 modal verbs khác nhau (ví dụ: can, might, should) phù hợp sắc thái.", sampleAnswer: "Artificial intelligence can automate repetitive tasks efficiently. However, over-reliance on AI might reduce critical thinking skills, so educators should teach students how to use these tools responsibly.", hint: "Kiểm tra base verb sau mỗi modal." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'Solutions to urban pollution or Youth employment'. Use 3–4 modal verbs naturally to express possibility (could/might), recommendation (should), and necessity/prediction (must/will).",
      checklist: [
        "Sau mỗi modal verb, tôi đã dùng động từ nguyên mẫu không 'to', không '-s/-ed/-ing' chưa?",
        "Tôi có lạm dụng 'must' khi chỉ muốn đưa ra lời khuyên nhẹ nhàng ('should') không?",
        "Tôi có lặp lại cùng một modal verb quá nhiều lần trong các câu liên tiếp không?"
      ]
    }
  },

  // ===================== TOPIC 13 =====================
  {
    id: 13,
    stage: 2,
    code: "13",
    title: "Passive voice",
    viTitle: "Câu bị động",
    pdfPages: "PDF pp. 31–32 (Lý thuyết), pp. 101–108 (Bài tập)",
    errorCategory: "Verb tenses",
    coreHabit: "Decide the focus → Choose active/passive → Choose the correct tense → Use be + V3 → Check clarity → Rewrite.",
    theory: {
      definition: "Câu bị động (Passive voice) dùng khi người viết muốn tập trung vào **hành động hoặc kết quả (action/result)** thay vì người thực hiện hành động (actor).",
      whenToUse: "Dùng trong 2 trường hợp chính (PDF p. 31): (1) Không biết hoặc không quan trọng ai thực hiện hành động (*The law was introduced in 2020*). (2) Hành động hoặc kết quả quan trọng hơn đối tượng thực hiện (*Millions of tonnes of waste are produced every year*).",
      howToUse: "Công thức cốt lõi: **be + past participle (V3)**. Trong đó, **thì (tense) nằm ở động từ 'be'**, còn động từ chính luôn giữ cố định ở dạng **V3**.",
      structures: [
        { label: "Present Simple Passive", formula: "S + am / is / are + V3", note: "Millions of tonnes of plastic are produced every year." },
        { label: "Past Simple Passive", formula: "S + was / were + V3", note: "The bridge was built in 2010." },
        { label: "Present Perfect Passive", formula: "S + has / have been + V3", note: "Stricter regulations have been introduced." },
        { label: "Modal Passive", formula: "S + modal (can/should/must/will) + be + V3", note: "Plastic waste can be recycled." }
      ],
      examples: [
        { en: "The law **was introduced** in 2020.", vi: "Đạo luật này được ban hành vào năm 2020. (Không cần nêu rõ ai ban hành).", isOriginal: true },
        { en: "Millions of tonnes of waste **are produced** every year.", vi: "Hàng triệu tấn rác thải được tạo ra mỗi năm. (Nhấn mạnh lượng rác thải).", isOriginal: true },
        { en: "Stricter regulations **have been introduced** to reduce plastic consumption.", vi: "Các quy định nghiêm ngặt hơn đã được ban hành để giảm tiêu thụ nhựa.", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "The law introduced in 2020.", right: "The law was introduced in 2020.", reason: "Quên động từ 'be' (was) trong cấu trúc bị động." },
        { wrong: "The law was introduce in 2020. / The bridge was build in 2010.", right: "The law was introduced in 2020. / The bridge was built in 2010.", reason: "Sau 'be' phải dùng Past Participle (V3: introduced, built), không dùng dạng nguyên mẫu hay quá khứ đơn." },
        { wrong: "Lạm dụng câu bị động cho mọi câu.", right: "Dùng câu chủ động khi chủ thể thực hiện hành động là trọng tâm.", reason: "Không phải câu nào cũng cần bị động; lạm dụng làm bài viết nặng nề, thiếu trực diện." }
      ],
      comparison: "So sánh trọng tâm (PDF p. 32): **Active**: *The government introduced the law in 2020* (Tập trung vào *the government* - người hành động) vs. **Passive**: *The law was introduced in 2020* (Tập trung vào *the law* - đối tượng chịu tác động).",
      quickNotes: [
        "Kiểm tra 3 câu hỏi trước khi viết câu bị động: (1) Có thực sự cần tập trung vào kết quả hơn chủ thể không? (2) Đã có đủ 'be + V3' chưa? (3) 'be' đã chia đúng thì chưa?",
        "Chú ý động từ bất quy tắc: write → written, build → built, make → made."
      ]
    },
    practice: {
      topic: "Plastic waste and environmental regulations",
      modelSentences: [
        "Millions of tonnes of plastic are produced every year.",
        "A large proportion of this waste is thrown away after a single use.",
        "In many countries, stricter regulations have been introduced to reduce plastic consumption.",
        "However, these measures are not always followed by businesses and consumers."
      ],
      noticeQuestions: [
        "1. Gạch chân các cụm động từ bị động (be + V3) trong 4 câu trên. Cho biết 'be' đang được chia ở thì nào trong từng câu?",
        "2. Trong câu 1 và câu 2, tác giả có nhắc đến ai là người sản xuất hay vứt bỏ nhựa không? Tại sao thông tin đó không cần thiết?",
        "3. So sánh: 'Companies produce millions of tonnes of plastic' vs. 'Millions of tonnes of plastic are produced' — trọng tâm câu thay đổi thế nào?"
      ],
      discoverPrompts: [
        { label: "I use the passive voice when I want to focus on ________ rather than ________.", placeholder: "the action or result; who performs it..." },
        { label: "The basic structure is: ________ + ________ (past participle).", placeholder: "be + V3..." }
      ],
      discoverCheckRule: "Passive voice = be + past participle (V3). Thì nằm ở động từ 'be' (is/are, was/were, has/have been, modal + be). Chỉ dùng khi hành động/kết quả quan trọng hơn chủ thể.",
      recallItems: [
        { id: "r1", type: "mcq", question: "Sửa lỗi sai: 'The policy introduced in 2020 reduced pollution.'", options: ["The policy was introduced in 2020 and reduced pollution.", "The policy was introduce in 2020."], answer: "The policy was introduced in 2020 and reduced pollution.", explanation: "Thiếu động từ 'was' cho cấu trúc bị động." },
        { id: "r2", type: "mcq", question: "Trong cụm 'have been introduced', thành phần nào mang thì Present Perfect?", options: ["have been", "introduced"], answer: "have been", explanation: "Thì luôn nằm ở trợ động từ/động từ 'be'; động từ chính luôn ở dạng V3." },
        { id: "r3", type: "mcq", question: "Chọn dạng V3 đúng: The new hospital was ________ in 2022.", options: ["built", "build", "builded"], answer: "built", explanation: "Quá khứ phân từ của 'build' là 'built'." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "transformation", prompt: "Chuyển sang câu bị động (Band 6.0): Companies produce millions of tonnes of plastic every year.", sampleAnswer: "Millions of tonnes of plastic are produced every year.", hint: "are + V3 (produced)." },
        { id: "g2", band: "6.0", type: "fill", prompt: "A large amount of household waste ________ (recycle) in developed countries nowadays.", answer: "is recycled", hint: "'A large amount of waste' là chủ ngữ số ít ở hiện tại." },
        { id: "g3", band: "6.0", type: "fill", prompt: "Strict environmental laws ________ (introduce) by the government in 2019.", answer: "were introduced", hint: "'laws' số nhiều + 'in 2019' (quá khứ)." },
        { id: "g4", band: "6.5", type: "correction", prompt: "Sửa lỗi bị động (Band 6.5): Many traditional buildings were destroy during the rapid urbanisation.", answer: "Many traditional buildings were destroyed during the rapid urbanisation.", hint: "Sau 'were' phải dùng V3 'destroyed'." },
        { id: "g5", band: "6.5", type: "fill", prompt: "Significant progress ________ (make) in renewable energy technology over the last decade.", answer: "has been made", hint: "'progress' số ít + 'over the last decade' (Present Perfect Passive)." },
        { id: "g6", band: "6.5", type: "fill", prompt: "Single-use plastic bags should ________ (ban) in supermarkets to protect the environment.", answer: "be banned", hint: "Modal passive: should + be + V3." },
        { id: "g7", band: "6.5", type: "correction", prompt: "Sửa lỗi thiếu 'be' (Band 6.5): Thousands of trees cut down every year to clear land for agriculture.", answer: "Thousands of trees are cut down every year to clear land for agriculture.", hint: "Thiếu 'are' trước V3 'cut'." },
        { id: "g8", band: "7.0", type: "mcq", prompt: "Chọn câu sử dụng chủ động/bị động tự nhiên nhất khi muốn nhấn mạnh tác nhân gây ra vấn đề (Band 7.0):", options: ["Excessive car use causes severe air pollution in major cities.", "Severe air pollution in major cities is caused by excessive car use every single day by drivers."], answer: "Excessive car use causes severe air pollution in major cities.", explanation: "Khi nguyên nhân/chủ thể thực hiện quan trọng và trực diện, câu chủ động rõ ràng và tự nhiên hơn." },
        { id: "g9", band: "7.0", type: "construction", prompt: "Viết 2 câu về cùng chủ đề giáo dục (Band 7.0): 1 câu chủ động (nhấn mạnh nhà trường/giáo viên) và 1 câu bị động (nhấn mạnh chương trình học được thiết kế).", sampleAnswer: "Universities regularly update their curricula to meet industry demands. In particular, practical modules have been introduced to improve graduate employability.", hint: "Kết hợp linh hoạt Active và Passive." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 2 câu liên kết mô tả một quy trình hoặc chính sách (Band 7.0), sử dụng ít nhất 2 thì bị động khác nhau.", sampleAnswer: "After plastic waste is collected from households, it is sorted at recycling centres. Recently, advanced sorting machines have been installed to increase efficiency.", hint: "Ví dụ: Present simple passive + Present perfect passive." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'How waste is managed or How a policy is implemented'. Use 2–3 passive structures naturally across different tenses where appropriate, and keep active voice where the actor is important.",
      checklist: [
        "Tôi có thực sự cần dùng bị động ở câu này (tập trung vào hành động/kết quả) không?",
        "Tôi đã viết đủ cấu trúc 'be + V3' (không quên 'be' và không dùng nhầm V1/V2 thay cho V3) chưa?",
        "Động từ 'be' đã được chia đúng thì và hòa hợp với chủ ngữ chưa?"
      ]
    }
  },

  // ===================== STAGE 3: REFINEMENT AND FLEXIBILITY =====================
  // ===================== TOPIC 14 =====================
  {
    id: 14,
    stage: 3,
    code: "14",
    title: "Gerunds and infinitives",
    viTitle: "Danh động từ (V-ing) và động từ nguyên mẫu có 'to' (to + V)",
    pdfPages: "PDF pp. 33–34 (Lý thuyết), pp. 108–115 (Bài tập)",
    errorCategory: "Word form",
    coreHabit: "Find the trigger → Identify the pattern → Choose V-ing / to + V → Check meaning → Rewrite.",
    theory: {
      definition: "Gerund (V-ing) là dạng động từ thêm -ing hoạt động như một danh từ. Infinitive (to + verb) là dạng động từ nguyên mẫu có 'to', thường dùng để chỉ mục đích hoặc theo sau một số động từ/tính từ nhất định.",
      whenToUse: "Dùng khi một động từ đứng sau giới từ, sau một động từ chính khác, hoặc khi muốn diễn đạt mục đích ('để làm gì').",
      howToUse: "Không có một quy tắc duy nhất cho mọi động từ — cách an toàn nhất là học theo **cụm từ kích hoạt (trigger word + pattern)** (PDF p. 34). Đặc biệt: **Sau mọi giới từ (by, for, without, in, about...) luôn dùng V-ing**.",
      structures: [
        { label: "Verb + V-ing (Gerund)", formula: "avoid / enjoy / suggest / consider / recommend + V-ing", note: "People should avoid using cars unnecessarily." },
        { label: "Preposition + V-ing", formula: "by / for / without / in / of + V-ing", note: "by using, without spending, useful for reducing, interested in learning." },
        { label: "Infinitive of Purpose", formula: "Clause + to + V(bare) (để làm gì)", note: "Governments should invest more to improve public transport." },
        { label: "Verb + to + V", formula: "want / decide / hope / plan / aim / encourage sb + to + V", note: "Many people want to live in large cities." }
      ],
      examples: [
        { en: "People should **avoid using** cars unnecessarily.", vi: "Mọi người nên tránh sử dụng ô tô một cách không cần thiết. (avoid + V-ing).", isOriginal: true },
        { en: "This is useful **for reducing** pollution.", vi: "Điều này hữu ích cho việc giảm ô nhiễm. (Giới từ for + V-ing).", isOriginal: true },
        { en: "Governments should invest more **to improve** public transport.", vi: "Chính phủ nên đầu tư nhiều hơn để cải thiện giao thông công cộng. (to + V chỉ mục đích).", isOriginal: true },
        { en: "Many people **want to live** in large cities.", vi: "Nhiều người muốn sống ở các thành phố lớn. (want + to V).", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "People should avoid to use cars.", right: "People should avoid using cars.", reason: "'avoid' luôn đi với V-ing, không đi với to + V." },
        { wrong: "Many people want living in cities.", right: "Many people want to live in cities.", reason: "'want' luôn đi với to + V." },
        { wrong: "People are interested to learn English. / This is useful to reducing pollution.", right: "People are interested in learning English. / This is useful for reducing pollution.", reason: "Sau cụm tính từ có giới từ (interested in, useful for) phải dùng V-ing." }
      ],
      comparison: "Lưu ý sắc thái (PDF p. 115): Một số động từ đi được với cả V-ing và to + V nhưng đổi nghĩa. Ví dụ: *I stopped **smoking*** (Tôi bỏ hẳn việc hút thuốc) vs. *I stopped **to smoke*** (Tôi dừng việc đang làm lại để hút thuốc).",
      quickNotes: [
        "3 câu hỏi tự kiểm tra: (1) Trước động từ có giới từ không? → V-ing. (2) Có phải diễn tả mục đích 'để làm gì' không? → to + V. (3) Động từ phía trước yêu cầu mẫu câu nào?",
        "Học thuộc các cặp vàng: avoid + V-ing, suggest + V-ing, want + to V, decide + to V, hope + to V, interested in + V-ing."
      ]
    },
    practice: {
      topic: "Reducing plastic waste",
      modelSentences: [
        "Governments should encourage people to reduce their use of plastic.",
        "People should avoid using single-use plastic products.",
        "Many consumers are interested in learning about environmentally friendly alternatives.",
        "Businesses can reduce waste by changing their production methods.",
        "Some companies hope to develop more sustainable products."
      ],
      noticeQuestions: [
        "1. Gạch chân các dạng V-ing và khoanh tròn các dạng 'to + V' trong 5 câu trên.",
        "2. Từ nào đứng ngay trước 'using' (câu 2), 'learning' (câu 3), và 'changing' (câu 4)?",
        "3. So sánh 'avoid using' và 'hope to develop': tại sao hai động từ này lại kéo theo hai dạng khác nhau?"
      ],
      discoverPrompts: [
        { label: "After a preposition (by, for, without, in), I always use ________.", placeholder: "V-ing (gerund)..." },
        { label: "Patterns: avoid + _____; want + _____; interested in + _____.", placeholder: "V-ing; to + V; V-ing..." }
      ],
      discoverCheckRule: "Gerund (V-ing) đi sau một số động từ (avoid, enjoy, suggest) và sau TẤT CẢ giới từ (by, for, without, interested in). Infinitive (to + V) diễn tả mục đích ('để làm gì') và đi sau các động từ như want, decide, hope, plan.",
      recallItems: [
        { id: "r1", type: "mcq", question: "People should avoid ________ private cars unnecessarily.", options: ["using", "to use", "use"], answer: "using", explanation: "avoid + V-ing." },
        { id: "r2", type: "mcq", question: "Governments can reduce pollution by ________ in public transport.", options: ["investing", "to invest", "invest"], answer: "investing", explanation: "Sau giới từ 'by' phải dùng V-ing." },
        { id: "r3", type: "mcq", question: "Many students want ________ their academic writing skills.", options: ["to improve", "improving", "improve"], answer: "to improve", explanation: "want + to + V." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Hoàn thành câu dùng 'avoid + V-ing' (Band 6.0): People should avoid ________.", sampleAnswer: "People should avoid using single-use plastic bags when shopping.", hint: "avoid + V-ing." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Hoàn thành câu dùng 'want + to V' (Band 6.0): Many young people want ________.", sampleAnswer: "Many young people want to study at prestigious universities abroad.", hint: "want + to + V." },
        { id: "g3", band: "6.0", type: "construction", prompt: "Hoàn thành câu dùng 'by + V-ing' (Band 6.0): Governments can solve traffic congestion by ________.", sampleAnswer: "Governments can solve traffic congestion by improving public bus and train services.", hint: "by + V-ing." },
        { id: "g4", band: "6.5", type: "correction", prompt: "Sửa lỗi mẫu động từ (Band 6.5): Many young people are interested to learn about environmental protection.", answer: "Many young people are interested in learning about environmental protection.", hint: "interested in + V-ing." },
        { id: "g5", band: "6.5", type: "fill", prompt: "Universities should invest more in online libraries ________ (support) distance learners.", answer: "to support", hint: "Diễn tả mục đích ('để hỗ trợ')." },
        { id: "g6", band: "6.5", type: "correction", prompt: "Sửa lỗi sau giới từ (Band 6.5): Students cannot achieve high scores without to practise regularly.", answer: "Students cannot achieve high scores without practising regularly.", hint: "Sau giới từ 'without' dùng V-ing." },
        { id: "g7", band: "6.5", type: "mcq", prompt: "Chọn đáp án đúng (Band 6.5): Experts suggest ________ stricter regulations on factory emissions.", options: ["introducing", "to introduce", "introduce"], answer: "introducing", explanation: "suggest + V-ing." },
        { id: "g8", band: "7.0", type: "construction", prompt: "Viết 1 câu (Band 7.0) kết hợp 2 mẫu khác nhau: 'encourage someone to V' và 'by + V-ing'.", sampleAnswer: "Governments should encourage citizens to recycle more by providing accessible recycling bins in residential areas.", hint: "encourage + O + to V ... by + V-ing." },
        { id: "g9", band: "7.0", type: "correction", prompt: "Sửa lỗi cấu trúc (Band 7.0): Companies hope reducing costs while avoiding to compromise product quality.", answer: "Companies hope to reduce costs while avoiding compromising product quality.", hint: "hope + to V; avoid + V-ing." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 2 câu liên kết về giáo dục hoặc công việc (Band 7.0), sử dụng tự nhiên 3 mẫu gerund/infinitive khác nhau (ví dụ: verb + V-ing, preposition + V-ing, to + V chỉ mục đích).", sampleAnswer: "Many professionals decide to take online courses to upgrade their qualifications. By studying in the evenings, they can avoid disrupting their full-time work schedules.", hint: "decide to take, to upgrade, By studying, avoid disrupting." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'How individuals and governments can protect the environment'. Naturally use 3–4 gerund/infinitive patterns (verb + V-ing, verb + to V, preposition + V-ing, to + V for purpose).",
      checklist: [
        "Tôi đã kiểm tra từ đứng ngay trước động từ để chọn đúng V-ing hay to + V chưa?",
        "Tất cả động từ đứng sau giới từ (by, for, without, in...) của tôi đã ở dạng V-ing chưa?",
        "Tôi có vô tình viết 'avoid to V' hay 'want V-ing' không?"
      ]
    }
  },

  // ===================== TOPIC 15 =====================
  {
    id: 15,
    stage: 3,
    code: "15",
    title: "Reduced relative clauses",
    viTitle: "Mệnh đề quan hệ rút gọn",
    pdfPages: "PDF pp. 35–36 (Lý thuyết), pp. 115–120 (Bài tập)",
    errorCategory: "Sentence structure",
    coreHabit: "Find the noun → Identify active/passive meaning → Choose V-ing/V3 → Check the noun relationship → Check clarity → Rewrite.",
    theory: {
      definition: "Mệnh đề quan hệ rút gọn (Reduced relative clause) là cách lược bỏ đại từ quan hệ (who, which, that) và trợ động từ 'be' để làm câu ngắn gọn, cô đọng và học thuật hơn khi mô tả một danh từ.",
      whenToUse: "Rất hữu ích trong IELTS Academic Writing khi thông tin bổ sung gắn trực tiếp với danh từ và người đọc dễ dàng nhận biết danh từ đó thực hiện hay chịu tác động của hành động.",
      howToUse: "Xác định mối quan hệ giữa **danh từ đứng ngay trước** và động từ trong mệnh đề quan hệ (PDF pp. 35–36): Nếu danh từ **chủ động** thực hiện hành động → dùng **V-ing**. Nếu danh từ **bị động** (chịu tác động) → dùng **V3/-ed**.",
      structures: [
        { label: "Active Reduction (Chủ động)", formula: "Noun + who/which/that + V(active)  →  Noun + V-ing", note: "Students who study regularly → Students studying regularly" },
        { label: "Passive Reduction (Bị động)", formula: "Noun + who/which/that + be + V3/-ed  →  Noun + V3/-ed", note: "The bridge which was built in 1990 → The bridge built in 1990" }
      ],
      examples: [
        { en: "Students **studying regularly** often perform better.", vi: "Những học sinh học tập thường xuyên thường đạt kết quả tốt hơn. (= who study regularly - Chủ động).", isOriginal: true },
        { en: "The bridge **built in 1990** is still in good condition.", vi: "Cây cầu được xây dựng vào năm 1990 vẫn còn trong tình trạng tốt. (= which was built - Bị động).", isOriginal: true },
        { en: "Products **made from recycled materials** are becoming more popular.", vi: "Các sản phẩm được làm từ vật liệu tái chế đang trở nên phổ biến hơn.", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "The bridge building in 1990 is still in good condition.", right: "The bridge built in 1990 is still in good condition.", reason: "Cây cầu không tự xây chính nó (mang nghĩa bị động) nên phải dùng V3 'built', không dùng V-ing." },
        { wrong: "Students studied regularly often perform better.", right: "Students studying regularly often perform better.", reason: "Học sinh chủ động thực hiện việc học nên phải dùng V-ing 'studying'." },
        { wrong: "The government introduced a policy living in rural areas.", right: "The government introduced a policy to support people living in rural areas.", reason: "Cụm rút gọn phải đặt ngay sau danh từ mà nó mô tả hợp lý về nghĩa ('people', không phải 'policy')." }
      ],
      comparison: "Phân biệt với **Participle Clauses (Chủ điểm 16)** (PDF p. 35): *People **living in cities** often have better access to healthcare* (đứng ngay sau danh từ *people* để bổ nghĩa cho *people* → **Reduced relative clause**) vs. ***Living in cities**, people often have better access to healthcare* (đứng tách dấu phẩy ở đầu câu để giải thích lý do/hoàn cảnh cho cả mệnh đề chính → **Participle clause**).",
      quickNotes: [
        "Nếu phần rút gọn quá dài hoặc có nhiều tầng bổ nghĩa gây khó đọc, hãy giữ lại mệnh đề quan hệ đầy đủ.",
        "Luôn hỏi: Danh từ đứng ngay trước thực hiện hành động (V-ing) hay bị tác động (V3)?"
      ]
    },
    practice: {
      topic: "Public transport and urban commuters",
      modelSentences: [
        "Students living in large cities often depend on public transport.",
        "The buses used by commuters are often overcrowded during rush hours.",
        "People using public transport regularly may spend less money on travel.",
        "The new railway line built by the government has reduced traffic congestion."
      ],
      noticeQuestions: [
        "1. Gạch chân các cụm V-ing hoặc V3/-ed bổ nghĩa cho danh từ trong 4 câu trên.",
        "2. Tại sao câu 1 ('Students living...') và câu 3 ('People using...') dùng V-ing, còn câu 2 ('The buses used...') và câu 4 ('The new railway line built...') lại dùng V3/-ed?",
        "3. Nếu viết đầy đủ lại câu 4 với đại từ quan hệ 'which', câu đó sẽ như thế nào?"
      ],
      discoverPrompts: [
        { label: "I reduce an active relative clause using ________.", placeholder: "V-ing..." },
        { label: "I reduce a passive relative clause using ________.", placeholder: "V3 / -ed..." }
      ],
      discoverCheckRule: "Active relative clause (Noun + who/which/that + V) → Noun + V-ing. Passive relative clause (Noun + who/which/that + be + V3) → Noun + V3/-ed. Cụm rút gọn phải mô tả danh từ đứng ngay trước nó.",
      recallItems: [
        { id: "r1", type: "mcq", question: "Xác định nghĩa của cụm rút gọn: 'The scholarships provided by universities help disadvantaged students.'", options: ["Passive (Bị động - V3)", "Active (Chủ động - V-ing)"], answer: "Passive (Bị động - V3)", explanation: "Học bổng được cung cấp bởi trường đại học (which are provided)." },
        { id: "r2", type: "mcq", question: "Rút gọn câu sau: 'The buildings that were constructed recently are more energy-efficient.'", options: ["The buildings constructed recently are more energy-efficient.", "The buildings constructing recently are more energy-efficient."], answer: "The buildings constructed recently are more energy-efficient.", explanation: "Mang nghĩa bị động nên rút gọn thành V3 'constructed'." },
        { id: "r3", type: "mcq", question: "Rút gọn câu sau: 'Students who study abroad often gain independence.'", options: ["Students studying abroad often gain independence.", "Students studied abroad often gain independence."], answer: "Students studying abroad often gain independence.", explanation: "Mang nghĩa chủ động nên rút gọn thành V-ing 'studying'." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "transformation", prompt: "Rút gọn mệnh đề quan hệ (Band 6.0): People who work from home may have greater flexibility.", sampleAnswer: "People working from home may have greater flexibility.", hint: "Chủ động → bỏ 'who', đổi 'work' thành 'working'." },
        { id: "g2", band: "6.0", type: "transformation", prompt: "Rút gọn mệnh đề quan hệ (Band 6.0): The policy that was introduced last year has been successful.", sampleAnswer: "The policy introduced last year has been successful.", hint: "Bị động → bỏ 'that was', giữ lại 'introduced'." },
        { id: "g3", band: "6.0", type: "transformation", prompt: "Rút gọn mệnh đề quan hệ (Band 6.0): Students who study at universities in major cities often face high living costs.", sampleAnswer: "Students studying at universities in major cities often face high living costs.", hint: "who study → studying." },
        { id: "g4", band: "6.5", type: "correction", prompt: "Sửa lỗi chủ động/bị động (Band 6.5): The plastic waste producing by households harms marine life.", answer: "The plastic waste produced by households harms marine life.", hint: "Rác thải nhựa bị thải ra (bị động → produced)." },
        { id: "g5", band: "6.5", type: "fill", prompt: "Commuters ________ (use) electric buses contribute to cleaner urban air.", answer: "using", hint: "Commuters chủ động sử dụng xe buýt." },
        { id: "g6", band: "6.5", type: "fill", prompt: "Courses ________ (design) for working adults are usually scheduled in the evenings.", answer: "designed", hint: "Courses được thiết kế (bị động)." },
        { id: "g7", band: "6.5", type: "correction", prompt: "Sửa lỗi rút gọn (Band 6.5): Employees worked long hours often experience burnout.", answer: "Employees working long hours often experience burnout.", hint: "Employees chủ động làm việc nhiều giờ → working." },
        { id: "g8", band: "7.0", type: "correction", prompt: "Sửa lỗi sai danh từ bổ nghĩa (Band 7.0): The government launched a scholarship programme for students living in poverty called 'Future Leaders'.", answer: "The government launched a scholarship programme called 'Future Leaders' for students living in poverty.", hint: "Cụm 'called Future Leaders' phải đứng ngay sau 'scholarship programme'." },
        { id: "g9", band: "7.0", type: "mcq", prompt: "Chọn câu rút gọn chuẩn xác và tự nhiên nhất (Band 7.0):", options: ["Technologies developed in recent years have transformed remote healthcare.", "Technologies developing in recent years by scientists have transformed remote healthcare.", "Technologies which developed in recent years have transformed remote healthcare."], answer: "Technologies developed in recent years have transformed remote healthcare.", explanation: "Technologies được phát triển (bị động) → V3 'developed'." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 2 câu liên kết về công nghệ hoặc môi trường (Band 7.0), sử dụng 1 reduced relative clause chủ động (V-ing) và 1 reduced relative clause bị động (V3).", sampleAnswer: "Companies adopting green technologies often reduce their long-term energy costs. For example, solar panels installed on factory roofs generate clean electricity.", hint: "adopting (chủ động) + installed (bị động)." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'Modern cities or Online education'. Naturally use 2–3 reduced relative clauses (including at least one active V-ing and one passive V3/-ed), ensuring each reduced clause clearly modifies the noun immediately before it.",
      checklist: [
        "Cụm rút gọn của tôi có đứng ngay sau danh từ mà nó mô tả không?",
        "Nếu danh từ thực hiện hành động, tôi đã dùng V-ing chưa? Nếu danh từ chịu tác động, tôi đã dùng V3/-ed chưa?",
        "Cụm rút gọn có gọn gàng và dễ hiểu hơn mệnh đề quan hệ đầy đủ không?"
      ]
    }
  },

  // ===================== TOPIC 16 =====================
  {
    id: 16,
    stage: 3,
    code: "16",
    title: "Participle clauses",
    viTitle: "Mệnh đề phân từ",
    pdfPages: "PDF pp. 37–38 (Lý thuyết), pp. 120–127 (Bài tập)",
    errorCategory: "Sentence structure",
    coreHabit: "Find the implied subject → Identify the relationship → Choose V-ing/V3/Having + V3 → Check the subject → Check clarity → Rewrite.",
    theory: {
      definition: "Mệnh đề phân từ (Participle clause) dùng để rút gọn một mệnh đề phụ nhằm làm câu cô đọng và tự nhiên hơn, đồng thời thể hiện mối quan hệ về thời gian, lý do hoặc kết quả giữa hai hành động/tình huống.",
      whenToUse: "Dùng trong IELTS Academic Writing khi hai mệnh đề có **cùng một chủ ngữ** và có mối liên hệ chặt chẽ (nguyên nhân, hành động đồng thời, hành động xảy ra trước, hoặc tình huống bị động).",
      howToUse: "Chọn dạng phân từ theo ý nghĩa (PDF pp. 37–38): **V-ing** (chủ động - hành động đồng thời hoặc lý do), **V3/-ed** (bị động), và **Having + V3** (nhấn mạnh hành động đã hoàn thành trước hành động ở mệnh đề chính). **Quy tắc sống còn**: Chủ ngữ ngầm của mệnh đề phân từ BẮT BUỘC phải trùng với chủ ngữ của mệnh đề chính!",
      structures: [
        { label: "Active (Simultaneous / Reason)", formula: "V-ing + ..., S + V", note: "Living in cities, many people have access to better services. (= Because they live...)" },
        { label: "Passive (Reason / Time)", formula: "V3/-ed + ..., S + V", note: "Built in the 19th century, the bridge is a popular tourist attraction." },
        { label: "Earlier Completed Action", formula: "Having + V3 + ..., S + V", note: "Having finished their studies, many students look for jobs. (= After they had finished...)" }
      ],
      examples: [
        { en: "**Walking to work**, she listens to podcasts.", vi: "Trong khi đi bộ đến chỗ làm, cô ấy nghe podcast. (Hai hành động chủ động đồng thời).", isOriginal: true },
        { en: "**Living in cities**, many people have access to better services.", vi: "Vì sống ở thành phố, nhiều người có cơ hội tiếp cận các dịch vụ tốt hơn. (Lý do chủ động).", isOriginal: true },
        { en: "**Built in the 19th century**, the bridge is a popular tourist attraction.", vi: "Được xây dựng vào thế kỷ 19, cây cầu là một điểm du lịch nổi tiếng. (Bị động).", isOriginal: true },
        { en: "**Having finished their studies**, many students look for jobs.", vi: "Sau khi đã hoàn thành việc học, nhiều sinh viên bắt đầu tìm việc. (Xảy ra trước).", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "Living in cities, public transport is convenient.", right: "Living in cities, people often have better access to public transport.", reason: "Lỗi Dangling Participle (Mệnh đề phân từ lơ lửng): 'public transport' không thể thực hiện hành động 'living in cities' — chủ thể phải là 'people'." },
        { wrong: "Building in 1990, the bridge is still in good condition.", right: "Built in 1990, the bridge is still in good condition.", reason: "Cây cầu không tự xây nó (nghĩa bị động) nên phải dùng V3 'Built'." },
        { wrong: "Cố nhồi nhét participle clause vào mọi câu để tỏ ra 'advanced'.", right: "Nếu mối quan hệ không rõ ràng, hãy dùng mệnh đề đầy đủ (because, after, while...).", reason: "Trong IELTS, độ chính xác và rõ ràng luôn quan trọng hơn cấu trúc phức tạp." }
      ],
      comparison: "Kiểm tra chủ ngữ ngầm (PDF p. 38): Nhìn vào danh từ đứng ngay sau dấu phẩy. Trong *'Living in cities, **many people**...'*, *many people* có thể *live in cities* → ĐÚNG. Trong *'Living in cities, **public transport**...'*, *public transport* không thể *live* → SAI.",
      quickNotes: [
        "Luôn tự hỏi: 'Ai là người thực hiện hành động trong cụm V-ing / V3 / Having V3?' — Câu trả lời phải là chủ ngữ ngay sau dấu phẩy.",
        "Chỉ dùng 'Having + V3' khi thực sự cần nhấn mạnh thứ tự trước – sau của hai hành động."
      ]
    },
    practice: {
      topic: "Studying abroad",
      modelSentences: [
        "Living abroad, many students become more independent.",
        "Facing a new culture, they often develop better communication skills.",
        "Having completed their studies, some students decide to work in the country where they studied.",
        "Supported by scholarships, students from disadvantaged backgrounds may have greater access to overseas education."
      ],
      noticeQuestions: [
        "1. Trong cả 4 câu trên, chủ ngữ đứng ngay sau dấu phẩy là ai? Chủ thể đó có khớp với hành động ở mệnh đề phân từ đầu câu không?",
        "2. Tại sao câu 3 dùng 'Having completed' thay vì 'Completing'?",
        "3. Tại sao câu 4 dùng 'Supported' (V3) ở đầu câu?"
      ],
      discoverPrompts: [
        { label: "I use V-ing for ________; V3/-ed for ________; Having + V3 for ________.", placeholder: "active meaning; passive meaning; an earlier completed action..." },
        { label: "The implied subject of the participle clause MUST be the same as ________.", placeholder: "the subject of the main clause..." }
      ],
      discoverCheckRule: "V-ing → active (simultaneous/reason) | V3/-ed → passive | Having + V3 → earlier completed action. Chủ ngữ ngầm của mệnh đề phân từ phải trùng với chủ ngữ của mệnh đề chính.",
      recallItems: [
        { id: "r1", type: "mcq", question: "Câu nào mắc lỗi Dangling Participle (sai chủ ngữ ngầm)?", options: ["Living in large cities, healthcare is often more expensive.", "Living in large cities, many people have access to better healthcare.", "Built in 2020, the facility provides modern services."], answer: "Living in large cities, healthcare is often more expensive.", explanation: "'healthcare' không thể thực hiện hành động 'living in large cities'." },
        { id: "r2", type: "mcq", question: "Xác định ý nghĩa: 'Having completed the course, students can apply for internships.'", options: ["Earlier completed action (Hành động xảy ra trước)", "Passive action", "Simultaneous action"], answer: "Earlier completed action (Hành động xảy ra trước)", explanation: "Having + V3 nhấn mạnh việc hoàn thành khóa học xảy ra trước khi nộp đơn thực tập." },
        { id: "r3", type: "mcq", question: "Chọn dạng đúng: ________ for young people, the programme provides free digital training.", options: ["Designed", "Designing", "Having designed"], answer: "Designed", explanation: "Chương trình được thiết kế (nghĩa bị động) → V3 'Designed'." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Hoàn thành câu với V-ing chủ động (Band 6.0): Working from home, ________.", sampleAnswer: "Working from home, many employees enjoy greater flexibility in their daily schedules.", hint: "Chủ ngữ sau dấu phẩy phải là người làm việc tại nhà (e.g., employees/workers)." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Hoàn thành câu với V3 bị động (Band 6.0): Designed to reduce traffic congestion, the new metro system ________.", sampleAnswer: "Designed to reduce traffic congestion, the new metro system has attracted thousands of daily commuters.", hint: "Mệnh đề chính mô tả kết quả của 'the new metro system'." },
        { id: "g3", band: "6.0", type: "construction", prompt: "Hoàn thành câu với Having + V3 (Band 6.0): Having completed their university degrees, ________.", sampleAnswer: "Having completed their university degrees, many graduates enter a competitive job market.", hint: "Chủ ngữ sau dấu phẩy là 'many graduates / students'." },
        { id: "g4", band: "6.5", type: "correction", prompt: "Sửa lỗi Dangling Participle (Band 6.5): Working long hours every day, stress becomes a common problem.", answer: "Working long hours every day, many employees experience high levels of stress.", hint: "'stress' không thể làm việc nhiều giờ; đổi chủ ngữ thành 'many employees / people'." },
        { id: "g5", band: "6.5", type: "fill", prompt: "________ (Face) rising living costs, many young adults choose to live with their parents.", answer: "Facing", hint: "'many young adults' chủ động đối mặt với chi phí sinh hoạt tăng." },
        { id: "g6", band: "6.5", type: "fill", prompt: "________ (Support) by government grants, local researchers can develop cleaner technologies.", answer: "Supported", hint: "'local researchers' được hỗ trợ (bị động)." },
        { id: "g7", band: "6.5", type: "correction", prompt: "Sửa lỗi chủ động/bị động (Band 6.5): Introducing in 2020, the environmental policy has significantly reduced plastic waste.", answer: "Introduced in 2020, the environmental policy has significantly reduced plastic waste.", hint: "Chính sách được ban hành (bị động → Introduced)." },
        { id: "g8", band: "7.0", type: "mcq", prompt: "Chọn câu sử dụng mệnh đề phân từ chuẩn xác nhất (Band 7.0):", options: ["Having invested heavily in public transport, the city has seen a noticeable drop in traffic congestion.", "Having invested heavily in public transport, traffic congestion has dropped noticeably in the city.", "Investing heavily in public transport, traffic congestion dropped."], answer: "Having invested heavily in public transport, the city has seen a noticeable drop in traffic congestion.", explanation: "'the city' là chủ thể thực hiện việc đầu tư ('Having invested'), còn 'traffic congestion' không thể tự đầu tư." },
        { id: "g9", band: "7.0", type: "transformation", prompt: "Rút gọn mệnh đề phụ bằng Participle Clause (Band 7.0): Because they lack practical work experience, many fresh graduates struggle to find jobs.", sampleAnswer: "Lacking practical work experience, many fresh graduates struggle to find jobs.", hint: "Cùng chủ ngữ 'many fresh graduates' + quan hệ nguyên nhân chủ động → Lacking..." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 2 câu liên kết về giáo dục hoặc công việc (Band 7.0), sử dụng ít nhất 2 loại participle clauses khác nhau (ví dụ: V-ing và Having + V3 hoặc V3).", sampleAnswer: "Equipped with digital skills, modern workers can adapt quickly to technological changes. Having gained international experience, they often secure leadership roles.", hint: "Kiểm tra kỹ chủ ngữ ngay sau dấu phẩy." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'Studying abroad, Remote work, or Urbanisation'. Naturally use 2–3 participle clauses (V-ing, V3/-ed, or Having + V3) and verify that the implied subject matches the main clause subject.",
      checklist: [
        "Danh từ/đại từ đứng ngay sau dấu phẩy có thực sự là chủ thể thực hiện (hoặc chịu tác động) của hành động trong participle clause không?",
        "Tôi đã phân biệt đúng V-ing (chủ động), V3/-ed (bị động) và Having + V3 (xảy ra trước) chưa?",
        "Mối quan hệ giữa hai vế câu có rõ ràng và tự nhiên không?"
      ]
    }
  },

  // ===================== TOPIC 17 =====================
  {
    id: 17,
    stage: 3,
    code: "17",
    title: "Comparatives & superlatives",
    viTitle: "So sánh hơn, so sánh nhất và so sánh bằng",
    pdfPages: "PDF pp. 39–40 (Lý thuyết), pp. 127–133 (Bài tập)",
    errorCategory: "Sentence structure",
    coreHabit: "Identify what I am comparing → Count the items → Choose comparative/superlative → Choose the correct adjective form → Check than/the → Check logical comparison → Rewrite.",
    theory: {
      definition: "Cấu trúc so sánh dùng để đối chiếu người, vật hoặc tình huống nhằm làm rõ sự khác biệt hoặc tương đồng về mức độ, chất lượng, số lượng hay đặc điểm.",
      whenToUse: "Xuất hiện liên tục trong cả IELTS Writing Task 1 (so sánh số liệu) và Task 2 (so sánh giải pháp, phương tiện, lối sống).",
      howToUse: "Đếm số lượng đối tượng so sánh (PDF pp. 39–40): So sánh **2 đối tượng** → dùng **Comparative** (-er + than / more + adj + than / less + adj + than). So sánh **3 đối tượng trở lên** → dùng **Superlative** (the + adj-est / the most + adj). Hai đối tượng ngang bằng → **as + adj + as**.",
      structures: [
        { label: "Comparative (2 items)", formula: "short adj + -er + than  |  more / less + long adj + than", note: "cheaper than, more effective than, less environmentally friendly than." },
        { label: "Superlative (3+ items)", formula: "the + short adj + -est  |  the most / the least + long adj", note: "the cheapest option, the most efficient option." },
        { label: "Equal Comparison", formula: "as + adj + as  |  not as + adj + as", note: "Cycling is as convenient as walking." }
      ],
      examples: [
        { en: "Public transport is **cheaper than** private cars.", vi: "Giao thông công cộng rẻ hơn ô tô cá nhân.", isOriginal: true },
        { en: "This solution is **more effective than** the alternative.", vi: "Giải pháp này hiệu quả hơn phương án còn lại.", isOriginal: true },
        { en: "Cars are **less environmentally friendly than** trains.", vi: "Ô tô thân thiện với môi trường kém hơn tàu hỏa.", isOriginal: true },
        { en: "Public transport is **the most efficient** option.", vi: "Giao thông công cộng là phương án hiệu quả nhất (trong 3+ phương án).", isOriginal: true },
        { en: "Cycling is **as convenient as** walking for short journeys.", vi: "Đi xe đạp thuận tiện ngang bằng đi bộ cho các quãng đường ngắn.", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "more cheaper / more easier", right: "cheaper / easier", reason: "Không dùng 'more' trước tính từ ngắn đã thêm đuôi '-er' (Double comparative)." },
        { wrong: "Public transport is cheaper private cars. / This is most effective option.", right: "Public transport is cheaper than private cars. / This is the most effective option.", reason: "Quên 'than' sau so sánh hơn khi có vế đối chiếu, và quên 'the' trước so sánh nhất." },
        { wrong: "Of the two options, this is the best.", right: "Of the two options, this is better.", reason: "Khi chỉ có 2 đối tượng, nên dùng so sánh hơn (comparative) thay vì so sánh nhất (superlative)." },
        { wrong: "The cost of buses is cheaper than trains.", right: "The cost of buses is lower than the cost of trains. (hoặc: Travelling by bus is cheaper than travelling by train.)", reason: "Lỗi logic so sánh: không thể so sánh 'chi phí của xe buýt' (cost) với 'tàu hỏa' (trains) — hai đối tượng so sánh phải cùng loại!" }
      ],
      comparison: "Lưu ý tính logic trong so sánh Band 7.0 (PDF p. 131): Thay vì viết chung chung *'Cars are better than public transport'*, hãy nêu rõ tiêu chí so sánh (*'Cars are more convenient than public transport for people living in suburban areas'*).",
      quickNotes: [
        "Kiểm tra 2 đối tượng được so sánh có cùng bản chất/loại với nhau không (cost với cost, travelling với travelling).",
        "Tính từ 2 âm tiết tận cùng bằng -y (easy, healthy) chuyển thành -ier / -iest (easier, the healthiest)."
      ]
    },
    practice: {
      topic: "Forms of transport",
      modelSentences: [
        "Travelling by bus is cheaper than travelling by taxi.",
        "Trains are generally more comfortable than buses on long journeys.",
        "Cycling is less convenient than using public transport for many commuters.",
        "Among these options, trains are the most reliable.",
        "For short journeys, cycling can be as convenient as walking."
      ],
      noticeQuestions: [
        "1. Trong 5 câu trên, câu nào so sánh 2 đối tượng và câu nào so sánh từ 3 đối tượng trở lên?",
        "2. Tại sao câu 1 dùng 'cheaper than' trong khi câu 2 lại dùng 'more comfortable than'?",
        "3. Trong câu 1, tác giả so sánh 'Travelling by bus' với 'travelling by taxi' (chứ không viết 'Travelling by bus is cheaper than a taxi'). Tại sao?"
      ],
      discoverPrompts: [
        { label: "When I compare two things, I use ________; when I compare three or more things, I use ________.", placeholder: "comparative; superlative..." },
        { label: "To show a lower degree, I use ________; to show equal degree, I use ________.", placeholder: "less + adj + than; as + adj + as..." }
      ],
      discoverCheckRule: "2 items → comparative (-er + than / more + adj + than / less + adj + than). 3+ items → superlative (the + -est / the most + adj). Equal → as + adj + as. Không dùng 'more + adj-er' và phải so sánh hai đối tượng cùng loại.",
      recallItems: [
        { id: "r1", type: "mcq", question: "Sửa lỗi sai: 'This solution is more cheaper than the alternative.'", options: ["This solution is cheaper than the alternative.", "This solution is most cheaper than the alternative."], answer: "This solution is cheaper than the alternative.", explanation: "Không dùng 'more' trước tính từ đã có '-er'." },
        { id: "r2", type: "mcq", question: "Sửa lỗi sai: 'Cycling is as convenient than walking.'", options: ["Cycling is as convenient as walking.", "Cycling is more convenient as walking."], answer: "Cycling is as convenient as walking.", explanation: "Cấu trúc so sánh bằng là 'as + adj + as'." },
        { id: "r3", type: "mcq", question: "Chọn câu hợp logic so sánh nhất:", options: ["The cost of living in cities is higher than in rural areas.", "The cost of living in cities is more expensive than rural areas."], answer: "The cost of living in cities is higher than in rural areas.", explanation: "Chi phí (cost) thì cao hơn (higher), không nói 'cost is more expensive than areas'." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Viết câu so sánh 2 phương tiện giao thông hoặc hình thức học tập (Band 6.0): ________ is cheaper / more expensive than ________.", sampleAnswer: "Travelling by public bus is significantly cheaper than owning a private car.", hint: "Đảm bảo 2 vế so sánh cùng loại." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Viết câu diễn đạt mức độ thấp hơn (Band 6.0): ________ is less ________ than ________.", sampleAnswer: "Online learning is less interactive than traditional face-to-face classes.", hint: "less + tính từ dài + than." },
        { id: "g3", band: "6.0", type: "construction", prompt: "Viết câu so sánh nhất cho một nhóm từ 3 đối tượng trở lên (Band 6.0): Among ________, ________ is the ________.", sampleAnswer: "Among all renewable energy sources, solar power is the most accessible for households.", hint: "Nhớ dùng 'the' trước so sánh nhất." },
        { id: "g4", band: "6.5", type: "correction", prompt: "Sửa lỗi so sánh (Band 6.5): Studying online is more easier for students who live far from campus.", answer: "Studying online is easier for students who live far from campus.", hint: "easy → easier (bỏ 'more')." },
        { id: "g5", band: "6.5", type: "fill", prompt: "Public transport is often ________ (environmentally friendly) than private vehicles.", answer: "more environmentally friendly", hint: "Tính từ dài + 'than' → dùng 'more'." },
        { id: "g6", band: "6.5", type: "correction", prompt: "Sửa lỗi so sánh nhất (Band 6.5): Investing in education is most effective way to reduce poverty.", answer: "Investing in education is the most effective way to reduce poverty.", hint: "Thiếu mạo từ 'the' trước 'most effective'." },
        { id: "g7", band: "6.5", type: "construction", prompt: "Viết câu dùng 'as...as' so sánh hai lựa chọn có hiệu quả tương đương (Band 6.5).", sampleAnswer: "For short distances, cycling can be just as fast as driving in congested cities.", hint: "as + adj + as." },
        { id: "g8", band: "7.0", type: "correction", prompt: "Sửa lỗi logic so sánh (Band 7.0): The salary of doctors is higher than teachers.", answer: "The salary of doctors is higher than that of teachers. (or: Doctors earn higher salaries than teachers.)", hint: "So sánh 'mức lương của bác sĩ' với 'mức lương của giáo viên' (that of teachers), không so sánh mức lương với giáo viên." },
        { id: "g9", band: "7.0", type: "correction", prompt: "Sửa lỗi so sánh giữa 2 đối tượng (Band 7.0): Between online classes and traditional classrooms, the former is the most flexible.", answer: "Between online classes and traditional classrooms, the former is more flexible.", hint: "Chỉ có 2 đối tượng ('Between A and B') nên dùng so sánh hơn 'more flexible'." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 2 câu liên kết về giao thông hoặc năng lượng (Band 7.0), kết hợp cả so sánh hơn (comparative), so sánh nhất (superlative), và 'less...than' hoặc 'as...as'.", sampleAnswer: "While electric cars are cleaner than petrol vehicles, they remain less affordable for average consumers. Among urban transport options, modern metro systems are the most sustainable solution.", hint: "Kiểm tra tính logic của các đối tượng được so sánh." }
      ],
      independentPrompt: "Write 5–7 connected sentences comparing different solutions, lifestyles, or modes of transport. Naturally use 3–4 comparison structures (comparative, superlative, less...than, or as...as) with clear, logical comparison criteria.",
      checklist: [
        "Tôi đang so sánh 2 đối tượng (dùng comparative) hay 3+ đối tượng (dùng superlative)?",
        "Tôi đã dùng 'than' sau so sánh hơn và 'the' trước so sánh nhất chưa?",
        "Tôi có vô tình viết 'more + adj-er' (như more cheaper) không?",
        "Hai đối tượng được so sánh có cùng bản chất/loại với nhau không?"
      ]
    }
  },

  // ===================== TOPIC 18 =====================
  {
    id: 18,
    stage: 3,
    code: "18",
    title: "Complex noun phrases",
    viTitle: "Cụm danh từ phức",
    pdfPages: "PDF pp. 41–42 (Lý thuyết), pp. 133–137 (Bài tập)",
    errorCategory: "Sentence structure",
    coreHabit: "Find the main noun → Add useful information → Put modifiers in the correct position → Check what each modifier describes → Check clarity → Remove unnecessary complexity → Rewrite.",
    theory: {
      definition: "Cụm danh từ phức (Complex noun phrase) là một cụm danh từ có một **danh từ chính (head noun)** được mở rộng bằng các từ/cụm từ bổ nghĩa đứng trước hoặc sau để nén nhiều thông tin chính xác vào cùng một câu.",
      whenToUse: "Đây là đặc trưng nổi bật nhất của văn phong học thuật IELTS Band 7.0+, giúp bạn gộp hai câu ngắn rời rạc thành một câu cô đọng, giàu thông tin.",
      howToUse: "Xác định **Head Noun** làm trung tâm, sau đó bổ sung thông tin theo trật tự chuẩn (PDF pp. 41–42): Phía trước danh từ dùng **Adjective + noun** hoặc **Noun + noun**; phía sau danh từ dùng **Prepositional phrase** (of, on, for, in...) hoặc **Relative clause**.",
      structures: [
        { label: "Adjective + Noun", formula: "Determiner + Adjective(s) + Head Noun", note: "an effective public transport system (head noun: system)" },
        { label: "Noun + Noun", formula: "Determiner + Modifier Noun + Head Noun", note: "a government education policy (head noun: policy)" },
        { label: "Noun + Prepositional Phrase", formula: "Head Noun + of / on / for / in + Noun Phrase", note: "the impact of social media on young people (head noun: impact)" },
        { label: "Noun + Relative Clause", formula: "Head Noun + who / which / that + Clause", note: "students who have limited access to education (head noun: students)" }
      ],
      examples: [
        { en: "Governments should build **an effective public transport system**.", vi: "Chính phủ nên xây dựng một hệ thống giao thông công cộng hiệu quả.", isOriginal: true },
        { en: "**The impact of social media on young people** is a major concern.", vi: "Tác động của mạng xã hội đối với giới trẻ là một mối lo ngại lớn.", isOriginal: true },
        { en: "**Students in rural areas with limited access to education** face greater challenges.", vi: "Học sinh ở vùng nông thôn có khả năng tiếp cận giáo dục hạn chế phải đối mặt với nhiều thách thức lớn hơn.", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "a system transport public", right: "a public transport system", reason: "Sai trật tự từ: tính từ và danh từ bổ nghĩa phải đứng trước danh từ chính ('system')." },
        { wrong: "government public transport investment policy", right: "the government's policy on public transport investment", reason: "Ghép quá nhiều danh từ liên tiếp (noun stacking) khiến mối quan hệ ngữ nghĩa khó xác định; nên tách bằng cụm giới từ ('on...')." },
        { wrong: "Nhồi nhét quá nhiều bổ ngữ dài dòng không cần thiết.", right: "Giữ cụm danh từ chính xác và dễ hiểu ngay lần đọc đầu tiên.", reason: "Mục tiêu là 'more precise, not simply longer' (PDF p. 137)." }
      ],
      comparison: "Cách gộp câu bằng Complex Noun Phrase (PDF p. 42): Thay vì viết 2 câu rời rạc *'Many students have limited access to education. These students live in rural areas.'*, ta gói gọn thành chủ ngữ cô đọng: ***Students in rural areas with limited access to education** face greater challenges.*",
      quickNotes: [
        "Công thức tư duy: [Thông tin bổ sung trước] + [DANH TỪ CHÍNH] + [Thông tin bổ sung sau].",
        "Động từ của cả câu phải chia hòa hợp với **Head Noun**, không chia theo các danh từ nằm trong cụm giới từ phía sau!"
      ]
    },
    practice: {
      topic: "Education and universities",
      modelSentences: [
        "Many universities now provide high-quality online courses.",
        "Students can access flexible learning opportunities from home.",
        "Some institutions have introduced specialised training programmes for international students.",
        "Universities that offer flexible courses may attract more working adults."
      ],
      noticeQuestions: [
        "1. Trong cụm 'specialised training programmes for international students' (câu 3), đâu là danh từ chính (head noun)? Thành phần nào đứng trước và thành phần nào đứng sau danh từ chính?",
        "2. Trong cụm 'high-quality online courses' (câu 1), các từ bổ nghĩa đứng trước hay sau danh từ 'courses'?",
        "3. Quan sát câu 4: cách nào được dùng để mở rộng danh từ 'Universities'?"
      ],
      discoverPrompts: [
        { label: "Before a head noun, I can add ________; after a head noun, I can add ________.", placeholder: "adjectives or nouns; prepositional phrases or relative clauses..." },
        { label: "I should not stack too many nouns together because ________.", placeholder: "it makes the relationship unclear and hard to read..." }
      ],
      discoverCheckRule: "[Adjective / Noun] + HEAD NOUN + [Prepositional phrase / Relative clause]. Complex noun phrase giúp câu cô đọng và chính xác, nhưng tránh xếp chồng quá nhiều danh từ liên tiếp.",
      recallItems: [
        { id: "r1", type: "mcq", question: "Xác định Head Noun (danh từ chính) trong cụm: 'the rapid growth of urban populations in developing countries'", options: ["growth", "populations", "countries"], answer: "growth", explanation: "'growth' là danh từ trung tâm được bổ nghĩa bởi 'rapid' và các cụm giới từ phía sau." },
        { id: "r2", type: "mcq", question: "Chọn trật tự từ đúng:", options: ["a comprehensive healthcare system", "a system healthcare comprehensive", "a healthcare system comprehensive"], answer: "a comprehensive healthcare system", explanation: "Tính từ (comprehensive) + danh từ bổ nghĩa (healthcare) + danh từ chính (system)." },
        { id: "r3", type: "mcq", question: "Cách nào diễn đạt cụm 'education quality improvement policy' tự nhiên và rõ ràng nhất?", options: ["a policy to improve the quality of education", "policy education quality improvement"], answer: "a policy to improve the quality of education", explanation: "Tránh xếp chồng 4 danh từ liên tiếp bằng cách dùng cụm động từ/giới từ." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Mở rộng cụm danh từ bằng tính từ (Band 6.0): Governments should invest in ________ (hệ thống giao thông công cộng hiện đại).", sampleAnswer: "Governments should invest in a modern public transport system.", hint: "Determiner + adj + noun + head noun." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Mở rộng cụm danh từ bằng cụm giới từ (Band 6.0): The government should address ________ (tác động của ô nhiễm không khí đối với sức khỏe cộng đồng).", sampleAnswer: "The government should address the impact of air pollution on public health.", hint: "the impact of A on B." },
        { id: "g3", band: "6.0", type: "construction", prompt: "Mở rộng danh từ bằng mệnh đề quan hệ (Band 6.0): Universities ________ (cung cấp các khóa học thực tiễn) can attract more students.", sampleAnswer: "Universities that offer practical courses can attract more students.", hint: "Universities + that/which + V." },
        { id: "g4", band: "6.5", type: "correction", prompt: "Sửa lỗi trật tự từ (Band 6.5): Many cities lack an infrastructure transport reliable.", answer: "Many cities lack reliable transport infrastructure.", hint: "Tính từ 'reliable' và danh từ 'transport' đứng trước 'infrastructure'." },
        { id: "g5", band: "6.5", type: "transformation", prompt: "Gộp 2 câu thành 1 câu dùng Complex Noun Phrase (Band 6.5): Many workers live in suburban areas. They face long daily commutes.", sampleAnswer: "Workers living in suburban areas face long daily commutes. (or: Workers in suburban areas face long daily commutes.)", hint: "Dùng cụm giới từ hoặc mệnh đề quan hệ rút gọn sau 'Workers'." },
        { id: "g6", band: "6.5", type: "correction", prompt: "Cải thiện cụm danh từ xếp chồng quá nhiều từ (Band 6.5): The university international student support service budget has increased.", answer: "The university's budget for international student support services has increased.", hint: "Tách bớt chuỗi danh từ bằng giới từ 'for'." },
        { id: "g7", band: "6.5", type: "fill", prompt: "The ________ (tỷ lệ thất nghiệp ngày càng tăng ở thanh niên) requires urgent government intervention.", answer: "rising rate of youth unemployment (or: increasing youth unemployment rate)", hint: "Head noun: rate." },
        { id: "g8", band: "7.0", type: "construction", prompt: "Viết 1 câu (Band 7.0) sử dụng cụm danh từ kết hợp cả thông tin trước danh từ chính (Adjective + Noun) và sau danh từ chính (Prepositional phrase).", sampleAnswer: "Strict environmental regulations on industrial waste can significantly reduce river pollution.", hint: "Strict environmental (trước) + regulations (chính) + on industrial waste (sau)." },
        { id: "g9", band: "7.0", type: "correction", prompt: "Sửa lỗi hòa hợp động từ với Head Noun của cụm danh từ phức (Band 7.0): The widespread use of digital devices in modern classrooms have changed teaching methods.", answer: "The widespread use of digital devices in modern classrooms has changed teaching methods.", hint: "Head noun là 'use' (số ít) → chia 'has changed'." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 2 câu liên kết về công nghệ hoặc giáo dục (Band 7.0), sử dụng ít nhất 2 complex noun phrases mạch lạc, giàu thông tin nhưng dễ đọc.", sampleAnswer: "The rapid development of artificial intelligence is transforming the modern workplace. Consequently, educational institutions must design specialised training programmes for future graduates.", hint: "Kiểm tra trật tự từ và sự rõ ràng." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'Technology in education or Urban challenges'. Naturally include 3–4 complex noun phrases using different modifiers (adjective + noun, prepositional phrases, relative clauses), keeping them clear and concise.",
      checklist: [
        "Tôi có thể chỉ ngay ra Head Noun (danh từ chính) trong mỗi cụm danh từ phức của mình không?",
        "Các tính từ và danh từ bổ nghĩa đã đứng đúng trật tự trước danh từ chính chưa?",
        "Tôi có tránh được việc ghép quá nhiều danh từ liên tiếp gây rối nghĩa không?"
      ]
    }
  },

  // ===================== TOPIC 19 =====================
  {
    id: 19,
    stage: 3,
    code: "19",
    title: "Parallel structures",
    viTitle: "Cấu trúc song song",
    pdfPages: "PDF pp. 42–44 (Lý thuyết), pp. 138–142 (Bài tập)",
    errorCategory: "Sentence structure",
    coreHabit: "Identify the items → Identify the grammatical form → Keep the forms parallel → Check logical relationship → Check naturalness → Rewrite.",
    theory: {
      definition: "Cấu trúc song song (Parallel structure) là quy tắc giữ cho các thành phần được liệt kê hoặc so sánh với nhau (nối bởi *and, or, but, than*) có **cùng một dạng ngữ pháp**.",
      whenToUse: "Dùng mỗi khi liệt kê nguyên nhân, lợi ích, tác động hoặc giải pháp trong IELTS Writing để câu văn cân đối, nhịp nhàng và dễ đọc.",
      howToUse: "Khoanh tròn các thành phần được nối với nhau bởi *and / or*. Kiểm tra dạng ngữ pháp của thành phần đầu tiên (Noun, V-ing, Base verb, hoặc to + V) và đảm bảo tất cả các thành phần còn lại đều giữ nguyên dạng đó (PDF pp. 42–44).",
      structures: [
        { label: "Noun + Noun + Noun", formula: "N1, N2 and N3", note: "improve education, healthcare and employment." },
        { label: "Base Verb + Base Verb + Base Verb", formula: "Modal / aims to + V1, V2 and V3", note: "aims to reduce pollution, improve transport and create jobs." },
        { label: "V-ing + V-ing + V-ing", formula: "Preposition / involves + V1-ing, V2-ing and V3-ing", note: "by building sports facilities, improving parks and creating routes." },
        { label: "to + V + to + V", formula: "to + V1 and to + V2", note: "plans to reduce costs and to improve efficiency (có thể bỏ 'to' thứ 2)." }
      ],
      examples: [
        { en: "The policy can improve **education, healthcare and employment**.", vi: "Chính sách này có thể cải thiện giáo dục, y tế và việc làm. (Noun + Noun + Noun).", isOriginal: true },
        { en: "The policy aims to **reduce pollution, improve transport and create jobs**.", vi: "Chính sách này nhằm giảm ô nhiễm, cải thiện giao thông và tạo việc làm. (Base verb + Base verb + Base verb).", isOriginal: true },
        { en: "**Stress, lack of sleep and poor diet** can affect concentration.", vi: "Căng thẳng, thiếu ngủ và chế độ ăn uống kém có thể ảnh hưởng đến sự tập trung.", isOriginal: true },
        { en: "Governments can encourage exercise by **building facilities, improving parks and creating safe routes**.", vi: "Chính phủ có thể khuyến khích tập thể dục bằng cách xây dựng cơ sở vật chất, cải thiện công viên và tạo lối đi an toàn.", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "The policy aims to reduce pollution, improving transport and create jobs.", right: "The policy aims to reduce pollution, improve transport and create jobs.", reason: "Trộn lẫn dạng động từ: 'reduce' và 'create' là base verb nhưng 'improving' lại là V-ing." },
        { wrong: "The main benefits are creating jobs, lower costs and that people have better access to services.", right: "The main benefits are job creation, lower costs and better access to services.", reason: "Ba thành phần mang ba dạng khác nhau (V-ing, cụm danh từ, mệnh đề); chuyển tất cả về cụm danh từ." },
        { wrong: "The policy is more effective in reducing costs than to improve services.", right: "The policy is more effective in reducing costs than improving services.", reason: "Hai vế trong phép so sánh phải song song về dạng ngữ pháp (V-ing vs. V-ing)." }
      ],
      comparison: "Lưu ý sự tự nhiên (PDF p. 43 & 142): **Parallel ≠ Lặp lại mọi từ giống hệt nhau**. Khi đã có *to* hoặc *by* trước động từ đầu tiên, bạn không bắt buộc phải lặp lại *to/by* trước từng động từ sau đó (*aims to reduce, improve and create* tự nhiên hơn là lặp lại *to* quá nhiều lần).",
      quickNotes: [
        "Mẹo kiểm tra: Khoanh tròn các ý nối bởi and/or và dán nhãn ngữ pháp (N / V / V-ing) cho từng ý — nếu có 1 ý 'lạc nhóm', hãy sửa lại cho đồng nhất!",
        "Không liệt kê một danh sách quá dài (6–8 ý) trong một câu."
      ]
    },
    practice: {
      topic: "The benefits of exercise and public health",
      modelSentences: [
        "Regular exercise can improve physical health, reduce stress and increase energy levels.",
        "Many people exercise to maintain a healthy weight and improve their fitness.",
        "Exercise can benefit both individuals and communities.",
        "Governments can encourage exercise by building more sports facilities, improving public parks and creating safe walking routes."
      ],
      noticeQuestions: [
        "1. Trong câu 1, 3 cụm động từ đứng sau 'can' có dạng ngữ pháp giống nhau như thế nào?",
        "2. Trong câu 4, tại sao cả 3 động từ 'building', 'improving', 'creating' đều phải chia ở dạng V-ing?",
        "3. Trong câu 2 ('to maintain... and improve...'), tại sao động từ 'improve' không cần thêm 'to' phía trước?"
      ],
      discoverPrompts: [
        { label: "When I connect several items with and/or, the items should have the same ________.", placeholder: "grammatical form..." },
        { label: "If I start a list after a preposition with V-ing, the other items should also be ________.", placeholder: "V-ing..." }
      ],
      discoverCheckRule: "Các thành phần nối với nhau bằng and/or hoặc trong phép so sánh phải có cùng dạng ngữ pháp (Noun + Noun + Noun; Base verb + Base verb + Base verb; V-ing + V-ing + V-ing).",
      recallItems: [
        { id: "r1", type: "mcq", question: "Tìm thành phần phá vỡ cấu trúc song song: 'The policy aims to reduce pollution, improving transport and create jobs.'", options: ["improving transport", "reduce pollution", "create jobs"], answer: "improving transport", explanation: "Phải sửa thành 'improve transport' để song song với 'reduce' và 'create'." },
        { id: "r2", type: "mcq", question: "Chọn dạng đúng: 'The programme focuses on training workers, providing equipment and ________ opportunities.'", options: ["creating", "create", "to create"], answer: "creating", explanation: "Song song với 'training' và 'providing' sau giới từ 'on'." },
        { id: "r3", type: "mcq", question: "Chọn câu tự nhiên và chuẩn cấu trúc song song nhất:", options: ["The government plans to reduce costs, improve efficiency and create jobs.", "The government plans to reduce costs, to improving efficiency and creating jobs."], answer: "The government plans to reduce costs, improve efficiency and create jobs.", explanation: "Ba động từ nguyên mẫu song song sau 'plans to'." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Hoàn thành câu liệt kê 3 danh từ/cụm danh từ (Band 6.0): Regular exercise can improve ________, ________ and ________.", sampleAnswer: "Regular exercise can improve physical health, mental well-being and sleep quality.", hint: "Noun + Noun + Noun." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Hoàn thành câu liệt kê 3 cụm V-ing (Band 6.0): The training programme involves ________, ________ and ________.", sampleAnswer: "The training programme involves attending workshops, completing practical projects and collaborating with mentors.", hint: "involves + V-ing, V-ing and V-ing." },
        { id: "g3", band: "6.0", type: "construction", prompt: "Hoàn thành câu liệt kê 3 động từ nguyên mẫu (Band 6.0): The government can ________, ________ and ________.", sampleAnswer: "The government can subsidise public transport, build more cycle lanes and restrict private cars in city centres.", hint: "can + V(bare), V(bare) and V(bare)." },
        { id: "g4", band: "6.5", type: "correction", prompt: "Sửa lỗi cấu trúc song song (Band 6.5): Online courses allow students to study at their own pace, saving commuting time and access global resources.", answer: "Online courses allow students to study at their own pace, save commuting time and access global resources.", hint: "Đồng nhất về động từ nguyên mẫu sau 'allow students to'." },
        { id: "g5", band: "6.5", type: "correction", prompt: "Sửa lỗi cấu trúc song song (Band 6.5): The main causes of urban stress are heavy traffic, high living costs and working long hours.", answer: "The main causes of urban stress are heavy traffic, high living costs and long working hours.", hint: "Đưa cả 3 về cụm danh từ (Noun + Noun + Noun)." },
        { id: "g6", band: "6.5", type: "fill", prompt: "Universities can prepare students for employment by offering internships, teaching practical skills and ________ (provide) career advice.", answer: "providing", hint: "Song song với 'offering' và 'teaching' sau 'by'." },
        { id: "g7", band: "6.5", type: "correction", prompt: "Sửa lỗi song song trong so sánh (Band 6.5): Investing in renewable energy is more sustainable than to rely on fossil fuels.", answer: "Investing in renewable energy is more sustainable than relying on fossil fuels.", hint: "V-ing ('Investing') phải so sánh với V-ing ('relying')." },
        { id: "g8", band: "7.0", type: "mcq", prompt: "Chọn câu sử dụng cấu trúc song song tinh tế và chuẩn xác nhất (Band 7.0):", options: ["A successful education system requires qualified teachers, adequate funding and modern facilities.", "A successful education system requires qualified teachers, funding adequately and that facilities are modern."], answer: "A successful education system requires qualified teachers, adequate funding and modern facilities.", explanation: "Ba cụm danh từ (Adj + Noun) hoàn toàn cân đối." },
        { id: "g9", band: "7.0", type: "construction", prompt: "Viết 1 câu (Band 7.0) chứa phép đối chiếu song song (ví dụ: 'not only... but also...' hoặc 'both... and...') về lợi ích của công nghệ.", sampleAnswer: "Digital technology not only enhances workplace productivity but also facilitates global collaboration.", hint: "Sau 'not only' và 'but also' dùng cùng dạng ngữ pháp." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 2 câu liên kết về giải pháp bảo vệ môi trường (Band 7.0), sử dụng 2 danh sách song song thuộc 2 dạng ngữ pháp khác nhau (ví dụ: 1 chuỗi danh từ và 1 chuỗi V-ing).", sampleAnswer: "Environmental degradation threatens biodiversity, public health and economic stability. Authorities can tackle this issue by enforcing stricter emission laws, promoting renewable energy and educating the public.", hint: "Kiểm tra dạng từ của từng mục trong mỗi danh sách." }
      ],
      independentPrompt: "Write 5–7 connected sentences about 'Benefits of reading, exercise, or public transport'. Naturally use at least 3 parallel structures with at least two different grammatical forms (e.g., noun lists, V-ing lists, base verb lists).",
      checklist: [
        "Tất cả các thành phần nối bằng and/or trong câu của tôi có cùng một dạng ngữ pháp không?",
        "Trong phép so sánh (than / as...as), hai vế được so sánh có cùng cấu trúc ngữ pháp không?",
        "Danh sách của tôi có gọn gàng (2–3 ý) và tự nhiên không?"
      ]
    }
  },

  // ===================== TOPIC 20 =====================
  {
    id: 20,
    stage: 3,
    code: "20",
    title: "Sentence variety",
    viTitle: "Sự đa dạng về cấu trúc câu",
    pdfPages: "PDF pp. 45–46 (Lý thuyết), pp. 142–148 (Bài tập)",
    errorCategory: "Sentence structure",
    coreHabit: "Understand the relationship between ideas → Choose the appropriate structure → Write accurately → Check clarity → Vary naturally → Rewrite.",
    theory: {
      definition: "Sentence variety là khả năng kết hợp linh hoạt và có chủ đích nhiều loại cấu trúc câu khác nhau (câu đơn, câu ghép, câu phức, mệnh đề quan hệ, mệnh đề phân từ) thay vì lặp lại một mẫu câu duy nhất.",
      whenToUse: "Áp dụng xuyên suốt toàn bộ bài IELTS Writing Essay để thể hiện sự làm chủ ngữ pháp (Grammatical Range) ở Band 7.0+.",
      howToUse: "Nguyên tắc vàng từ PDF p. 45–46: **Sentence variety KHÔNG có nghĩa là câu nào cũng phải thật phức tạp**. Một đoạn văn Band 7.0 xuất sắc kết hợp tự nhiên giữa câu đơn rõ ràng để nêu ý chính, câu ghép/phức để giải thích quan hệ nhân quả/tương phản, và mệnh đề quan hệ/phân từ để cô đọng thông tin.",
      structures: [
        { label: "1. Simple Sentence", formula: "One main clause (S + V)", note: "Public transport is expensive. (Rất hữu ích để nêu luận điểm chính rõ ràng)." },
        { label: "2. Compound Sentence", formula: "Main clause, + and / but / so / or + Main clause", note: "Public transport is expensive, but it is reliable." },
        { label: "3. Complex Sentence", formula: "Subordinating conjunction + S + V, Main clause", note: "Although public transport is expensive, it is reliable." },
        { label: "4. Relative Clause", formula: "Noun + who / which / that / where + Clause", note: "Public transport, which is widely available, can reduce congestion." },
        { label: "5. Participle Clause", formula: "V-ing / V3 / Having + V3, Main clause", note: "Used properly, public transport can reduce congestion." }
      ],
      examples: [
        { en: "Public transport is useful because it reduces traffic. Although it can be crowded, it remains an affordable option. Used properly, it can also help cities reduce congestion.", vi: "Giao thông công cộng hữu ích vì nó giảm ùn tắc (Complex). Mặc dù có thể đông đúc, nó vẫn là lựa chọn phải chăng (Complex). Được sử dụng đúng cách, nó cũng giúp các thành phố giảm kẹt xe (Participle clause).", isOriginal: true }
      ],
      commonMistakes: [
        { wrong: "Nghĩ rằng Band 7.0 bắt buộc mọi câu đều phải là câu phức dài dòng.", right: "Kết hợp tự nhiên câu đơn, câu ghép và câu phức phù hợp với ý nghĩa.", reason: "Câu đơn ngắn gọn giúp làm rõ trọng tâm đoạn văn; cố nhồi mệnh đề dễ gây lỗi comma splice hoặc mất rõ ràng." },
        { wrong: "Lặp lại cùng một mở đầu câu liên tục: 'This is because... This is because...'", right: "Đa dạng hóa cách nối ý bằng liên từ, mệnh đề quan hệ hoặc cụm danh từ.", reason: "Lặp cấu trúc khiến bài viết đơn điệu và giảm điểm Grammatical Range." },
        { wrong: "Cố dùng cấu trúc khó (participle clauses, inversion...) khi chưa kiểm soát chắc chủ ngữ/ngữ pháp.", right: "Ưu tiên Accuracy + Clarity trước Variety.", reason: "Cấu trúc phức tạp nhưng sai ngữ pháp sẽ làm giảm điểm thay vì tăng điểm." }
      ],
      comparison: "So sánh đoạn đơn điệu vs. đoạn đa dạng (PDF p. 46): **Đơn điệu**: *Public transport is useful. It reduces traffic. It is affordable. It helps people travel.* (4 câu đơn cùng nhịp). **Đa dạng tự nhiên**: *Public transport is useful because it reduces traffic. Although it can be crowded, it remains an affordable option. Used properly, it can also help cities reduce congestion.*",
      quickNotes: [
        "Mục tiêu: Natural variety (đa dạng tự nhiên theo ý nghĩa) ≠ Maximum complexity (nhồi nhét cấu trúc khó).",
        "Sau khi viết xong một đoạn, hãy nhìn vào cấu trúc của từng câu: có 3 câu liên tiếp nào giống hệt mẫu nhau không?"
      ]
    },
    practice: {
      topic: "Public transport and urban sustainability",
      modelSentences: [
        "Public transport is convenient.",
        "It is relatively affordable, and it can reduce traffic congestion.",
        "Although public transport can be crowded, many people rely on it every day.",
        "Public transport, which is widely available in major cities, can reduce people's dependence on private cars.",
        "Used effectively, public transport can make urban areas more sustainable."
      ],
      noticeQuestions: [
        "1. Gán nhãn cấu trúc cho 5 câu trên: Simple (câu đơn), Compound (câu ghép), Complex (câu phức), Relative clause (mệnh đề quan hệ), Participle clause (mệnh đề phân từ).",
        "2. Câu số 1 rất ngắn ('Public transport is convenient.'). Tại sao câu đơn ngắn như vậy lại có giá trị trong một đoạn văn IELTS?",
        "3. Nếu gộp tất cả 5 câu trên thành 1 câu khổng lồ duy nhất, điều gì sẽ xảy ra với độ rõ ràng (clarity)?"
      ],
      discoverPrompts: [
        { label: "I should vary my sentence structures because ________.", placeholder: "repeating the same pattern makes writing monotonous..." },
        { label: "However, I should not make every sentence complex because ________.", placeholder: "accuracy and clarity always come first..." }
      ],
      discoverCheckRule: "Natural variety = kết hợp hài hòa Simple, Compound, Complex, Relative clause và Participle clause dựa trên mối quan hệ giữa các ý. Accuracy & Clarity luôn quan trọng hơn độ phức tạp.",
      recallItems: [
        { id: "r1", type: "mcq", question: "Xác định loại câu: 'Public transport is affordable, and it is widely available.'", options: ["Compound sentence (Câu ghép)", "Simple sentence", "Complex sentence"], answer: "Compound sentence (Câu ghép)", explanation: "Nối hai mệnh đề độc lập bằng liên từ kết hợp 'and'." },
        { id: "r2", type: "mcq", question: "Xác định loại câu: 'Used properly, public transport can reduce congestion.'", options: ["Participle clause (Mệnh đề phân từ)", "Relative clause", "Compound sentence"], answer: "Participle clause (Mệnh đề phân từ)", explanation: "Rút gọn mệnh đề bị động ở đầu câu." },
        { id: "r3", type: "mcq", question: "Mục tiêu cốt lõi của Sentence Variety trong IELTS Band 7.0 là gì?", options: ["Natural variety: chọn cấu trúc phù hợp nhất với ý nghĩa và rõ ràng", "Maximum complexity: biến mọi câu thành câu phức thật dài"], answer: "Natural variety: chọn cấu trúc phù hợp nhất với ý nghĩa và rõ ràng", explanation: "Không cố làm mọi câu phức tạp một cách máy móc." }
      ],
      guidedTasks: [
        { id: "g1", band: "6.0", type: "construction", prompt: "Viết 1 câu đơn (Simple sentence) nêu rõ một sự thật hoặc quan điểm về giáo dục/công nghệ (Band 6.0).", sampleAnswer: "Online education offers significant flexibility for adult learners.", hint: "1 mệnh đề chính rõ ràng, chuẩn xác." },
        { id: "g2", band: "6.0", type: "construction", prompt: "Viết 1 câu ghép (Compound sentence) nối 2 ý tương phản dùng ', but' hoặc ', yet' (Band 6.0).", sampleAnswer: "Working from home saves commuting time, but it can lead to social isolation.", hint: "Clause 1, but Clause 2." },
        { id: "g3", band: "6.0", type: "construction", prompt: "Viết 1 câu phức (Complex sentence) bắt đầu bằng 'Although' hoặc 'Because' (Band 6.0).", sampleAnswer: "Because urban populations are growing rapidly, governments must expand public housing.", hint: "Subordinating conjunction + S + V, S + V." },
        { id: "g4", band: "6.5", type: "transformation", prompt: "Cải thiện đoạn văn đơn điệu sau (Band 6.5): 'Social media is popular. It connects people. It can also distract students.'", sampleAnswer: "Social media is popular because it connects people, yet it can also distract students from their studies.", hint: "Kết hợp hợp lý thay vì 3 câu đơn ngắn liên tiếp." },
        { id: "g5", band: "6.5", type: "construction", prompt: "Viết 1 câu chứa mệnh đề quan hệ (Relative clause) bổ sung thông tin cho một danh từ về môi trường (Band 6.5).", sampleAnswer: "Renewable energy sources, which produce minimal carbon emissions, are essential for combating climate change.", hint: "Noun + which/that/who..." },
        { id: "g6", band: "6.5", type: "construction", prompt: "Viết 2 câu liên kết về cùng 1 chủ đề, bắt đầu bằng 2 cấu trúc khác nhau (không lặp lại 'People...' hay 'It is...' ở cả 2 câu) (Band 6.5).", sampleAnswer: "Many young people struggle to afford housing in major cities. To address this issue, governments should subsidise affordable apartments.", hint: "Thay đổi cấu trúc mở đầu câu." },
        { id: "g7", band: "7.0", type: "correction", prompt: "Tách câu quá tải cấu trúc thành 2 câu mạch lạc (Band 7.0): 'Although public transport is affordable, and it is convenient, many people, who live in cities, still prefer cars, which causes severe traffic congestion.'", answer: "Although public transport is affordable and convenient, many city residents still prefer private cars. This preference contributes to severe traffic congestion.", hint: "Giữ tối đa 2 mệnh đề mỗi câu để đạt độ rõ ràng cao." },
        { id: "g8", band: "7.0", type: "correction", prompt: "Sửa lỗi cấu trúc phức (Band 7.0): 'Although online learning is convenient, but many students prefer traditional classrooms.'", answer: "Although online learning is convenient, many students prefer traditional classrooms.", hint: "Bỏ 'but' khi đã dùng 'Although'." },
        { id: "g9", band: "7.0", type: "construction", prompt: "Viết 1 câu sử dụng Participle Clause để kết nối nguyên nhân và kết quả một cách cô đọng (Band 7.0).", sampleAnswer: "Facing severe labour shortages, many companies have invested heavily in automation.", hint: "V-ing + ..., S + V (cùng chủ ngữ)." },
        { id: "g10", band: "7.0", type: "construction", prompt: "Viết 3 câu liên kết về một chủ đề IELTS (Band 7.0) sử dụng 3 cấu trúc khác nhau: 1 câu đơn, 1 câu phức, và 1 câu có mệnh đề quan hệ hoặc mệnh đề phân từ.", sampleAnswer: "Urbanisation brings substantial economic opportunities. However, when cities expand too rapidly, infrastructure often struggles to keep pace. Investing in sustainable urban planning, governments can improve living standards for all residents.", hint: "Đảm bảo dòng chảy ý tưởng tự nhiên." }
      ],
      independentPrompt: "Write a 5–7 sentence IELTS paragraph on a topic of your choice. Combine a natural mixture of Simple, Compound, Complex, Relative, and Participle structures. Prioritize accuracy and clarity over artificial complexity.",
      checklist: [
        "Đoạn văn của tôi có kết hợp tự nhiên giữa câu ngắn (câu đơn) và câu dài (ghép/phức) không?",
        "Tôi có lặp lại cùng một mẫu câu mở đầu (như 'This is because...') nhiều lần không?",
        "Tất cả các cấu trúc phức tạp tôi dùng có hoàn toàn chính xác về ngữ pháp và dễ hiểu không?"
      ]
    }
  }
];

// ============================================================================
// 4. DEFAULT USER DATA SCHEMA
// ============================================================================
const createInitialUserData = (displayName = "IELTS Learner", email = "") => ({
  profile: {
    displayName,
    email,
    targetBand: "7.0",
    dailyGoalMinutes: 30,
    joinedAt: new Date().toISOString()
  },
  // status: 'not_started' | 'in_progress' | 'completed' | 'needs_revision'
  topicProgress: GRAMMAR_TOPICS.reduce((acc, t) => {
    acc[t.id] = {
      status: 'not_started',
      practiceCount: 0,
      bookmarked: false,
      lastPracticedAt: null,
      correctAnswers: 0,
      totalAttempts: 0
    };
    return acc;
  }, {}),
  mistakes: [], // { id, wrongSentence, correctedSentence, topicId, topicTitle, category, reason, tip, timestamp, repeatCount, understood }
  essays: [], // { id, topic, targetTopicId, targetTopicTitle, text, feedback, timestamp, rewriteText }
  studyLogs: [], // { id, date, action, topicId, topicTitle, scoreText }
  settings: {
    darkMode: false,
    customGeminiKey: ""
  }
});

// ============================================================================
// 5. HELPER COMPONENTS (RICH TEXT FORMATTING & BADGES)
// ============================================================================
function BoldMarkdownText({ text }) {
  if (!text) return null;
  const parts = String(text).split(/(\*\*.*?\*\*)/g);
  return (
    <span>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={i} className="font-semibold text-[#3A6896] dark:text-[#93B8DB] bg-[#7FA6C9]/15 px-1 rounded">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </span>
  );
}

const STATUS_CONFIG = {
  not_started: {
    label: "Not started",
    vi: "Chưa học",
    bg: "bg-slate-100 dark:bg-slate-800",
    text: "text-slate-600 dark:text-slate-300",
    dot: "bg-slate-400"
  },
  in_progress: {
    label: "In progress",
    vi: "Đang học",
    bg: "bg-[#7FA6C9]/20 dark:bg-[#7FA6C9]/25",
    text: "text-[#3D6B99] dark:text-[#A3C5E5]",
    dot: "bg-[#5B89B3]"
  },
  completed: {
    label: "Completed",
    vi: "Hoàn thành",
    bg: "bg-[#8AB09E]/20 dark:bg-[#8AB09E]/25",
    text: "text-[#426E5A] dark:text-[#A3C9B7]",
    dot: "bg-[#6B9481]"
  },
  needs_revision: {
    label: "Needs revision",
    vi: "Cần ôn tập",
    bg: "bg-[#A594C8]/25 dark:bg-[#A594C8]/25",
    text: "text-[#634E8E] dark:text-[#C5B7E3]",
    dot: "bg-[#8B78B5]"
  }
};

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.not_started;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${cfg.bg} ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

// ============================================================================
// 6. MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  // Auth & Firestore User State
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [userData, setUserData] = useState(() => createInitialUserData());
  const [syncStatus, setSyncStatus] = useState('idle'); // 'idle' | 'syncing' | 'saved' | 'error'

  // Navigation & Active Context State
  const [currentView, setCurrentView] = useState('landing'); // 12 views
  const [selectedTopicId, setSelectedTopicId] = useState(1);
  const [lessonTab, setLessonTab] = useState('theory'); // 'theory' | 'practice'
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // --------------------------------------------------------------------------
  // FIREBASE AUTH LISTENER (RULE 3: Auth first, then track user state)
  // --------------------------------------------------------------------------
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        }
      } catch (err) {
        console.debug("Custom token auth skipped or failed:", err.message);
      } finally {
        setAuthReady(true);
      }
    };
    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser && currentView === 'auth') {
        setCurrentView('dashboard');
      }
    });
    return () => unsubscribe();
  }, []);

  // --------------------------------------------------------------------------
  // FIRESTORE REAL-TIME SYNC (RULE 1: Strict Path /artifacts/{appId}/users/{uid}/...)
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!user) {
      setUserData(createInitialUserData());
      return;
    }

    const userDocRef = doc(db, 'artifacts', appId, 'users', user.uid, 'platformData', 'main');

    const unsubscribe = onSnapshot(
      userDocRef,
      async (snapshot) => {
        if (snapshot.exists()) {
          const remote = snapshot.data();
          const base = createInitialUserData(
            user.displayName || remote?.profile?.displayName || "IELTS Learner",
            user.email || remote?.profile?.email || ""
          );
          // Merge safely so all 20 topics always exist
          setUserData({
            ...base,
            ...remote,
            profile: { ...base.profile, ...(remote.profile || {}) },
            topicProgress: { ...base.topicProgress, ...(remote.topicProgress || {}) },
            mistakes: Array.isArray(remote.mistakes) ? remote.mistakes : [],
            essays: Array.isArray(remote.essays) ? remote.essays : [],
            studyLogs: Array.isArray(remote.studyLogs) ? remote.studyLogs : [],
            settings: { ...base.settings, ...(remote.settings || {}) }
          });
        } else {
          const initial = createInitialUserData(
            user.displayName || (user.isAnonymous ? "Guest Learner (Demo)" : "IELTS Learner"),
            user.email || "guest@grammarlab.edu"
          );
          setUserData(initial);
          try {
            await setDoc(userDocRef, initial);
          } catch (e) {
            console.debug("Initial profile creation error:", e.message);
          }
        }
      },
      (error) => {
        console.debug("Firestore snapshot error:", error.message);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // Persist helper to Firestore + optimistic local state update
  const persistUserData = async (updaterFn) => {
    setUserData((prev) => {
      const next = typeof updaterFn === 'function' ? updaterFn(prev) : updaterFn;
      if (user) {
        setSyncStatus('syncing');
        const userDocRef = doc(db, 'artifacts', appId, 'users', user.uid, 'platformData', 'main');
        setDoc(userDocRef, next, { merge: true })
          .then(() => setSyncStatus('saved'))
          .catch((err) => {
            console.debug("Sync error:", err.message);
            setSyncStatus('error');
          });
      }
      return next;
    });
  };

  // Dark Mode Class Sync
  const isDark = userData?.settings?.darkMode || false;
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  // Helper: Open a specific topic lesson
  const openTopicLesson = (topicId, tab = 'theory') => {
    setSelectedTopicId(topicId);
    setLessonTab(tab);
    setCurrentView('lesson');
    setMobileMenuOpen(false);
    // Mark as in_progress if currently not_started
    if (userData.topicProgress[topicId]?.status === 'not_started') {
      persistUserData((prev) => ({
        ...prev,
        topicProgress: {
          ...prev.topicProgress,
          [topicId]: {
            ...prev.topicProgress[topicId],
            status: 'in_progress'
          }
        }
      }));
    }
  };

  // Helper: Log a mistake to Mistake Notebook (deduplicating repeated errors)
  const recordMistake = ({ wrongSentence, correctedSentence, topicId, category, reason, tip }) => {
    const topicObj = GRAMMAR_TOPICS.find(t => t.id === Number(topicId)) || GRAMMAR_TOPICS[0];
    const normalizedWrong = wrongSentence.trim().toLowerCase();

    persistUserData((prev) => {
      const existingIdx = prev.mistakes.findIndex(
        m => m.wrongSentence.trim().toLowerCase() === normalizedWrong && m.topicId === topicObj.id
      );

      let updatedMistakes = [...prev.mistakes];
      if (existingIdx >= 0) {
        updatedMistakes[existingIdx] = {
          ...updatedMistakes[existingIdx],
          repeatCount: (updatedMistakes[existingIdx].repeatCount || 1) + 1,
          timestamp: new Date().toISOString(),
          understood: false,
          correctedSentence: correctedSentence || updatedMistakes[existingIdx].correctedSentence,
          reason: reason || updatedMistakes[existingIdx].reason
        };
      } else {
        updatedMistakes.unshift({
          id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          wrongSentence: wrongSentence.trim(),
          correctedSentence: correctedSentence.trim(),
          topicId: topicObj.id,
          topicTitle: `${topicObj.code}. ${topicObj.title}`,
          category: category || topicObj.errorCategory,
          reason: reason || "Lỗi cấu trúc ngữ pháp theo chủ điểm.",
          tip: tip || topicObj.coreHabit,
          timestamp: new Date().toISOString(),
          repeatCount: 1,
          understood: false
        });
      }

      return {
        ...prev,
        mistakes: updatedMistakes
      };
    });
  };

  // Helper: Add Study Activity Log
  const addStudyLog = (action, topicId, scoreText = "") => {
    const topicObj = GRAMMAR_TOPICS.find(t => t.id === Number(topicId));
    persistUserData((prev) => ({
      ...prev,
      studyLogs: [
        {
          id: `log_${Date.now()}`,
          date: new Date().toISOString(),
          action,
          topicId: topicObj ? topicObj.id : null,
          topicTitle: topicObj ? `${topicObj.code}. ${topicObj.title}` : "General IELTS Practice",
          scoreText
        },
        ...prev.studyLogs.slice(0, 49)
      ]
    }));
  };

  // Navigation Items (12 Pages)
  const NAV_ITEMS = [
    { id: 'landing', label: 'Trang chủ (Overview)', icon: Compass },
    { id: 'dashboard', label: 'Dashboard Tổng quan', icon: Layers },
    { id: 'library', label: 'Thư viện 20 Chủ điểm', icon: BookOpen },
    { id: 'lesson', label: 'Bài học Ngữ pháp', icon: FileText },
    { id: 'practice', label: 'Phòng Luyện tập', icon: Target },
    { id: 'writing', label: 'Writing Lab (Chấm bài)', icon: PenTool },
    { id: 'tutor', label: 'AI Tutor (Trợ giảng)', icon: Bot },
    { id: 'mistakes', label: 'Sổ tay Lỗi sai', icon: BookMarked, badge: userData.mistakes.filter(m => !m.understood).length },
    { id: 'progress', label: 'Tiến độ & Thống kê', icon: BarChart3 },
    { id: 'profile', label: 'Hồ sơ Cá nhân', icon: User },
    { id: 'settings', label: 'Cài đặt Hệ thống', icon: Settings }
  ];

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setCurrentView('landing');
      showToast("Đã đăng xuất khỏi tài khoản.", "info");
    } catch (e) {
      showToast("Lỗi khi đăng xuất: " + e.message, "error");
    }
  };

  const handleGuestDemoLogin = async () => {
    try {
      await signInAnonymously(auth);
      setCurrentView('dashboard');
      showToast("Đã kích hoạt phiên học tập đồng bộ đám mây!", "success");
    } catch (e) {
      showToast("Không thể đăng nhập khách: " + e.message, "error");
    }
  };

  // --------------------------------------------------------------------------
  // RENDER VIEW ROUTER
  // --------------------------------------------------------------------------
  const renderCurrentView = () => {
    switch (currentView) {
      case 'landing':
        return (
          <LandingView
            user={user}
            onNavigate={setCurrentView}
            onOpenTopic={openTopicLesson}
            onGuestLogin={handleGuestDemoLogin}
          />
        );
      case 'auth':
        return (
          <AuthView
            onSuccess={() => setCurrentView('dashboard')}
            onGuestLogin={handleGuestDemoLogin}
            showToast={showToast}
          />
        );
      case 'dashboard':
        return (
          <DashboardView
            user={user}
            userData={userData}
            onOpenTopic={openTopicLesson}
            onNavigate={setCurrentView}
          />
        );
      case 'library':
        return (
          <GrammarLibraryView
            userData={userData}
            onOpenTopic={openTopicLesson}
            onToggleBookmark={(id) => {
              persistUserData(prev => ({
                ...prev,
                topicProgress: {
                  ...prev.topicProgress,
                  [id]: {
                    ...prev.topicProgress[id],
                    bookmarked: !prev.topicProgress[id]?.bookmarked
                  }
                }
              }));
            }}
            onChangeStatus={(id, status) => {
              persistUserData(prev => ({
                ...prev,
                topicProgress: {
                  ...prev.topicProgress,
                  [id]: {
                    ...prev.topicProgress[id],
                    status
                  }
                }
              }));
              showToast(`Đã cập nhật trạng thái chủ điểm #${id}`, "success");
            }}
          />
        );
      case 'lesson':
        return (
          <GrammarLessonView
            topicId={selectedTopicId}
            activeTab={lessonTab}
            setActiveTab={setLessonTab}
            onSelectTopic={setSelectedTopicId}
            userData={userData}
            persistUserData={persistUserData}
            recordMistake={recordMistake}
            addStudyLog={addStudyLog}
            showToast={showToast}
            onNavigate={setCurrentView}
          />
        );
      case 'practice':
        return (
          <PracticeZoneView
            userData={userData}
            onOpenTopic={openTopicLesson}
            recordMistake={recordMistake}
            addStudyLog={addStudyLog}
            persistUserData={persistUserData}
            showToast={showToast}
          />
        );
      case 'writing':
        return (
          <WritingLabView
            userData={userData}
            persistUserData={persistUserData}
            recordMistake={recordMistake}
            addStudyLog={addStudyLog}
            showToast={showToast}
          />
        );
      case 'tutor':
        return (
          <AITutorView
            userData={userData}
            onOpenTopic={openTopicLesson}
            showToast={showToast}
          />
        );
      case 'mistakes':
        return (
          <MistakeNotebookView
            userData={userData}
            persistUserData={persistUserData}
            onOpenTopic={openTopicLesson}
            showToast={showToast}
          />
        );
      case 'progress':
        return (
          <LearningProgressView
            userData={userData}
            onOpenTopic={openTopicLesson}
          />
        );
      case 'profile':
        return (
          <UserProfileView
            user={user}
            userData={userData}
            persistUserData={persistUserData}
            onOpenTopic={openTopicLesson}
            onNavigate={setCurrentView}
            showToast={showToast}
          />
        );
      case 'settings':
        return (
          <SettingsView
            user={user}
            userData={userData}
            persistUserData={persistUserData}
            showToast={showToast}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className={`min-h-screen flex flex-col lg:flex-row transition-colors duration-200 ${
      isDark ? 'bg-[#111827] text-slate-100' : 'bg-[#FAFAF8] text-[#1F2937]'
    } font-sans`}>
      {/* Toast Notification Banner */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm animate-fade-in">
          <div className={`flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border ${
            toast.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950 dark:border-rose-800 dark:text-rose-200'
              : toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-white border-slate-200 text-slate-800 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100'
          }`}>
            <Info className="w-4 h-4 shrink-0 text-[#5B89B3]" />
            <span className="text-sm font-medium">{toast.message}</span>
          </div>
        </div>
      )}

      {/* Mobile Top Header */}
      <header className={`lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b ${
        isDark ? 'bg-[#1F2937] border-slate-700' : 'bg-white border-[#E5E7EB]'
      }`}>
        <div className="flex items-center gap-2.5" onClick={() => setCurrentView('landing')}>
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#7FA6C9] to-[#8AB09E] flex items-center justify-center text-white font-bold text-sm shadow-sm">
            GL
          </div>
          <div>
            <h1 className="font-bold text-sm tracking-tight leading-none">MY ENGLISH GRAMMAR LAB</h1>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">IELTS Band 6.5–7.0 Lab</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => persistUserData(p => ({ ...p, settings: { ...p.settings, darkMode: !isDark } }))}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg bg-[#7FA6C9]/15 text-[#4A759E] dark:text-[#93B8DB]"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className={`relative w-72 max-w-[80vw] h-full flex flex-col justify-between p-4 overflow-y-auto ${
            isDark ? 'bg-[#1F2937] border-r border-slate-700' : 'bg-white border-r border-[#E5E7EB]'
          }`}>
            <div>
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-200 dark:border-slate-700">
                <span className="font-bold text-sm text-[#5B89B3]">MY ENGLISH GRAMMAR LAB</span>
                <button onClick={() => setMobileMenuOpen(false)} className="p-1 rounded-lg">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = currentView === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => { setCurrentView(item.id); setMobileMenuOpen(false); }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                        active
                          ? 'bg-[#7FA6C9]/20 text-[#3B6998] dark:bg-[#7FA6C9]/25 dark:text-[#A8CAE8]'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4" />
                        {item.label}
                      </span>
                      {item.badge > 0 && (
                        <span className="px-2 py-0.5 text-xs rounded-full bg-[#A594C8]/25 text-[#665191] dark:text-[#CFC2EA] font-semibold">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
              {user ? (
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <LogOut className="w-4 h-4" /> Đăng xuất
                </button>
              ) : (
                <button
                  onClick={() => { setCurrentView('auth'); setMobileMenuOpen(false); }}
                  className="w-full py-2.5 rounded-xl bg-[#5B89B3] text-white text-sm font-medium"
                >
                  Đăng nhập / Đăng ký
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Desktop Left Vertical Navigation Sidebar */}
      <aside className={`hidden lg:flex lg:w-68 xl:w-72 shrink-0 flex-col justify-between border-r sticky top-0 h-screen p-4 ${
        isDark ? 'bg-[#1F2937]/90 border-slate-800' : 'bg-white border-[#E5E7EB]'
      }`}>
        <div className="overflow-y-auto pr-1">
          {/* Brand Logo */}
          <div
            onClick={() => setCurrentView('landing')}
            className="flex items-center gap-3 px-2 py-2 mb-5 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#7FA6C9] via-[#8AB09E] to-[#A594C8] flex items-center justify-center text-white font-bold text-base shadow-sm group-hover:scale-105 transition-transform">
              GL
            </div>
            <div>
              <div className="font-bold text-sm tracking-tight leading-snug">
                MY ENGLISH<br />GRAMMAR LAB
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                IELTS Band 6.5–7.0 Studio
              </div>
            </div>
          </div>

          {/* Account Status Card */}
          <div className={`mb-4 p-3 rounded-2xl border ${
            isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-[#FAFAF8] border-[#E5E7EB]'
          }`}>
            {user ? (
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">
                    {userData.profile.displayName}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#6B9481]" />
                    {user.isAnonymous ? "Cloud Guest Session" : "Synced Account"}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-[#8AB09E]/20 text-[#497561] dark:text-[#A3C9B7]">
                  Band {userData.profile.targetBand}
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  Đăng nhập để lưu tiến độ & Sổ tay lỗi sai dài hạn.
                </div>
                <button
                  onClick={() => setCurrentView('auth')}
                  className="w-full py-1.5 px-3 rounded-xl bg-[#5B89B3] hover:bg-[#4B779F] text-white text-xs font-medium transition"
                >
                  Đăng nhập / Đăng ký
                </button>
              </div>
            )}
          </div>

          {/* Navigation Menu */}
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentView(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all ${
                    active
                      ? 'bg-[#7FA6C9]/20 text-[#346391] dark:bg-[#7FA6C9]/25 dark:text-[#A8CAE8] shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#5B89B3]' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge > 0 && (
                    <span className="px-2 py-0.5 text-[11px] rounded-full bg-[#A594C8]/25 text-[#634E8E] dark:text-[#D2C5EC] font-semibold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer Controls */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
          <div className="flex items-center justify-between px-2 py-1">
            <span className="text-[11px] text-slate-400">
              {syncStatus === 'syncing' ? 'Đang lưu...' : syncStatus === 'saved' ? 'Đã đồng bộ Cloud' : 'Nguồn: Grammar summary.pdf'}
            </span>
            <button
              onClick={() => persistUserData(p => ({ ...p, settings: { ...p.settings, darkMode: !isDark } }))}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition"
              title="Chuyển chế độ Sáng / Tối"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
          {user && (
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition"
            >
              <LogOut className="w-3.5 h-3.5" /> Đăng xuất tài khoản
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {renderCurrentView()}
        </div>
      </main>
    </div>
  );
}

// ============================================================================
// VIEW 1: LANDING PAGE
// ============================================================================
function LandingView({ user, onNavigate, onOpenTopic, onGuestLogin }) {
  return (
    <div className="space-y-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-6 sm:p-10 shadow-xs">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#7FA6C9]/15 text-[#46739E] dark:text-[#9FC2E2] text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Hệ thống học ngữ pháp chuẩn hóa từ toàn bộ 167 trang "Grammar summary.pdf"</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
            Nâng tầm <span className="text-[#5B89B3]">Grammar Accuracy</span> &{' '}
            <span className="text-[#6B9481]">Grammatical Range</span> hướng tới IELTS Band 6.5–7.0
          </h1>
          <p className="text-slate-600 dark:text-slate-300 text-base leading-relaxed">
            Không học vẹt công thức rời rạc. <strong>MY ENGLISH GRAMMAR LAB</strong> kết hợp 20 chủ điểm ngữ pháp cốt lõi, quy trình luyện tập thích ứng 5 bước (<em>Model → Discover → Recall → Guided → Independent</em>), phòng luyện viết chấm chữa sư phạm và Sổ tay lỗi sai tự động.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {user ? (
              <button
                onClick={() => onNavigate('dashboard')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#5B89B3] hover:bg-[#4B779F] text-white font-semibold text-sm shadow-sm transition"
              >
                Vào Dashboard Học Tập <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <>
                <button
                  onClick={() => onNavigate('auth')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#5B89B3] hover:bg-[#4B779F] text-white font-semibold text-sm shadow-sm transition"
                >
                  Đăng ký / Đăng nhập Tài khoản <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={onGuestLogin}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#8AB09E]/20 hover:bg-[#8AB09E]/30 text-[#45725D] dark:text-[#A5CCB9] font-semibold text-sm transition"
                >
                  Bắt đầu Học Ngay (Cloud Guest)
                </button>
              </>
            )}
            <button
              onClick={() => onNavigate('library')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl border border-[#E5E7EB] dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium transition"
            >
              Khám phá 20 Chủ điểm
            </button>
          </div>
        </div>
      </section>

      {/* 3-Stage IELTS Roadmap */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold">Lộ trình 3 Giai đoạn từ Chính xác đến Linh hoạt</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Cấu trúc chuẩn theo Mục lục tài liệu IELTS Writing Grammar Practice (Trang 1–2)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {STAGES_META.map((st) => {
            const topicsInStage = GRAMMAR_TOPICS.filter(t => t.stage === st.id);
            return (
              <div
                key={st.id}
                className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-5 flex flex-col justify-between shadow-xs"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${st.bgSoft} ${st.textAccent}`}>
                      {st.code}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">{topicsInStage.length} chủ điểm</span>
                  </div>
                  <h3 className="text-lg font-bold">{st.title}</h3>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{st.viTitle}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{st.description}</p>

                  <div className="pt-2 space-y-1.5">
                    {topicsInStage.map(t => (
                      <button
                        key={t.id}
                        onClick={() => onOpenTopic(t.id, 'theory')}
                        className="w-full text-left flex items-center justify-between px-3 py-2 rounded-xl text-xs hover:bg-slate-50 dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition"
                      >
                        <span className="font-medium truncate">
                          <span className="text-slate-400 mr-1.5">{t.code}.</span>
                          {t.title}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Core Pedagogical Features */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            icon: BookOpen,
            title: "Lý thuyết chuẩn PDF",
            desc: "Phân tách rõ kiến thức gốc (trang 2–46) và phần mở rộng, kèm bảng so sánh & lỗi sai ❌/✅.",
            color: "text-[#5B89B3] bg-[#7FA6C9]/15"
          },
          {
            icon: Target,
            title: "Luyện tập thích ứng",
            desc: "Tự động điều chỉnh 5 bước theo số lần luyện (Lần 1 đủ 5 bước; Lần 2–3 bỏ qua Model; Lần 4+ tập trung viết).",
            color: "text-[#6B9481] bg-[#8AB09E]/15"
          },
          {
            icon: PenTool,
            title: "Writing Lab Sư phạm",
            desc: "Ưu tiên chấm chủ điểm đang học, đặt câu hỏi gợi mở trước khi sửa và bắt buộc viết lại câu sai.",
            color: "text-[#8B78B5] bg-[#A594C8]/15"
          },
          {
            icon: BookMarked,
            title: "Sổ tay Lỗi sai Tự động",
            desc: "Tự động lưu câu sai, đếm số lần lặp lại và tạo bài ôn tập cá nhân hóa từ các lỗi hay mắc.",
            color: "text-[#5B89B3] bg-[#7FA6C9]/15"
          }
        ].map((f, idx) => {
          const Icon = f.icon;
          return (
            <div key={idx} className="p-5 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 space-y-2.5">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${f.color}`}>
                <Icon className="w-4 h-4" />
              </div>
              <h4 className="font-bold text-sm">{f.title}</h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{f.desc}</p>
            </div>
          );
        })}
      </section>
    </div>
  );
}

// ============================================================================
// VIEW 2: LOGIN / REGISTER / FORGOT PASSWORD
// ============================================================================
function AuthView({ onSuccess, onGuestLogin, showToast }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [targetBand, setTargetBand] = useState('7.0');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email, password);
        showToast("Đăng nhập thành công!", "success");
        onSuccess();
      } else if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim() });
        }
        const userDocRef = doc(db, 'artifacts', appId, 'users', cred.user.uid, 'platformData', 'main');
        const initial = createInitialUserData(displayName.trim() || "IELTS Learner", email.trim());
        initial.profile.targetBand = targetBand;
        await setDoc(userDocRef, initial);
        showToast("Tạo tài khoản và khởi tạo hồ sơ học tập thành công!", "success");
        onSuccess();
      } else if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email);
        showToast("Đã gửi email đặt lại mật khẩu. Vui lòng kiểm tra hộp thư!", "success");
        setMode('login');
      }
    } catch (err) {
      setErrorMsg(err.message || "Có lỗi xảy ra khi xác thực.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-6">
      <div className="rounded-3xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-[#7FA6C9] to-[#8AB09E] flex items-center justify-center text-white font-bold text-lg">
            GL
          </div>
          <h2 className="text-xl font-bold">
            {mode === 'login' ? 'Đăng nhập MY ENGLISH GRAMMAR LAB' : mode === 'register' ? 'Tạo tài khoản Học tập Mới' : 'Khôi phục Mật khẩu'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Đồng bộ hóa toàn bộ tiến độ 20 chủ điểm, Sổ tay lỗi sai & Bài luận IELTS
          </p>
        </div>

        {/* Mode Switcher */}
        {mode !== 'reset' && (
          <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
            <button
              type="button"
              onClick={() => { setMode('login'); setErrorMsg(''); }}
              className={`py-2 rounded-lg transition ${mode === 'login' ? 'bg-white dark:bg-slate-700 shadow-xs text-[#3B6998] dark:text-white' : 'text-slate-500'}`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setErrorMsg(''); }}
              className={`py-2 rounded-lg transition ${mode === 'register' ? 'bg-white dark:bg-slate-700 shadow-xs text-[#3B6998] dark:text-white' : 'text-slate-500'}`}
            >
              Đăng ký
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Tên hiển thị (Display Name)</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                  placeholder="Ví dụ: Minh Anh"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#7FA6C9]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Mục tiêu IELTS Grammar Band</label>
                <select
                  value={targetBand}
                  onChange={e => setTargetBand(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#7FA6C9]"
                >
                  <option value="6.5">Band 6.5 (Vững Accuracy & Câu phức)</option>
                  <option value="7.0">Band 7.0 (Chuẩn xác cao & Đa dạng linh hoạt)</option>
                  <option value="7.5+">Band 7.5+ (Tinh chỉnh học thuật chuyên sâu)</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1.5">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#7FA6C9]"
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold">Mật khẩu</label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => setMode('reset')}
                    className="text-xs text-[#5B89B3] hover:underline"
                  >
                    Quên mật khẩu?
                  </button>
                )}
              </div>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Ít nhất 6 ký tự"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#7FA6C9]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#5B89B3] hover:bg-[#49769E] text-white font-semibold text-sm transition disabled:opacity-50"
          >
            {loading ? 'Đang xử lý...' : mode === 'login' ? 'Đăng nhập' : mode === 'register' ? 'Tạo tài khoản' : 'Gửi link đặt lại mật khẩu'}
          </button>

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => setMode('login')}
              className="w-full text-center text-xs text-slate-500 hover:underline"
            >
              Quay lại đăng nhập
            </button>
          )}
        </form>

        <div className="relative flex py-1 items-center">
          <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
          <span className="flex-shrink mx-3 text-xs text-slate-400">hoặc truy cập nhanh</span>
          <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
        </div>

        <button
          type="button"
          onClick={onGuestLogin}
          className="w-full py-2.5 px-4 rounded-xl bg-[#8AB09E]/20 hover:bg-[#8AB09E]/30 text-[#43705B] dark:text-[#A3C9B7] text-xs font-semibold transition flex items-center justify-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          Vào học ngay với Phiên Cloud Guest (Tự động lưu dữ liệu)
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// VIEW 3: DASHBOARD (10 REQUIRED METRICS & ANALYTICS)
// ============================================================================
function DashboardView({ user, userData, onOpenTopic, onNavigate }) {
  const stats = useMemo(() => {
    const progressValues = Object.values(userData.topicProgress || {});
    const totalTopics = 20;
    const completedCount = progressValues.filter(p => p.status === 'completed').length;
    const inProgressCount = progressValues.filter(p => p.status === 'in_progress' || p.status === 'needs_revision').length;

    const stageStats = STAGES_META.map(st => {
      const stTopics = GRAMMAR_TOPICS.filter(t => t.stage === st.id);
      const stCompleted = stTopics.filter(t => userData.topicProgress[t.id]?.status === 'completed').length;
      const stInProg = stTopics.filter(t => userData.topicProgress[t.id]?.status === 'in_progress').length;
      const pct = Math.round(((stCompleted + stInProg * 0.4) / stTopics.length) * 100);
      return {
        ...st,
        total: stTopics.length,
        completed: stCompleted,
        pct: Math.min(100, pct)
      };
    });

    const totalExercises = progressValues.reduce((sum, p) => sum + (p.totalAttempts || 0), 0);
    const totalCorrect = progressValues.reduce((sum, p) => sum + (p.correctAnswers || 0), 0);
    const accuracyRate = totalExercises > 0 ? Math.round((totalCorrect / totalExercises) * 100) : 100;

    // Weakest topics: based on mistake count or needs_revision status or lowest accuracy
    const topicWeakScores = GRAMMAR_TOPICS.map(t => {
      const prog = userData.topicProgress[t.id] || {};
      const topicMistakes = userData.mistakes.filter(m => m.topicId === t.id && !m.understood);
      const mistakeWeight = topicMistakes.reduce((s, m) => s + (m.repeatCount || 1), 0);
      const revisionWeight = prog.status === 'needs_revision' ? 3 : 0;
      const accPenalty = prog.totalAttempts > 0 ? (1 - prog.correctAnswers / prog.totalAttempts) * 2 : 0;
      return {
        topic: t,
        score: mistakeWeight + revisionWeight + accPenalty,
        mistakeCount: topicMistakes.length
      };
    }).filter(x => x.score > 0).sort((a, b) => b.score - a.score);

    // Smart Next Lesson Recommendation
    const needsRevTopic = GRAMMAR_TOPICS.find(t => userData.topicProgress[t.id]?.status === 'needs_revision');
    const inProgTopic = GRAMMAR_TOPICS.find(t => userData.topicProgress[t.id]?.status === 'in_progress');
    const nextNotStarted = GRAMMAR_TOPICS.find(t => userData.topicProgress[t.id]?.status === 'not_started');
    const recommendedTopic = needsRevTopic || inProgTopic || nextNotStarted || GRAMMAR_TOPICS[0];
    const recommendationReason = needsRevTopic
      ? "Chủ điểm này đang ở trạng thái 'Needs revision' hoặc có lỗi lặp lại."
      : inProgTopic
      ? "Tiếp tục hoàn thiện chủ điểm bạn đang học dở."
      : nextNotStarted
      ? "Chủ điểm tiếp theo trong lộ trình 3 Giai đoạn từ Chính xác đến Linh hoạt."
      : "Bạn đã hoàn thành toàn bộ 20 chủ điểm! Hãy luyện tập nâng cao Band 7.0.";

    return {
      totalTopics,
      completedCount,
      inProgressCount,
      stageStats,
      totalExercises,
      accuracyRate,
      weakestTopics: topicWeakScores.slice(0, 4),
      recentMistakes: userData.mistakes.slice(0, 4),
      studyHistory: userData.studyLogs.slice(0, 5),
      recommendedTopic,
      recommendationReason
    };
  }, [userData]);

  const stageChartData = stats.stageStats.map(s => ({
    name: `Stage ${s.id}`,
    Hoàn_thành: s.completed,
    Tổng_số: s.total,
    fill: s.accent
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Xin chào, {userData.profile.displayName} 👋
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Theo dõi 10 chỉ số trọng tâm trên hành trình chinh phục IELTS Grammar Band {userData.profile.targetBand}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => onNavigate('writing')}
            className="px-4 py-2.5 rounded-xl bg-[#8AB09E]/20 hover:bg-[#8AB09E]/30 text-[#426E5A] dark:text-[#A3C9B7] text-xs font-semibold transition flex items-center gap-1.5"
          >
            <PenTool className="w-3.5 h-3.5" /> Mở Writing Lab
          </button>
          <button
            onClick={() => onNavigate('library')}
            className="px-4 py-2.5 rounded-xl bg-[#5B89B3] hover:bg-[#49769E] text-white text-xs font-semibold transition flex items-center gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5" /> Thư viện 20 Chủ điểm
          </button>
        </div>
      </div>

      {/* Top 4 KPI Cards (Metrics 1, 2, 3, 5, 6) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Tổng chủ điểm (PDF)</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[#5B89B3]">{stats.totalTopics}</span>
            <span className="text-xs text-slate-400">topics</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Bao phủ trọn vẹn 167 trang</div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Đã hoàn thành / Đang học</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[#6B9481]">{stats.completedCount}</span>
            <span className="text-sm font-semibold text-slate-400">/ {stats.inProgressCount} đang học</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {Math.round((stats.completedCount / 20) * 100)}% lộ trình hoàn tất
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Bài tập đã giải</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[#8B78B5]">{stats.totalExercises}</span>
            <span className="text-xs text-slate-400">câu hỏi</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Từ các bài luyện tập thích ứng</div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Tỷ lệ chính xác (Accuracy)</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-[#5B89B3]">{stats.accuracyRate}%</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            {stats.totalExercises === 0 ? "Hãy bắt đầu làm bài tập đầu tiên" : "Tính trên toàn bộ lượt chấm tự động"}
          </div>
        </div>
      </div>

      {/* Smart Next Lesson Recommendation (Metric 10) */}
      <div className="rounded-2xl bg-gradient-to-r from-[#7FA6C9]/15 via-[#8AB09E]/15 to-[#A594C8]/15 border border-[#7FA6C9]/30 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#46739E] dark:text-[#A3C5E5]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>GỢI Ý BÀI HỌC TIẾP THEO (SMART RECOMMENDATION)</span>
          </div>
          <h3 className="text-lg font-bold">
            Chủ điểm {stats.recommendedTopic.code}: {stats.recommendedTopic.title} ({stats.recommendedTopic.viTitle})
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            {stats.recommendationReason} • <span className="font-medium">{stats.recommendedTopic.pdfPages}</span>
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => onOpenTopic(stats.recommendedTopic.id, 'theory')}
            className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-600 text-xs font-semibold hover:bg-slate-50 transition"
          >
            Xem Lý thuyết
          </button>
          <button
            onClick={() => onOpenTopic(stats.recommendedTopic.id, 'practice')}
            className="px-4 py-2.5 rounded-xl bg-[#5B89B3] hover:bg-[#49769E] text-white text-xs font-semibold transition flex items-center gap-1.5"
          >
            Luyện tập Ngay <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Stage 1/2/3 Progress (Metric 4) + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base">Tiến độ theo 3 Giai đoạn (Stages 1–3)</h3>
            <span className="text-xs text-slate-400">20 Chủ điểm IELTS</span>
          </div>
          <div className="space-y-4">
            {stats.stageStats.map(st => (
              <div key={st.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">
                    <span className={st.textAccent}>{st.code}:</span> {st.title} — {st.viTitle}
                  </span>
                  <span className="font-bold">{st.completed}/{st.total} hoàn thành ({st.pct}%)</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${st.pct}%`, backgroundColor: st.accent }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="h-44 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageChartData} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis type="number" domain={[0, 7]} tick={{ fontSize: 11 }} />
                <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={55} />
                <Tooltip />
                <Bar dataKey="Hoàn_thành" name="Chủ điểm hoàn thành" radius={[0, 6, 6, 0]}>
                  {stageChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Weakest Topics (Metric 7) */}
        <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-5 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Chủ điểm cần ưu tiên ôn</h3>
              <AlertTriangle className="w-4 h-4 text-[#8B78B5]" />
            </div>
            {stats.weakestTopics.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#FAFAF8] dark:bg-slate-800/60 text-xs text-slate-500 leading-relaxed">
                Chưa phát hiện điểm yếu nổi bật. Khi bạn làm bài tập hoặc viết đoạn văn trong Writing Lab, hệ thống sẽ tự động nhận diện chủ điểm hay mắc lỗi tại đây.
              </div>
            ) : (
              <div className="space-y-2.5">
                {stats.weakestTopics.map(({ topic, mistakeCount }) => (
                  <div
                    key={topic.id}
                    onClick={() => onOpenTopic(topic.id, 'practice')}
                    className="p-3 rounded-xl border border-[#E5E7EB] dark:border-slate-700 hover:border-[#A594C8] cursor-pointer transition flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-bold">{topic.code}. {topic.title}</div>
                      <div className="text-[11px] text-slate-500">{mistakeCount} lỗi chưa xử lý trong sổ tay</div>
                    </div>
                    <span className="text-xs font-semibold text-[#8B78B5]">Ôn tập →</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button
            onClick={() => onNavigate('mistakes')}
            className="mt-4 w-full py-2 rounded-xl bg-[#A594C8]/20 hover:bg-[#A594C8]/30 text-[#634E8E] dark:text-[#D0C3EA] text-xs font-semibold transition"
          >
            Mở Sổ tay Lỗi sai ({userData.mistakes.filter(m => !m.understood).length})
          </button>
        </div>
      </div>

      {/* Bottom Row: Recent Mistakes (Metric 8) & Study History Timeline (Metric 9) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base">Lỗi sai gần đây (Recent Mistakes)</h3>
            <button onClick={() => onNavigate('mistakes')} className="text-xs text-[#5B89B3] hover:underline">
              Xem tất cả
            </button>
          </div>
          {stats.recentMistakes.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">Chưa có lỗi sai nào được ghi nhận.</p>
          ) : (
            <div className="space-y-2.5">
              {stats.recentMistakes.map(m => (
                <div key={m.id} className="p-3 rounded-xl bg-[#FAFAF8] dark:bg-slate-800/70 border border-[#E5E7EB] dark:border-slate-700 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#8B78B5]">{m.category}</span>
                    <span className="text-[11px] text-slate-400">Lặp lại: {m.repeatCount}x</span>
                  </div>
                  <div className="text-rose-600 dark:text-rose-400 line-through">❌ {m.wrongSentence}</div>
                  <div className="text-emerald-700 dark:text-emerald-400 font-medium">✅ {m.correctedSentence}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-5 space-y-3">
          <h3 className="font-bold text-base">Lịch sử học tập (Study Timeline)</h3>
          {stats.studyHistory.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">Bắt đầu bài học hoặc bài luyện tập để ghi nhận lịch sử học tập.</p>
          ) : (
            <div className="space-y-2.5">
              {stats.studyHistory.map(log => (
                <div key={log.id} className="flex items-start justify-between gap-3 p-3 rounded-xl bg-[#FAFAF8] dark:bg-slate-800/70 text-xs">
                  <div>
                    <div className="font-semibold">{log.action}</div>
                    <div className="text-slate-500">{log.topicTitle}</div>
                  </div>
                  <div className="text-right shrink-0">
                    {log.scoreText && <div className="font-bold text-[#6B9481]">{log.scoreText}</div>}
                    <div className="text-[11px] text-slate-400">
                      {new Date(log.date).toLocaleDateString('vi-VN')}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// VIEW 4: GRAMMAR LIBRARY (ALL 20 TOPICS GROUPED INTO 3 STAGES)
// ============================================================================
function GrammarLibraryView({ userData, onOpenTopic, onToggleBookmark, onChangeStatus }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('all'); // 'all' | '1' | '2' | '3'
  const [statusFilter, setStatusFilter] = useState('all');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  const filteredTopics = useMemo(() => {
    return GRAMMAR_TOPICS.filter(t => {
      const prog = userData.topicProgress[t.id] || {};
      if (stageFilter !== 'all' && String(t.stage) !== stageFilter) return false;
      if (statusFilter !== 'all' && (prog.status || 'not_started') !== statusFilter) return false;
      if (onlyBookmarked && !prog.bookmarked) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          t.title.toLowerCase().includes(q) ||
          t.viTitle.toLowerCase().includes(q) ||
          t.pdfPages.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [userData.topicProgress, searchQuery, stageFilter, statusFilter, onlyBookmarked]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Thư viện 20 Chủ điểm Ngữ pháp IELTS</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Toàn bộ kiến thức lý thuyết (pp. 2–46) và bài tập luyện tập (pp. 47–167) từ "Grammar summary.pdf"
        </p>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Tìm chủ điểm (ví dụ: Relative clauses, Articles, trang PDF...)"
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#7FA6C9]"
          />
        </div>

        <select
          value={stageFilter}
          onChange={e => setStageFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-xs font-medium"
        >
          <option value="all">Tất cả 3 Giai đoạn</option>
          <option value="1">Stage 1: Accuracy (1–7)</option>
          <option value="2">Stage 2: Building Range (8–13)</option>
          <option value="3">Stage 3: Refinement (14–20)</option>
        </select>

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-xs font-medium"
        >
          <option value="all">Mọi trạng thái</option>
          <option value="not_started">Not started</option>
          <option value="in_progress">In progress</option>
          <option value="completed">Completed</option>
          <option value="needs_revision">Needs revision</option>
        </select>

        <button
          onClick={() => setOnlyBookmarked(!onlyBookmarked)}
          className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition ${
            onlyBookmarked
              ? 'bg-[#A594C8]/20 border-[#A594C8] text-[#634E8E] dark:text-[#D1C4EC]'
              : 'border-[#E5E7EB] dark:border-slate-600 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" /> Đã lưu
        </button>
      </div>

      {/* Grouped Stages */}
      {STAGES_META.map(stage => {
        const stageTopics = filteredTopics.filter(t => t.stage === stage.id);
        if (stageTopics.length === 0) return null;

        return (
          <section key={stage.id} className="space-y-3">
            <div className="flex items-center gap-3">
              <span className={`px-3 py-1 rounded-xl text-xs font-bold ${stage.bgSoft} ${stage.textAccent}`}>
                {stage.code}: {stage.title}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">{stage.viTitle}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {stageTopics.map(topic => {
                const prog = userData.topicProgress[topic.id] || {
                  status: 'not_started',
                  practiceCount: 0,
                  bookmarked: false
                };
                return (
                  <div
                    key={topic.id}
                    className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-5 flex flex-col justify-between hover:border-[#7FA6C9] transition shadow-xs"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300">
                            #{topic.code}
                          </span>
                          <StatusBadge status={prog.status} />
                          <span className="text-[11px] text-slate-400 font-medium">
                            Đã luyện: {prog.practiceCount} lần
                          </span>
                        </div>

                        <button
                          onClick={() => onToggleBookmark(topic.id)}
                          className={`p-1.5 rounded-lg transition ${
                            prog.bookmarked
                              ? 'text-[#8B78B5] bg-[#A594C8]/20'
                              : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                          title="Đánh dấu chủ điểm"
                        >
                          <Bookmark className="w-4 h-4 fill-current" />
                        </button>
                      </div>

                      <div>
                        <h3 className="text-base font-bold">{topic.title}</h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{topic.viTitle}</p>
                      </div>

                      <div className="text-[11px] text-[#5B89B3] font-medium">
                        📄 {topic.pdfPages}
                      </div>
                    </div>

                    <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                      <select
                        value={prog.status}
                        onChange={(e) => onChangeStatus(topic.id, e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-[11px] font-medium"
                      >
                        <option value="not_started">Not started</option>
                        <option value="in_progress">In progress</option>
                        <option value="completed">Completed</option>
                        <option value="needs_revision">Needs revision</option>
                      </select>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onOpenTopic(topic.id, 'theory')}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold transition"
                        >
                          Lý thuyết
                        </button>
                        <button
                          onClick={() => onOpenTopic(topic.id, 'practice')}
                          className="px-3 py-1.5 rounded-xl bg-[#5B89B3] hover:bg-[#49769E] text-white text-xs font-semibold transition"
                        >
                          Luyện tập
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ============================================================================
// VIEW 5: GRAMMAR LESSON (TAB A: THEORY & TAB B: 5-STEP ADAPTIVE WORKSHEET)
// ============================================================================
function GrammarLessonView({
  topicId,
  activeTab,
  setActiveTab,
  onSelectTopic,
  userData,
  persistUserData,
  recordMistake,
  addStudyLog,
  showToast
}) {
  const topic = GRAMMAR_TOPICS.find(t => t.id === topicId) || GRAMMAR_TOPICS[0];
  const progress = userData.topicProgress[topic.id] || {
    status: 'not_started',
    practiceCount: 0,
    bookmarked: false
  };
  const stageMeta = STAGES_META.find(s => s.id === topic.stage);

  return (
    <div className="space-y-6">
      {/* Top Topic Selector & Navigation */}
      <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${stageMeta.bgSoft} ${stageMeta.textAccent}`}>
              {stageMeta.code}: {stageMeta.title}
            </span>
            <span className="text-xs font-medium text-slate-500">📄 {topic.pdfPages}</span>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={topic.id}
              onChange={(e) => onSelectTopic(Number(e.target.value))}
              className="px-3 py-1.5 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-xs font-semibold max-w-xs"
            >
              {GRAMMAR_TOPICS.map(t => (
                <option key={t.id} value={t.id}>
                  #{t.code} — {t.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">{topic.code}. {topic.title}</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">{topic.viTitle}</p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <StatusBadge status={progress.status} />
            <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
              Số lần luyện tập: {progress.practiceCount}
            </span>
            <button
              onClick={() => {
                persistUserData(prev => ({
                  ...prev,
                  topicProgress: {
                    ...prev.topicProgress,
                    [topic.id]: { ...prev.topicProgress[topic.id], status: 'completed' }
                  }
                }));
                showToast("Đã đánh dấu hoàn thành chủ điểm!", "success");
              }}
              className="px-3 py-1 rounded-full bg-[#8AB09E]/20 hover:bg-[#8AB09E]/30 text-[#426E5A] dark:text-[#A3C9B7] text-xs font-semibold transition"
            >
              ✓ Đánh dấu Completed
            </button>
          </div>
        </div>

        {/* Core Habit Banner */}
        <div className="p-3 rounded-xl bg-[#FAFAF8] dark:bg-slate-800/70 border border-[#E5E7EB] dark:border-slate-700 text-xs">
          <span className="font-bold text-[#5B89B3] mr-1.5">Thói quen tư duy cốt lõi (PDF):</span>
          <span className="text-slate-700 dark:text-slate-200">{topic.coreHabit}</span>
        </div>

        {/* Main Tab Switcher: TAB A (THEORY) vs TAB B (PRACTICE) */}
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
          <button
            onClick={() => setActiveTab('theory')}
            className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition ${
              activeTab === 'theory'
                ? 'bg-white dark:bg-slate-700 text-[#3B6998] dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            TAB A: LÝ THUYẾT (THEORY)
          </button>
          <button
            onClick={() => setActiveTab('practice')}
            className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition ${
              activeTab === 'practice'
                ? 'bg-white dark:bg-slate-700 text-[#45725D] dark:text-white shadow-xs'
                : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <Target className="w-4 h-4" />
            TAB B: LUYỆN TẬP THÍCH ỨNG (Lần #{progress.practiceCount + 1})
          </button>
        </div>
      </div>

      {/* Render Selected Tab */}
      {activeTab === 'theory' ? (
        <TheoryTabContent topic={topic} onStartPractice={() => setActiveTab('practice')} />
      ) : (
        <AdaptivePracticeTabContent
          key={`${topic.id}_${progress.practiceCount}`}
          topic={topic}
          attemptNumber={progress.practiceCount + 1}
          userData={userData}
          persistUserData={persistUserData}
          recordMistake={recordMistake}
          addStudyLog={addStudyLog}
          showToast={showToast}
        />
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------
// TAB A: THEORY COMPONENT
// ----------------------------------------------------------------------------
function TheoryTabContent({ topic, onStartPractice }) {
  const { theory } = topic;
  const [openSections, setOpenSections] = useState({
    def: true,
    structures: true,
    examples: true,
    mistakes: true,
    comparison: true
  });

  const toggle = (key) => setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="space-y-4">
      {/* Legend Badge */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="px-2.5 py-1 rounded-lg bg-[#7FA6C9]/15 text-[#3B6998] dark:text-[#A3C5E5] font-semibold">
          [Nội dung gốc từ PDF] — Bám sát tài liệu trang 2–46
        </span>
        <span className="px-2.5 py-1 rounded-lg bg-[#8AB09E]/15 text-[#426E5A] dark:text-[#A3C9B7] font-semibold">
          [Mở rộng sư phạm] — Phân tích đối chiếu IELTS Band 6.5–7.0
        </span>
      </div>

      {/* 1. Definition, When to use, How to use */}
      <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 overflow-hidden">
        <button
          onClick={() => toggle('def')}
          className="w-full px-5 py-4 flex items-center justify-between text-left font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50"
        >
          <span>1. Khái niệm, Khi nào dùng & Cách dùng chuẩn xác [Nội dung gốc từ PDF]</span>
          {openSections.def ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
        {openSections.def && (
          <div className="px-5 pb-5 space-y-3 text-sm border-t border-slate-100 dark:border-slate-800 pt-3">
            <div className="p-3.5 rounded-xl bg-[#FAFAF8] dark:bg-slate-800/60">
              <div className="text-xs font-bold text-[#5B89B3] mb-1">Định nghĩa (Definition):</div>
              <p className="text-slate-700 dark:text-slate-200 leading-relaxed"><BoldMarkdownText text={theory.definition} /></p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#FAFAF8] dark:bg-slate-800/60">
                <div className="text-xs font-bold text-[#6B9481] mb-1">Khi nào sử dụng (When to use):</div>
                <p className="text-slate-700 dark:text-slate-200 leading-relaxed"><BoldMarkdownText text={theory.whenToUse} /></p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FAFAF8] dark:bg-slate-800/60">
                <div className="text-xs font-bold text-[#8B78B5] mb-1">Cách sử dụng (How to use):</div>
                <p className="text-slate-700 dark:text-slate-200 leading-relaxed"><BoldMarkdownText text={theory.howToUse} /></p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. Structures / Formulas */}
      <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 overflow-hidden">
        <button
          onClick={() => toggle('structures')}
          className="w-full px-5 py-4 flex items-center justify-between text-left font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50"
        >
          <span>2. Cấu trúc & Công thức trọng tâm (Structures & Formulas)</span>
          {openSections.structures ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
        {openSections.structures && (
          <div className="px-5 pb-5 space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-3">
            {theory.structures.map((st, idx) => (
              <div key={idx} className="p-3.5 rounded-xl border border-[#E5E7EB] dark:border-slate-700 bg-[#FAFAF8] dark:bg-slate-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-[#5B89B3]">{st.label}: </span>
                  <code className="text-xs sm:text-sm font-mono font-semibold text-slate-800 dark:text-slate-100">
                    {st.formula}
                  </code>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 italic">{st.note}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Examples (English + Vietnamese Translation + Bolded Target Grammar) */}
      <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 overflow-hidden">
        <button
          onClick={() => toggle('examples')}
          className="w-full px-5 py-4 flex items-center justify-between text-left font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50"
        >
          <span>3. Ví dụ chuẩn hóa & Dịch nghĩa tiếng Việt (In đậm trọng tâm ngữ pháp)</span>
          {openSections.examples ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
        {openSections.examples && (
          <div className="px-5 pb-5 space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-3">
            {theory.examples.map((ex, idx) => (
              <div key={idx} className="p-3.5 rounded-xl bg-[#FAFAF8] dark:bg-slate-800/50 border border-[#E5E7EB] dark:border-slate-700 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                    <BoldMarkdownText text={ex.en} />
                  </p>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#7FA6C9]/15 text-[#46739E] dark:text-[#A3C5E5] shrink-0">
                    {ex.isOriginal ? "Nội dung gốc từ PDF" : "Ví dụ mở rộng"}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">→ {ex.vi}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Common Mistakes (❌ / ✅ + Vietnamese Explanation) */}
      <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 overflow-hidden">
        <button
          onClick={() => toggle('mistakes')}
          className="w-full px-5 py-4 flex items-center justify-between text-left font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50"
        >
          <span>4. Lỗi sai thường gặp trong IELTS & Cách khắc phục (❌ / ✅)</span>
          {openSections.mistakes ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
        {openSections.mistakes && (
          <div className="px-5 pb-5 space-y-3 border-t border-slate-100 dark:border-slate-800 pt-3">
            {theory.commonMistakes.map((m, idx) => (
              <div key={idx} className="p-3.5 rounded-xl border border-rose-200/70 dark:border-rose-900/50 bg-rose-50/30 dark:bg-rose-950/20 space-y-1.5 text-xs">
                <div className="text-rose-700 dark:text-rose-400 font-medium">❌ {m.wrong}</div>
                <div className="text-emerald-700 dark:text-emerald-400 font-semibold">✅ {m.right}</div>
                <div className="text-slate-600 dark:text-slate-300 pt-1">
                  <strong>Giải thích:</strong> {m.reason}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. Comparison & Quick Self-check Notes */}
      <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 overflow-hidden">
        <button
          onClick={() => toggle('comparison')}
          className="w-full px-5 py-4 flex items-center justify-between text-left font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50"
        >
          <span>5. Phân biệt cấu trúc dễ nhầm lẫn & Mẹo tự kiểm tra (Self-check Tips)</span>
          {openSections.comparison ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
        {openSections.comparison && (
          <div className="px-5 pb-5 space-y-3 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs sm:text-sm">
            <div className="p-3.5 rounded-xl bg-[#A594C8]/10 border border-[#A594C8]/30 text-slate-700 dark:text-slate-200 leading-relaxed">
              <div className="text-xs font-bold text-[#6E599B] dark:text-[#C8B9E6] mb-1">So sánh & Lưu ý nâng cao [Mở rộng sư phạm]:</div>
              <BoldMarkdownText text={theory.comparison} />
            </div>
            <div className="p-3.5 rounded-xl bg-[#8AB09E]/10 border border-[#8AB09E]/30 space-y-1.5">
              <div className="text-xs font-bold text-[#45725D] dark:text-[#A3C9B7]">Checklist tự kiểm tra nhanh:</div>
              <ul className="list-disc list-inside text-xs text-slate-700 dark:text-slate-200 space-y-1">
                {theory.quickNotes.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Bottom CTA to Practice */}
      <div className="flex justify-end pt-2">
        <button
          onClick={onStartPractice}
          className="px-6 py-3 rounded-2xl bg-[#5B89B3] hover:bg-[#49769E] text-white font-semibold text-sm shadow-sm flex items-center gap-2 transition"
        >
          Chuyển sang Tab B: Luyện tập Thích ứng <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------------------
// TAB B: 5-STEP ADAPTIVE WORKSHEET ENGINE
// ----------------------------------------------------------------------------
function AdaptivePracticeTabContent({
  topic,
  attemptNumber,
  userData,
  persistUserData,
  recordMistake,
  addStudyLog,
  showToast
}) {
  const { practice } = topic;

  // Adaptive Progression Logic (strictly from PDF pp. 47–167):
  // Attempt #1: Steps 1 -> 2 -> 3 -> 4 -> 5
  // Attempt #2-3: Skip 1 & 2, start at Step 3 (Recall) -> 4 -> 5
  // Attempt #4+: Skip 1, 2 & 3, start at Step 4 (Guided Production) -> 5
  const initialStep = attemptNumber === 1 ? 1 : attemptNumber <= 3 ? 3 : 4;
  const [currentStep, setCurrentStep] = useState(initialStep);

  // Step 2: Discover Rule State
  const [myRuleInputs, setMyRuleInputs] = useState({});
  const [ruleRevealed, setRuleRevealed] = useState(false);

  // Step 3: Recall State
  const [recallAnswers, setRecallAnswers] = useState({});
  const [recallSubmitted, setRecallSubmitted] = useState(false);

  // Step 4: Guided Production State (10 tasks Band 6.0 -> 6.5 -> 7.0)
  const [guidedAnswers, setGuidedAnswers] = useState({});
  const [guidedSubmitted, setGuidedSubmitted] = useState(false);
  const [guidedResults, setGuidedResults] = useState({}); // { [id]: { isCorrect, feedback } }
  const [guidedRewrites, setGuidedRewrites] = useState({}); // mandatory rewrite for wrong tasks
  const [guidedRewriteChecked, setGuidedRewriteChecked] = useState({});

  // Step 5: Independent Production State
  const [checklistChecked, setChecklistChecked] = useState({});
  const [independentText, setIndependentText] = useState('');
  const [gradingIndependent, setGradingIndependent] = useState(false);
  const [independentFeedback, setIndependentFeedback] = useState(null);
  const [independentRewrite, setIndependentRewrite] = useState('');
  const [sessionCompleted, setSessionCompleted] = useState(false);

  const stepsList = [
    { num: 1, title: "1. Notice (Model)", enabled: attemptNumber === 1 },
    { num: 2, title: "2. Discover Rule", enabled: attemptNumber === 1 },
    { num: 3, title: "3. Recall (No Model)", enabled: attemptNumber <= 3 },
    { num: 4, title: "4. Guided (Band 6→7)", enabled: true },
    { num: 5, title: "5. Independent", enabled: true }
  ];

  // Grade Step 3 Recall
  const handleGradeRecall = () => {
    setRecallSubmitted(true);
    practice.recallItems.forEach(item => {
      const userAns = recallAnswers[item.id];
      if (userAns && userAns !== item.answer) {
        recordMistake({
          wrongSentence: `${item.question} → Chọn: "${userAns}"`,
          correctedSentence: `${item.question} → Đáp án: "${item.answer}"`,
          topicId: topic.id,
          category: topic.errorCategory,
          reason: item.explanation,
          tip: topic.coreHabit
        });
      }
    });
  };

  // Grade Step 4 Guided Production (10 tasks)
  const handleGradeGuided = () => {
    const results = {};
    let correctCount = 0;

    practice.guidedTasks.forEach(task => {
      const userVal = (guidedAnswers[task.id] || "").trim();
      let isCorrect = false;

      if (task.type === 'mcq') {
        isCorrect = userVal === task.answer;
      } else if (task.type === 'fill') {
        const accepted = task.answer.toLowerCase().split('/').map(s => s.trim());
        isCorrect = accepted.includes(userVal.toLowerCase());
      } else if (task.type === 'correction' || task.type === 'transformation') {
        const targetNorm = task.answer.toLowerCase().replace(/[.,!?]/g, '').trim();
        const userNorm = userVal.toLowerCase().replace(/[.,!?]/g, '').trim();
        // Allow reasonable variation if contains core corrected phrase or matches closely
        isCorrect = userNorm.length > 5 && (
          targetNorm.includes(userNorm) ||
          userNorm.includes(targetNorm.split('(')[0].trim())
        );
      } else {
        // Construction task: verify non-empty complete sentence structure
        isCorrect = userVal.length >= 12 && /[.!?]$/.test(userVal);
      }

      if (isCorrect) {
        correctCount++;
        results[task.id] = { isCorrect: true };
      } else {
        results[task.id] = { isCorrect: false };
        const expected = task.answer || task.sampleAnswer;
        recordMistake({
          wrongSentence: userVal || `(Bỏ trống câu hỏi: ${task.prompt})`,
          correctedSentence: expected,
          topicId: topic.id,
          category: topic.errorCategory,
          reason: task.hint || task.explanation || "Chưa đúng cấu trúc ngữ pháp của chủ điểm.",
          tip: topic.coreHabit
        });
      }
    });

    setGuidedResults(results);
    setGuidedSubmitted(true);

    // Update attempt stats in userData
    persistUserData(prev => {
      const prevTopic = prev.topicProgress[topic.id] || {};
      return {
        ...prev,
        topicProgress: {
          ...prev.topicProgress,
          [topic.id]: {
            ...prevTopic,
            correctAnswers: (prevTopic.correctAnswers || 0) + correctCount,
            totalAttempts: (prevTopic.totalAttempts || 0) + practice.guidedTasks.length
          }
        }
      };
    });

    showToast(`Đã chấm xong Step 4: ${correctCount}/${practice.guidedTasks.length} câu đạt yêu cầu!`, "info");
  };

  // Grade Step 5 Independent Production via Gemini API
  const handleGradeIndependent = async () => {
    if (independentText.trim().split(/\s+/).length < 15) {
      showToast("Vui lòng viết đoạn văn hoàn chỉnh (5–7 câu) trước khi nộp bài.", "error");
      return;
    }

    setGradingIndependent(true);
    try {
      const systemPrompt = `Bạn là giáo viên IELTS Writing chuyên sâu, giảng dạy theo phương pháp sư phạm của tài liệu "Grammar summary.pdf".
Nhiệm vụ: Chấm đoạn văn 5–7 câu của học viên đang luyện chủ điểm #${topic.code}: "${topic.title}" (${topic.viTitle}).
Nguyên tắc phản hồi BẮT BUỘC:
1. Ưu tiên kiểm tra và nhận xét chủ điểm mục tiêu ("${topic.title}") ĐẦU TIÊN, sau đó mới xét các lỗi ngữ pháp khác.
2. KHÔNG tự động viết lại toàn bộ bài văn thay cho học viên.
3. Với mỗi lỗi sai, trình bày rõ ràng bằng tiếng Việt theo đúng 4 bước:
   - ❌ Lỗi: (trích nguyên văn câu sai)
   - 🔍 Vì sao sai & Gợi ý tự sửa (Socratic hint): (giải thích bản chất ngữ pháp tiếng Việt và đặt câu hỏi gợi mở)
   - ✅ Câu tham khảo chuẩn: (chỉ đưa câu mẫu đúng cho câu bị sai đó)
   - 🛡️ Cách tránh lỗi: (quy tắc kiểm tra nhanh)
4. Đánh giá mức độ đạt được (Band 6.0 / 6.5 / 7.0) và yêu cầu học viên viết lại (Rewrite) các câu có lỗi ở ô bên dưới.`;

      const userQuery = `Chủ điểm ngữ pháp mục tiêu: ${topic.title}
Đề bài: ${practice.independentPrompt}
Bài viết của học viên:
"""
${independentText}
"""`;

      const aiResponse = await callGeminiAPI({
        userQuery,
        systemPrompt,
        customApiKey: userData?.settings?.customGeminiKey || ""
      });

      setIndependentFeedback(aiResponse);

      // Increment practiceCount and update status
      persistUserData(prev => {
        const prevProg = prev.topicProgress[topic.id] || {};
        const nextCount = (prevProg.practiceCount || 0) + 1;
        return {
          ...prev,
          topicProgress: {
            ...prev.topicProgress,
            [topic.id]: {
              ...prevProg,
              practiceCount: nextCount,
              status: nextCount >= 2 ? 'completed' : 'in_progress',
              lastPracticedAt: new Date().toISOString()
            }
          }
        };
      });

      addStudyLog(`Hoàn thành Worksheet Lần #${attemptNumber}`, topic.id, "Đã chấm AI");
      setSessionCompleted(true);
      showToast("AI đã chấm bài xong! Hãy xem nhận xét chi tiết và viết lại câu sai.", "success");
    } catch (err) {
      showToast("Lỗi kết nối AI: " + err.message, "error");
    } finally {
      setGradingIndependent(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Adaptive Mode Banner */}
      <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs space-y-0.5">
          <div className="font-bold text-[#45725D] dark:text-[#A3C9B7]">
            Chế độ Luyện tập Thích ứng — Lượt luyện #{attemptNumber} (Chủ đề: {practice.topic})
          </div>
          <p className="text-slate-500 dark:text-slate-400">
            {attemptNumber === 1
              ? "Lần luyện đầu tiên: Học đầy đủ 5 bước (Notice → Discover → Recall → Guided → Independent)."
              : attemptNumber <= 3
              ? "Lần luyện #2–#3: Tự động bỏ qua Model & Discover, bắt đầu thẳng từ Step 3 (Recall)."
              : "Lần luyện #4+: Tự động bỏ qua Model, Discover & Recall, tập trung vào Step 4 & 5."}
          </p>
        </div>

        {/* Stepper Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {stepsList.map(st => (
            <button
              key={st.num}
              disabled={!st.enabled}
              onClick={() => setCurrentStep(st.num)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition ${
                !st.enabled
                  ? 'opacity-40 cursor-not-allowed bg-slate-100 dark:bg-slate-800 text-slate-400 line-through'
                  : currentStep === st.num
                  ? 'bg-[#5B89B3] text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {st.title}
            </button>
          ))}
        </div>
      </div>

      {/* STEP 1: NOTICE (MODEL TEXT) */}
      {currentStep === 1 && (
        <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-6 space-y-5">
          <div>
            <span className="text-xs font-bold text-[#5B89B3]">STEP 1: NOTICE (QUAN SÁT NGỮ CẢNH MẪU)</span>
            <h3 className="text-lg font-bold mt-1">Đọc kỹ đoạn văn/câu mẫu về chủ đề "{practice.topic}"</h3>
          </div>

          <div className="p-4 rounded-2xl bg-[#FAFAF8] dark:bg-slate-800/70 border border-[#E5E7EB] dark:border-slate-700 space-y-2.5">
            {practice.modelSentences.map((s, idx) => (
              <p key={idx} className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                <span className="text-xs font-bold text-slate-400 mr-2">({idx + 1})</span>
                {s}
              </p>
            ))}
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Câu hỏi định hướng quan sát (Notice Questions):</h4>
            <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200">
              {practice.noticeQuestions.map((q, idx) => (
                <li key={idx} className="p-3 rounded-xl bg-[#7FA6C9]/10 border border-[#7FA6C9]/20">
                  {q}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex justify-end">
            <button
              onClick={() => setCurrentStep(2)}
              className="px-5 py-2.5 rounded-xl bg-[#5B89B3] hover:bg-[#49769E] text-white text-xs font-semibold flex items-center gap-1.5"
            >
              Tiếp tục sang Step 2: Discover the Rule <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: DISCOVER THE RULE */}
      {currentStep === 2 && (
        <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-6 space-y-5">
          <div>
            <span className="text-xs font-bold text-[#6B9481]">STEP 2: DISCOVER THE RULE (TỰ RÚT RA QUY TẮC)</span>
            <h3 className="text-lg font-bold mt-1">Điền quy tắc của riêng bạn trước khi kiểm tra đáp án</h3>
          </div>

          <div className="space-y-3">
            {practice.discoverPrompts.map((p, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-[#FAFAF8] dark:bg-slate-800/60 border border-[#E5E7EB] dark:border-slate-700 space-y-2">
                <label className="block text-sm font-medium">{p.label}</label>
                <input
                  type="text"
                  value={myRuleInputs[idx] || ''}
                  onChange={e => setMyRuleInputs(prev => ({ ...prev, [idx]: e.target.value }))}
                  placeholder={`My rule: ${p.placeholder}`}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
            ))}
          </div>

          {!ruleRevealed ? (
            <button
              onClick={() => setRuleRevealed(true)}
              className="px-4 py-2.5 rounded-xl bg-[#8AB09E]/20 hover:bg-[#8AB09E]/30 text-[#426E5A] dark:text-[#A3C9B7] text-xs font-semibold flex items-center gap-1.5"
            >
              <Eye className="w-4 h-4" /> Check the rule (Kiểm tra quy tắc chuẩn PDF)
            </button>
          ) : (
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-1.5">
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">✅ Quy tắc chuẩn từ tài liệu:</div>
              <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
                <BoldMarkdownText text={practice.discoverCheckRule} />
              </p>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              onClick={() => setCurrentStep(1)}
              className="px-4 py-2 rounded-xl border border-[#E5E7EB] dark:border-slate-600 text-xs font-medium"
            >
              ← Quay lại Step 1
            </button>
            <button
              onClick={() => setCurrentStep(3)}
              className="px-5 py-2.5 rounded-xl bg-[#5B89B3] hover:bg-[#49769E] text-white text-xs font-semibold flex items-center gap-1.5"
            >
              Tiếp tục sang Step 3: Recall (Ẩn Model & Rule) <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: RECALL (HIDING MODEL & RULE!) */}
      {currentStep === 3 && (
        <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-6 space-y-5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <span className="text-xs font-bold text-[#8B78B5]">STEP 3: RECALL (TRUY XUẤT TRÍ NHỚ — ĐÃ ẨN MODEL & RULE)</span>
              <h3 className="text-lg font-bold mt-1">Tự kiểm tra phản xạ nhanh không nhìn lại quy tắc</h3>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] text-slate-500">
              <EyeOff className="w-3.5 h-3.5" /> Model & Rule Hidden
            </span>
          </div>

          <div className="space-y-3">
            {practice.recallItems.map((item, idx) => {
              const userChoice = recallAnswers[item.id];
              const isCorrect = userChoice === item.answer;
              return (
                <div key={item.id} className="p-4 rounded-xl bg-[#FAFAF8] dark:bg-slate-800/60 border border-[#E5E7EB] dark:border-slate-700 space-y-2.5">
                  <div className="text-sm font-medium">
                    <span className="font-bold text-[#8B78B5] mr-1.5">Q{idx + 1}.</span>
                    {item.question}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {item.options.map(opt => (
                      <button
                        key={opt}
                        type="button"
                        disabled={recallSubmitted}
                        onClick={() => setRecallAnswers(prev => ({ ...prev, [item.id]: opt }))}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
                          userChoice === opt
                            ? 'bg-[#5B89B3] text-white border-[#5B89B3]'
                            : 'bg-white dark:bg-slate-900 border-[#E5E7EB] dark:border-slate-600 hover:border-[#7FA6C9]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {recallSubmitted && (
                    <div className={`text-xs p-2.5 rounded-lg ${isCorrect ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'}`}>
                      {isCorrect ? '✅ Chính xác! ' : `❌ Chưa đúng (Đáp án: ${item.answer}). `}
                      {item.explanation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2">
            {!recallSubmitted ? (
              <button
                onClick={handleGradeRecall}
                className="px-5 py-2.5 rounded-xl bg-[#6B9481] hover:bg-[#5A816E] text-white text-xs font-semibold"
              >
                Nộp & Kiểm tra Step 3
              </button>
            ) : (
              <button
                onClick={() => setCurrentStep(4)}
                className="px-5 py-2.5 rounded-xl bg-[#5B89B3] hover:bg-[#49769E] text-white text-xs font-semibold flex items-center gap-1.5"
              >
                Tiếp tục sang Step 4: Guided Production (10 câu Band 6.0 → 7.0) <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* STEP 4: GUIDED PRODUCTION (10 TASKS BAND 6.0 -> 6.5 -> 7.0 + MANDATORY REWRITE) */}
      {currentStep === 4 && (
        <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-6 space-y-5">
          <div>
            <span className="text-xs font-bold text-[#5B89B3]">STEP 4: GUIDED PRODUCTION (LUYỆN TẬP CÓ HƯỚNG DẪN TĂNG DẦN ĐỘ KHÓ)</span>
            <h3 className="text-lg font-bold mt-1">10 Bài tập từ Band 6.0 → Band 6.5 → Band 7.0</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Đáp án chỉ hiển thị sau khi nộp bài. Các câu sai sẽ tự động lưu vào Sổ tay lỗi sai và yêu cầu viết lại (Rewrite).
            </p>
          </div>

          <div className="space-y-4">
            {practice.guidedTasks.map((task, idx) => {
              const res = guidedResults[task.id];
              const bandColor =
                task.band === '6.0'
                  ? 'bg-[#8AB09E]/20 text-[#426E5A] dark:text-[#A3C9B7]'
                  : task.band === '6.5'
                  ? 'bg-[#7FA6C9]/20 text-[#3B6998] dark:text-[#A3C5E5]'
                  : 'bg-[#A594C8]/25 text-[#634E8E] dark:text-[#D0C3EA]';

              return (
                <div key={task.id} className="p-4 rounded-2xl bg-[#FAFAF8] dark:bg-slate-800/60 border border-[#E5E7EB] dark:border-slate-700 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold ${bandColor}`}>
                      Band {task.band} • {task.type.toUpperCase()}
                    </span>
                    <span className="text-xs text-slate-400">Câu {idx + 1}/10</span>
                  </div>

                  <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{task.prompt}</p>

                  {task.type === 'mcq' ? (
                    <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                      {task.options.map(opt => (
                        <button
                          key={opt}
                          type="button"
                          disabled={guidedSubmitted}
                          onClick={() => setGuidedAnswers(prev => ({ ...prev, [task.id]: opt }))}
                          className={`px-3.5 py-2 rounded-xl text-xs font-medium text-left border transition ${
                            guidedAnswers[task.id] === opt
                              ? 'bg-[#5B89B3] text-white border-[#5B89B3]'
                              : 'bg-white dark:bg-slate-900 border-[#E5E7EB] dark:border-slate-600'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <input
                      type="text"
                      disabled={guidedSubmitted}
                      value={guidedAnswers[task.id] || ''}
                      onChange={e => setGuidedAnswers(prev => ({ ...prev, [task.id]: e.target.value }))}
                      placeholder="Nhập câu trả lời của bạn..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                    />
                  )}

                  {/* Post-Submission Feedback & Mandatory Rewrite */}
                  {guidedSubmitted && res && (
                    <div className={`p-3.5 rounded-xl text-xs space-y-2 ${
                      res.isCorrect
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                        : 'bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                    }`}>
                      {res.isCorrect ? (
                        <div>
                          <strong>✅ Đạt yêu cầu!</strong> Mẫu tham khảo: <span className="italic">{task.answer || task.sampleAnswer}</span>
                        </div>
                      ) : (
                        <>
                          <div>
                            <strong>❌ Cần chỉnh sửa (Đã lưu vào Sổ tay lỗi sai):</strong>
                          </div>
                          <div>• <strong>Gợi ý sư phạm:</strong> {task.hint || task.explanation}</div>
                          <div>• <strong>Câu chuẩn tham khảo:</strong> <span className="font-semibold text-emerald-700 dark:text-emerald-400">{task.answer || task.sampleAnswer}</span></div>

                          {/* Mandatory Rewrite Input */}
                          <div className="pt-2 border-t border-rose-200/60 dark:border-rose-800/60 space-y-1.5">
                            <label className="block font-bold text-slate-700 dark:text-slate-200">
                              ✍️ Bắt buộc viết lại câu đúng (Mandatory Rewrite):
                            </label>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={guidedRewrites[task.id] || ''}
                                onChange={e => setGuidedRewrites(prev => ({ ...prev, [task.id]: e.target.value }))}
                                placeholder="Viết lại toàn bộ câu chuẩn..."
                                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
                              />
                              <button
                                type="button"
                                onClick={() => setGuidedRewriteChecked(prev => ({ ...prev, [task.id]: true }))}
                                className="px-3 py-1.5 rounded-lg bg-[#6B9481] text-white font-semibold"
                              >
                                Xác nhận
                              </button>
                            </div>
                            {guidedRewriteChecked[task.id] && (
                              <span className="text-emerald-700 dark:text-emerald-400 font-semibold block">
                                ✓ Đã ghi nhận câu viết lại của bạn!
                              </span>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {!guidedSubmitted ? (
              <button
                onClick={handleGradeGuided}
                className="px-6 py-3 rounded-xl bg-[#5B89B3] hover:bg-[#49769E] text-white text-xs font-semibold shadow-sm"
              >
                Nộp bài & Chấm tự động 10 câu
              </button>
            ) : (
              <button
                onClick={() => setCurrentStep(5)}
                className="px-6 py-3 rounded-xl bg-[#6B9481] hover:bg-[#5A816E] text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
              >
                Chuyển sang Step 5: Independent Production (Viết đoạn 5–7 câu) <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* STEP 5: INDEPENDENT PRODUCTION + TARGETED SELF-CHECK CHECKLIST */}
      {currentStep === 5 && (
        <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-6 space-y-5">
          <div>
            <span className="text-xs font-bold text-[#8B78B5]">STEP 5: INDEPENDENT PRODUCTION (VIẾT ĐOẠN VĂN ĐỘC LẬP 5–7 CÂU)</span>
            <h3 className="text-lg font-bold mt-1">Vận dụng chủ điểm "{topic.title}" vào đoạn văn IELTS</h3>
          </div>

          <div className="p-4 rounded-2xl bg-[#7FA6C9]/15 border border-[#7FA6C9]/30 text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
            <strong>Đề bài:</strong> {practice.independentPrompt}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
              Đoạn văn của bạn (5–7 câu liên kết):
            </label>
            <textarea
              rows={6}
              value={independentText}
              onChange={e => setIndependentText(e.target.value)}
              placeholder="Viết đoạn văn 5–7 câu tiếng Anh tại đây..."
              className="w-full p-4 rounded-2xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#7FA6C9]"
            />
            <div className="text-right text-[11px] text-slate-400">
              Số từ: {independentText.trim() ? independentText.trim().split(/\s+/).length : 0} từ
            </div>
          </div>

          {/* Targeted Self-Check Checklist before submission */}
          <div className="p-4 rounded-2xl bg-[#8AB09E]/10 border border-[#8AB09E]/30 space-y-2.5">
            <div className="text-xs font-bold text-[#426E5A] dark:text-[#A3C9B7] flex items-center gap-1.5">
              <ListChecks className="w-4 h-4" />
              <span>Checklist Tự Kiểm Tra Trước Khi Nộp Bài (PDF Self-Check):</span>
            </div>
            <div className="space-y-2">
              {practice.checklist.map((item, idx) => (
                <label key={idx} className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!checklistChecked[idx]}
                    onChange={e => setChecklistChecked(prev => ({ ...prev, [idx]: e.target.checked }))}
                    className="mt-0.5 rounded accent-[#6B9481]"
                  />
                  <span>{item}</span>
                </label>
              ))}
            </div>
          </div>

          <button
            onClick={handleGradeIndependent}
            disabled={gradingIndependent}
            className="px-6 py-3 rounded-xl bg-[#5B89B3] hover:bg-[#49769E] text-white text-xs font-semibold flex items-center gap-2 disabled:opacity-50"
          >
            {gradingIndependent ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" /> AI đang phân tích theo chủ điểm {topic.title}...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> Nộp đoạn văn & Nhận phản hồi Sư phạm từ AI
              </>
            )}
          </button>

          {/* AI Pedagogical Feedback + Mandatory Rewrite */}
          {independentFeedback && (
            <div className="mt-4 p-5 rounded-2xl bg-[#FAFAF8] dark:bg-slate-800/80 border border-[#7FA6C9]/40 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#5B89B3]">PHẢN HỒI SƯ PHẠM TỪ AI COACH</span>
                {sessionCompleted && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                    ✓ Đã lưu lượt luyện #{attemptNumber}
                  </span>
                )}
              </div>
              <div className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-line leading-relaxed">
                <BoldMarkdownText text={independentFeedback} />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                <label className="block text-xs font-bold text-[#634E8E] dark:text-[#C8B9E6]">
                  ✍️ Bước bắt buộc: Viết lại (Rewrite) các câu đã được AI chỉ ra lỗi sai:
                </label>
                <textarea
                  rows={3}
                  value={independentRewrite}
                  onChange={e => setIndependentRewrite(e.target.value)}
                  placeholder="Viết lại câu đã chỉnh sửa tại đây..."
                  className="w-full p-3 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!independentRewrite.trim()) return;
                    addStudyLog(`Hoàn thành Rewrite đoạn văn`, topic.id, "Đã tự sửa lỗi");
                    showToast("Tuyệt vời! Bạn đã hoàn tất chu trình Self-check → Feedback → Rewrite!", "success");
                  }}
                  className="px-4 py-2 rounded-xl bg-[#6B9481] text-white text-xs font-semibold"
                >
                  Lưu bản viết lại (Complete Cycle)
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// VIEW 6: PRACTICE ZONE (CROSS-TOPIC DRILLS & FILTERS)
// ============================================================================
function PracticeZoneView({ userData, onOpenTopic, recordMistake, addStudyLog, persistUserData, showToast }) {
  const [stageFilter, setStageFilter] = useState('all');
  const [bandFilter, setBandFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [drillSet, setDrillSet] = useState([]);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const generateCustomDrill = () => {
    let pool = [];
    GRAMMAR_TOPICS.forEach(topic => {
      if (stageFilter !== 'all' && String(topic.stage) !== stageFilter) return;
      topic.practice.guidedTasks.forEach(task => {
        if (bandFilter !== 'all' && task.band !== bandFilter) return;
        if (typeFilter !== 'all' && task.type !== typeFilter) return;
        pool.push({
          ...task,
          topicId: topic.id,
          topicCode: topic.code,
          topicTitle: topic.title,
          errorCategory: topic.errorCategory,
          coreHabit: topic.coreHabit
        });
      });
    });

    // Shuffle and pick up to 8 questions
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 8);
    setDrillSet(shuffled);
    setAnswers({});
    setSubmitted(false);
    if (shuffled.length === 0) {
      showToast("Không tìm thấy câu hỏi khớp bộ lọc. Hãy thử mở rộng bộ lọc!", "info");
    }
  };

  useEffect(() => {
    generateCustomDrill();
  }, []);

  const handleGradeDrill = () => {
    setSubmitted(true);
    let correct = 0;
    drillSet.forEach(item => {
      const val = (answers[item.id] || '').trim();
      const expected = (item.answer || item.sampleAnswer || '').trim();
      const ok = item.type === 'mcq'
        ? val === expected
        : val.toLowerCase().replace(/[.,!?]/g, '') === expected.toLowerCase().replace(/[.,!?]/g, '') ||
          (item.type === 'construction' && val.length >= 12);

      if (ok) {
        correct++;
      } else {
        recordMistake({
          wrongSentence: val || `(Bỏ trống: ${item.prompt})`,
          correctedSentence: expected,
          topicId: item.topicId,
          category: item.errorCategory,
          reason: item.hint || item.explanation || "Lỗi trong bài luyện tổng hợp Practice Zone.",
          tip: item.coreHabit
        });
      }
    });

    addStudyLog("Luyện tập tổng hợp (Practice Zone)", null, `${correct}/${drillSet.length} câu đúng`);
    showToast(`Hoàn thành bài luyện tổng hợp: ${correct}/${drillSet.length} câu đúng!`, "success");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Phòng Luyện tập Tổng hợp (Practice Zone)</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Lọc bài tập đa chủ điểm theo Giai đoạn (Stage 1–3), Mục tiêu Band (6.0 / 6.5 / 7.0) hoặc Dạng câu hỏi
        </p>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <select
          value={stageFilter}
          onChange={e => setStageFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-xs font-medium"
        >
          <option value="all">Mọi Giai đoạn (Stage 1–3)</option>
          <option value="1">Stage 1: Accuracy</option>
          <option value="2">Stage 2: Building Range</option>
          <option value="3">Stage 3: Refinement</option>
        </select>

        <select
          value={bandFilter}
          onChange={e => setBandFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-xs font-medium"
        >
          <option value="all">Mọi Band (6.0 – 7.0)</option>
          <option value="6.0">Band 6.0 (Nền tảng)</option>
          <option value="6.5">Band 6.5 (Mở rộng)</option>
          <option value="7.0">Band 7.0 (Tinh chỉnh)</option>
        </select>

        <select
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-xs font-medium"
        >
          <option value="all">Mọi dạng bài tập</option>
          <option value="mcq">Multiple Choice</option>
          <option value="fill">Fill in the Blanks</option>
          <option value="correction">Error Correction</option>
          <option value="transformation">Sentence Transformation</option>
          <option value="construction">Sentence Construction</option>
        </select>

        <button
          onClick={generateCustomDrill}
          className="px-4 py-2 rounded-xl bg-[#5B89B3] hover:bg-[#49769E] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Tạo bộ đề mới
        </button>
      </div>

      {/* Drill Cards */}
      <div className="space-y-4">
        {drillSet.map((item, idx) => {
          const expected = item.answer || item.sampleAnswer;
          const val = (answers[item.id] || '').trim();
          const isOk = item.type === 'mcq'
            ? val === expected
            : val.toLowerCase().replace(/[.,!?]/g, '') === expected.toLowerCase().replace(/[.,!?]/g, '') ||
              (item.type === 'construction' && val.length >= 12);

          return (
            <div key={`${item.id}_${idx}`} className="p-5 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#7FA6C9]/20 text-[#3B6998] dark:text-[#A3C5E5] text-xs font-bold">
                    #{item.topicCode} {item.topicTitle}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold">
                    Band {item.band}
                  </span>
                </div>
                <button
                  onClick={() => onOpenTopic(item.topicId, 'theory')}
                  className="text-xs text-[#5B89B3] hover:underline"
                >
                  Xem lý thuyết chủ điểm →
                </button>
              </div>

              <p className="text-sm font-medium">{item.prompt}</p>

              {item.type === 'mcq' ? (
                <div className="flex flex-wrap gap-2">
                  {item.options.map(opt => (
                    <button
                      key={opt}
                      disabled={submitted}
                      onClick={() => setAnswers(prev => ({ ...prev, [item.id]: opt }))}
                      className={`px-3.5 py-2 rounded-xl text-xs font-medium border ${
                        answers[item.id] === opt
                          ? 'bg-[#5B89B3] text-white border-[#5B89B3]'
                          : 'bg-[#FAFAF8] dark:bg-slate-800 border-[#E5E7EB] dark:border-slate-600'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : (
                <input
                  type="text"
                  disabled={submitted}
                  value={answers[item.id] || ''}
                  onChange={e => setAnswers(prev => ({ ...prev, [item.id]: e.target.value }))}
                  placeholder="Nhập câu trả lời của bạn..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-sm"
                />
              )}

              {submitted && (
                <div className={`p-3 rounded-xl text-xs ${isOk ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300' : 'bg-rose-50 text-rose-800 dark:bg-rose-950/30 dark:text-rose-200'}`}>
                  {isOk ? '✅ Chính xác! ' : `❌ Chưa đạt (Đã lưu vào Sổ tay lỗi sai). Đáp án chuẩn: "${expected}". `}
                  {item.hint || item.explanation}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {drillSet.length > 0 && !submitted && (
        <button
          onClick={handleGradeDrill}
          className="px-6 py-3 rounded-2xl bg-[#6B9481] hover:bg-[#59806D] text-white font-semibold text-sm shadow-sm"
        >
          Nộp & Chấm toàn bộ bài luyện tập
        </button>
      )}
    </div>
  );
}

// ============================================================================
// VIEW 7: WRITING LAB (SENTENCE / 5-7 SENTENCE IELTS PARAGRAPH + SOCRATIC AI FEEDBACK)
// ============================================================================
function WritingLabView({ userData, persistUserData, recordMistake, addStudyLog, showToast }) {
  const [writingMode, setWritingMode] = useState('paragraph'); // 'sentence' | 'paragraph'
  const [ieltsTopic, setIeltsTopic] = useState(IELTS_TOPICS[0]);
  const [targetTopicId, setTargetTopicId] = useState(1);
  const [draftText, setDraftText] = useState('');
  const [checkedItems, setCheckedItems] = useState({});
  const [loading, setLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [rewriteText, setRewriteText] = useState('');

  const targetTopic = GRAMMAR_TOPICS.find(t => t.id === Number(targetTopicId)) || GRAMMAR_TOPICS[0];

  const handleAnalyzeWriting = async () => {
    if (!draftText.trim()) {
      showToast("Vui lòng nhập câu hoặc đoạn văn trước khi gửi chấm.", "error");
      return;
    }
    setLoading(true);
    try {
      const systemPrompt = `Bạn là Giám khảo & Huấn luyện viên Sư phạm IELTS Writing của "MY ENGLISH GRAMMAR LAB" (dựa trên tài liệu "Grammar summary.pdf").
Quy trình phản hồi BẮT BUỘC:
1. ƯU TIÊN SỐ 1: Đánh giá việc áp dụng chủ điểm ngữ pháp mục tiêu "${targetTopic.code}. ${targetTopic.title}" (${targetTopic.viTitle}) trước tiên.
2. Phân loại và chỉ ra lỗi sai (nếu có) mà KHÔNG tự động viết lại toàn bộ đoạn văn của học viên.
3. Giải thích hoàn toàn bằng tiếng Việt theo đúng cấu trúc:
   - ❌ Lỗi trích dẫn từ bài viết
   - 🔍 Vì sao sai & Câu hỏi gợi mở (Socratic hint để học viên tự tư duy sửa lỗi)
   - ✅ Câu tham khảo đúng cho câu sai đó
   - 🛡️ Mẹo tránh lỗi lặp lại
4. Ở cuối cùng, hãy xuất thêm một khối JSON hợp lệ nằm trong thẻ <MISTAKES_JSON>[...]</MISTAKES_JSON> liệt kê các câu sai dưới dạng mảng object:
   [{"wrongSentence": "...", "correctedSentence": "...", "category": "${targetTopic.errorCategory}", "reason": "..."}]
   (Nếu bài viết hoàn toàn đúng, trả về <MISTAKES_JSON>[]</MISTAKES_JSON>).`;

      const userQuery = `Chế độ luyện viết: ${writingMode === 'sentence' ? 'Viết câu đơn lẻ có mục tiêu' : 'Viết đoạn văn IELTS 5–7 câu'}
Chủ đề IELTS: ${ieltsTopic}
Chủ điểm ngữ pháp mục tiêu: ${targetTopic.code}. ${targetTopic.title}
Bài viết của học viên:
"""
${draftText}
"""`;

      const rawResponse = await callGeminiAPI({
        userQuery,
        systemPrompt,
        customApiKey: userData?.settings?.customGeminiKey || ""
      });

      // Extract JSON mistakes if present
      let cleanFeedback = rawResponse;
      const jsonMatch = rawResponse.match(/<MISTAKES_JSON>([\s\S]*?)<\/MISTAKES_JSON>/);
      if (jsonMatch) {
        cleanFeedback = rawResponse.replace(/<MISTAKES_JSON>[\s\S]*?<\/MISTAKES_JSON>/, '').trim();
        try {
          const parsedMistakes = JSON.parse(jsonMatch[1].trim());
          if (Array.isArray(parsedMistakes)) {
            parsedMistakes.forEach(m => {
              if (m.wrongSentence && m.correctedSentence) {
                recordMistake({
                  wrongSentence: m.wrongSentence,
                  correctedSentence: m.correctedSentence,
                  topicId: targetTopic.id,
                  category: m.category || targetTopic.errorCategory,
                  reason: m.reason || "Lỗi phát hiện trong Writing Lab.",
                  tip: targetTopic.coreHabit
                });
              }
            });
          }
        } catch (e) {
          console.debug("Could not parse mistakes JSON:", e);
        }
      }

      setAiResult(cleanFeedback);

      // Save essay to user profile archive
      const newEssay = {
        id: `essay_${Date.now()}`,
        topic: ieltsTopic,
        targetTopicId: targetTopic.id,
        targetTopicTitle: `${targetTopic.code}. ${targetTopic.title}`,
        text: draftText.trim(),
        feedback: cleanFeedback,
        rewriteText: '',
        timestamp: new Date().toISOString()
      };

      persistUserData(prev => ({
        ...prev,
        essays: [newEssay, ...prev.essays]
      }));

      addStudyLog(`Nộp bài Writing Lab (${ieltsTopic})`, targetTopic.id, "Đã nhận phản hồi AI");
      showToast("AI Coach đã chấm xong và đồng bộ lỗi sai vào Sổ tay!", "success");
    } catch (err) {
      showToast("Lỗi kết nối AI: " + err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveRewrite = () => {
    if (!rewriteText.trim()) return;
    persistUserData(prev => {
      const updated = [...prev.essays];
      if (updated.length > 0) {
        updated[0] = { ...updated[0], rewriteText: rewriteText.trim() };
      }
      return { ...prev, essays: updated };
    });
    addStudyLog("Hoàn tất Rewrite bài viết Writing Lab", targetTopic.id, "Đã sửa lỗi");
    showToast("Đã lưu bản viết lại vào Hồ sơ bài viết của bạn!", "success");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Writing Lab — Phòng Luyện Viết IELTS</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Luyện viết câu hoặc đoạn văn 5–7 câu với phản hồi Socratic ưu tiên đúng chủ điểm ngữ pháp mục tiêu
        </p>
      </div>

      {/* Controls Card */}
      <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold mb-1.5">1. Hình thức luyện viết</label>
            <select
              value={writingMode}
              onChange={e => setWritingMode(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-xs font-semibold"
            >
              <option value="paragraph">Đoạn văn IELTS (5–7 câu liên kết)</option>
              <option value="sentence">Câu đơn lẻ (1–3 câu tập trung cấu trúc)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1.5">2. Chủ đề IELTS (IELTS Topic)</label>
            <select
              value={ieltsTopic}
              onChange={e => setIeltsTopic(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-xs font-semibold"
            >
              {IELTS_TOPICS.map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1.5">3. Chủ điểm ngữ pháp mục tiêu (Ưu tiên chấm)</label>
            <select
              value={targetTopicId}
              onChange={e => setTargetTopicId(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-xs font-semibold"
            >
              {GRAMMAR_TOPICS.map(t => (
                <option key={t.id} value={t.id}>
                  #{t.code} — {t.title} (Stage {t.stage})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Pre-Submission Targeted Checklist */}
        <div className="p-4 rounded-2xl bg-[#8AB09E]/10 border border-[#8AB09E]/30 space-y-2">
          <div className="text-xs font-bold text-[#426E5A] dark:text-[#A3C9B7]">
            Checklist Tự Kiểm Tra Cho Chủ Điểm #{targetTopic.code} ({targetTopic.title}):
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {targetTopic.practice.checklist.map((c, idx) => (
              <label key={idx} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!checkedItems[`${targetTopic.id}_${idx}`]}
                  onChange={e => setCheckedItems(prev => ({ ...prev, [`${targetTopic.id}_${idx}`]: e.target.checked }))}
                  className="mt-0.5 rounded accent-[#6B9481]"
                />
                <span>{c}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Editor */}
        <div>
          <textarea
            rows={7}
            value={draftText}
            onChange={e => setDraftText(e.target.value)}
            placeholder={`Viết bài về chủ đề "${ieltsTopic}", chủ động vận dụng "${targetTopic.title}"...`}
            className="w-full p-4 rounded-2xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#7FA6C9]"
          />
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-400">
            {draftText.trim() ? draftText.trim().split(/\s+/).length : 0} từ
          </span>
          <button
            onClick={handleAnalyzeWriting}
            disabled={loading}
            className="px-6 py-3 rounded-xl bg-[#5B89B3] hover:bg-[#49769E] text-white text-xs font-semibold flex items-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" /> Đang phân tích bài viết...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> Nhận Phản hồi Sư phạm (AI Feedback)
              </>
            )}
          </button>
        </div>
      </div>

      {/* AI Socratic Feedback & Mandatory Rewrite */}
      {aiResult && (
        <div className="rounded-2xl bg-white dark:bg-[#1F2937] border border-[#7FA6C9]/40 p-6 space-y-5 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-bold text-[#5B89B3]">
            <Bot className="w-5 h-5" />
            <span>Nhận xét Chi tiết (Ưu tiên: {targetTopic.title})</span>
          </div>

          <div className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-line leading-relaxed">
            <BoldMarkdownText text={aiResult} />
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-700 space-y-2.5">
            <label className="block text-xs font-bold text-[#634E8E] dark:text-[#C8B9E6]">
              ✍️ Yêu cầu bắt buộc: Viết lại (Rewrite) các câu có lỗi sai dựa trên gợi ý phía trên:
            </label>
            <textarea
              rows={4}
              value={rewriteText}
              onChange={e => setRewriteText(e.target.value)}
              placeholder="Nhập phiên bản đã tự chỉnh sửa của bạn..."
              className="w-full p-3.5 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-sm"
            />
            <button
              onClick={handleSaveRewrite}
              className="px-5 py-2.5 rounded-xl bg-[#6B9481] hover:bg-[#59806D] text-white text-xs font-semibold"
            >
              Lưu bản Rewrite vào Hồ sơ
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// VIEW 8: AI TUTOR (VIETNAMESE/ENGLISH SOCRATIC GRAMMAR COACH)
// ============================================================================
function AITutorView({ userData, onOpenTopic, showToast }) {
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: "Chào bạn! Mình là **AI Grammar Coach** đồng hành cùng bạn trên giáo trình *Grammar summary.pdf* (20 chủ điểm hướng tới IELTS Band 6.5–7.0).\n\nBạn muốn mình giải thích chủ điểm nào, phân biệt cấu trúc dễ nhầm lẫn, kiểm tra câu bạn tự viết, hay phân tích các lỗi bạn hay mắc trong **Sổ tay lỗi sai**?"
    }
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (promptText) => {
    const query = (promptText || input).trim();
    if (!query || sending) return;

    setMessages(prev => [...prev, { role: 'user', text: query }]);
    if (!promptText) setInput('');
    setSending(true);

    try {
      const mistakesSummary = userData.mistakes.slice(0, 8).map(
        m => `- [${m.category} | Lặp ${m.repeatCount}x] Sai: "${m.wrongSentence}" -> Đúng: "${m.correctedSentence}"`
      ).join('\n') || "Chưa có lỗi sai nào trong sổ tay.";

      const systemPrompt = `Bạn là Trợ giảng Ngữ pháp IELTS Sư phạm (AI Grammar Coach) của hệ thống "MY ENGLISH GRAMMAR LAB" (dựa trên 167 trang tài liệu "Grammar summary.pdf" gồm 20 chủ điểm).
Phong cách sư phạm bắt buộc:
- Giải thích rõ ràng, mạch lạc bằng tiếng Việt, kèm ví dụ tiếng Anh chuẩn xác (in đậm cấu trúc ngữ pháp).
- Khi học viên nhờ kiểm tra câu có lỗi sai: ĐỪNG đưa ngay đáp án chép sẵn nếu học viên có thể tự sửa; hãy đưa gợi ý Socratic (câu hỏi dẫn dắt) trước, sau đó mới hướng dẫn cách sửa và khuyến khích học viên viết lại.
- Luôn liên hệ với các chủ điểm từ 01 đến 20 trong giáo trình khi phù hợp.
Dữ liệu Sổ tay lỗi sai gần đây của học viên này:
${mistakesSummary}`;

      const reply = await callGeminiAPI({
        userQuery: query,
        systemPrompt,
        customApiKey: userData?.settings?.customGeminiKey || ""
      });

      setMessages(prev => [...prev, { role: 'assistant', text: reply }]);
    } catch (err) {
      showToast("Lỗi AI Tutor: " + err.message, "error");
      setMessages(prev => [...prev, { role: 'assistant', text: "Xin lỗi, hiện tại kết nối AI đang gián đoạn. Bạn vui lòng thử lại sau giây lát." }]);
    } finally {
      setSending(false);
    }
  };

  const QUICK_PROMPTS = [
    "Phân tích các lỗi sai lặp lại trong Sổ tay lỗi sai của tôi và gợi ý bài học tiếp theo.",
    "Phân biệt Reduced relative clauses (Chủ điểm 15) và Participle clauses (Chủ điểm 16).",
    "Tại sao 'The number of students has increased' chia số ít còn 'A number of students have' chia số nhiều?",
    "Tạo cho tôi 3 câu luyện tập Band 7.0 về Noun clauses (Chủ điểm 10) để tôi tự làm thử."
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">AI Grammar Tutor — Trợ giảng Sư phạm</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Hỏi đáp ngữ pháp tiếng Việt/Anh, đối chiếu cấu trúc, tạo bài tập tự luyện & phân tích Sổ tay lỗi sai
        </p>
      </div>

      {/* Quick Action Chips */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((qp, idx) => (
          <button
            key={idx}
            onClick={() => sendMessage(qp)}
            disabled={sending}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 hover:border-[#7FA6C9] text-xs font-medium text-left transition"
          >
            ✨ {qp}
          </button>
        ))}
      </div>

      {/* Chat Container */}
      <div className="rounded-3xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 flex flex-col h-[520px] shadow-xs overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                msg.role === 'user'
                  ? 'bg-[#5B89B3] text-white'
                  : 'bg-[#FAFAF8] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 text-slate-800 dark:text-slate-100'
              }`}>
                {msg.role === 'user' ? msg.text : <BoldMarkdownText text={msg.text} />}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex justify-start">
              <div className="px-4 py-3 rounded-2xl bg-[#FAFAF8] dark:bg-slate-800 text-xs text-slate-500 flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#5B89B3]" /> AI Coach đang suy nghĩ...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Box */}
        <form
          onSubmit={(e) => { e.preventDefault(); sendMessage(); }}
          className="p-3 border-t border-[#E5E7EB] dark:border-slate-700 bg-[#FAFAF8] dark:bg-slate-800/60 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Nhập câu hỏi ngữ pháp hoặc dán câu tiếng Anh bạn muốn kiểm tra..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-[#7FA6C9]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-[#5B89B3] hover:bg-[#49769E] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Send className="w-4 h-4" /> Gửi
          </button>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// VIEW 9: MISTAKE NOTEBOOK (AUTO-LOGGED ERRORS, RETRY MODAL, CUSTOM QUIZ)
// ============================================================================
function MistakeNotebookView({ userData, persistUserData, onOpenTopic, showToast }) {
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [topicFilter, setTopicFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('unmastered'); // 'all' | 'unmastered' | 'understood'

  // Retry Modal State
  const [retryMistake, setRetryMistake] = useState(null);
  const [retryInput, setRetryInput] = useState('');
  const [retryChecked, setRetryChecked] = useState(false);

  // Custom Revision Quiz Modal State
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizItems, setQuizItems] = useState([]);
  const [quizInputs, setQuizInputs] = useState({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const CATEGORIES = [
    "Subject–verb agreement",
    "Verb tenses",
    "Articles",
    "Countable/uncountable",
    "Pronouns",
    "Prepositions",
    "Sentence boundaries",
    "Word form",
    "Sentence structure"
  ];

  const filteredMistakes = useMemo(() => {
    return userData.mistakes.filter(m => {
      if (categoryFilter !== 'all' && m.category !== categoryFilter) return false;
      if (topicFilter !== 'all' && String(m.topicId) !== topicFilter) return false;
      if (statusFilter === 'unmastered' && m.understood) return false;
      if (statusFilter === 'understood' && !m.understood) return false;
      return true;
    });
  }, [userData.mistakes, categoryFilter, topicFilter, statusFilter]);

  const toggleUnderstood = (id) => {
    persistUserData(prev => ({
      ...prev,
      mistakes: prev.mistakes.map(m => m.id === id ? { ...m, understood: !m.understood } : m)
    }));
  };

  const deleteMistake = (id) => {
    persistUserData(prev => ({
      ...prev,
      mistakes: prev.mistakes.filter(m => m.id !== id)
    }));
    showToast("Đã xóa mục khỏi Sổ tay lỗi sai.", "info");
  };

  const handleOpenCustomQuiz = () => {
    const frequent = [...userData.mistakes]
      .filter(m => !m.understood)
      .sort((a, b) => (b.repeatCount || 1) - (a.repeatCount || 1))
      .slice(0, 6);

    if (frequent.length === 0) {
      showToast("Tuyệt vời! Bạn không còn lỗi sai nào chưa xử lý để tạo bài ôn tập.", "success");
      return;
    }
    setQuizItems(frequent);
    setQuizInputs({});
    setQuizSubmitted(false);
    setQuizOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sổ tay Lỗi sai Cá nhân (Mistake Notebook)</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tự động lưu trữ mọi lỗi sai từ bài luyện tập và Writing Lab để ôn tập lại có chủ đích
          </p>
        </div>

        <button
          onClick={handleOpenCustomQuiz}
          className="px-4 py-2.5 rounded-xl bg-[#8B78B5] hover:bg-[#7763A3] text-white text-xs font-semibold flex items-center gap-2 shadow-xs shrink-0"
        >
          <Sparkles className="w-4 h-4" /> Tạo Quiz Ôn tập từ Lỗi hay mắc
        </button>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-xs font-medium"
        >
          <option value="all">Mọi nhóm lỗi (Error Category)</option>
          {CATEGORIES.map(c => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <select
          value={topicFilter}
          onChange={e => setTopicFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-xs font-medium"
        >
          <option value="all">Mọi chủ điểm (01–20)</option>
          {GRAMMAR_TOPICS.map(t => (
            <option key={t.id} value={t.id}>#{t.code} {t.title}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-xs font-medium"
        >
          <option value="unmastered">Chưa thành thạo (Cần ôn)</option>
          <option value="understood">Đã hiểu (Understood)</option>
          <option value="all">Tất cả lỗi sai ({userData.mistakes.length})</option>
        </select>
      </div>

      {/* Mistake List */}
      {filteredMistakes.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 mx-auto text-[#6B9481]" />
          <h3 className="font-bold text-base">Không có lỗi sai nào trong bộ lọc hiện tại</h3>
          <p className="text-xs text-slate-500">
            Khi bạn làm sai câu hỏi trong Bài học, Practice Zone hoặc Writing Lab, câu sai sẽ tự động xuất hiện tại đây.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredMistakes.map(m => (
            <div
              key={m.id}
              className={`p-5 rounded-2xl border transition space-y-3 ${
                m.understood
                  ? 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 opacity-80'
                  : 'bg-white dark:bg-[#1F2937] border-[#E5E7EB] dark:border-slate-700 shadow-xs'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#A594C8]/20 text-[#634E8E] dark:text-[#D1C4EC] text-xs font-bold">
                    {m.category}
                  </span>
                  <button
                    onClick={() => onOpenTopic(m.topicId, 'theory')}
                    className="text-xs font-semibold text-[#5B89B3] hover:underline"
                  >
                    {m.topicTitle}
                  </button>
                  <span className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                    Lặp lại: {m.repeatCount || 1} lần
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  {new Date(m.timestamp).toLocaleDateString('vi-VN')}
                </span>
              </div>

              <div className="space-y-1 text-sm">
                <div className="text-rose-700 dark:text-rose-400">
                  <strong>❌ Câu sai:</strong> {m.wrongSentence}
                </div>
                <div className="text-emerald-700 dark:text-emerald-400 font-medium">
                  <strong>✅ Câu đúng:</strong> {m.correctedSentence}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                  <strong>Giải thích:</strong> {m.reason}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setRetryMistake(m);
                      setRetryInput('');
                      setRetryChecked(false);
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-[#5B89B3] hover:bg-[#49769E] text-white text-xs font-semibold"
                  >
                    ✍️ Luyện sửa lại câu này
                  </button>
                  <button
                    onClick={() => toggleUnderstood(m.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                      m.understood
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'border-[#E5E7EB] dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {m.understood ? '✓ Đã hiểu (Understood)' : 'Đánh dấu Đã hiểu'}
                  </button>
                </div>

                <button
                  onClick={() => deleteMistake(m.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-500 transition"
                  title="Xóa lỗi này"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal 1: Practice Wrong Sentence Again */}
      {retryMistake && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="max-w-lg w-full rounded-3xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Luyện sửa lại câu sai</h3>
              <button onClick={() => setRetryMistake(null)}><X className="w-4 h-4" /></button>
            </div>
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-200">
              <strong>Câu sai ban đầu:</strong> {retryMistake.wrongSentence}
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold">Viết lại câu đúng hoàn chỉnh:</label>
              <input
                type="text"
                value={retryInput}
                onChange={e => setRetryInput(e.target.value)}
                placeholder="Nhập câu đã sửa của bạn..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-sm"
              />
            </div>

            {retryChecked && (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-xs text-emerald-800 dark:text-emerald-200 space-y-1">
                <div><strong>Đáp án chuẩn tham khảo:</strong> {retryMistake.correctedSentence}</div>
                <div><strong>Ghi nhớ:</strong> {retryMistake.reason}</div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              {!retryChecked ? (
                <button
                  onClick={() => setRetryChecked(true)}
                  className="px-4 py-2 rounded-xl bg-[#5B89B3] text-white text-xs font-semibold"
                >
                  Kiểm tra câu sửa
                </button>
              ) : (
                <button
                  onClick={() => {
                    toggleUnderstood(retryMistake.id);
                    setRetryMistake(null);
                    showToast("Đã đánh dấu 'Đã hiểu' cho lỗi sai này!", "success");
                  }}
                  className="px-4 py-2 rounded-xl bg-[#6B9481] text-white text-xs font-semibold"
                >
                  Đánh dấu Đã hiểu & Đóng
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Custom Revision Quiz from Frequent Mistakes */}
      {quizOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="max-w-2xl w-full max-h-[85vh] overflow-y-auto rounded-3xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Quiz Ôn tập Cá nhân hóa (Từ các lỗi hay lặp lại)</h3>
              <button onClick={() => setQuizOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-3">
              {quizItems.map((q, idx) => (
                <div key={q.id} className="p-3.5 rounded-xl bg-[#FAFAF8] dark:bg-slate-800 border border-[#E5E7EB] dark:border-slate-700 space-y-2 text-xs">
                  <div className="font-bold text-[#8B78B5]">Câu {idx + 1} • {q.category}</div>
                  <div className="text-rose-600 dark:text-rose-400">Sửa lỗi câu sau: "{q.wrongSentence}"</div>
                  <input
                    type="text"
                    disabled={quizSubmitted}
                    value={quizInputs[q.id] || ''}
                    onChange={e => setQuizInputs(prev => ({ ...prev, [q.id]: e.target.value }))}
                    placeholder="Nhập câu đúng..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm"
                  />
                  {quizSubmitted && (
                    <div className="text-emerald-700 dark:text-emerald-400 font-semibold">
                      ✅ Đáp án chuẩn: {q.correctedSentence}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              {!quizSubmitted ? (
                <button
                  onClick={() => setQuizSubmitted(true)}
                  className="px-5 py-2.5 rounded-xl bg-[#5B89B3] text-white text-xs font-semibold"
                >
                  Nộp & Xem đáp án
                </button>
              ) : (
                <button
                  onClick={() => setQuizOpen(false)}
                  className="px-5 py-2.5 rounded-xl bg-[#6B9481] text-white text-xs font-semibold"
                >
                  Hoàn thành
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// VIEW 10: LEARNING PROGRESS (DETAILED ANALYTICS & CHARTS)
// ============================================================================
function LearningProgressView({ userData, onOpenTopic }) {
  const analytics = useMemo(() => {
    const bandBreakdown = ['6.0', '6.5', '7.0'].map(band => {
      let totalTasks = 0;
      let completedTopicsForBand = 0;
      GRAMMAR_TOPICS.forEach(t => {
        const count = t.practice.guidedTasks.filter(g => g.band === band).length;
        totalTasks += count;
        if (userData.topicProgress[t.id]?.status === 'completed') {
          completedTopicsForBand += count;
        }
      });
      return {
        band: `Band ${band}`,
        masteryPct: totalTasks > 0 ? Math.round((completedTopicsForBand / totalTasks) * 100) : 0
      };
    });

    const categoryMistakeCounts = {};
    userData.mistakes.forEach(m => {
      categoryMistakeCounts[m.category] = (categoryMistakeCounts[m.category] || 0) + (m.repeatCount || 1);
    });

    const categoryChartData = Object.entries(categoryMistakeCounts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return { bandBreakdown, categoryChartData };
  }, [userData]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Phân tích Tiến độ & Chẩn đoán Điểm yếu</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Theo dõi mức độ làm chủ theo từng giai đoạn (Stages 1–3) và từng cấp độ IELTS Band 6.0 → 7.0
        </p>
      </div>

      {/* Stage Completion Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {STAGES_META.map(st => {
          const topics = GRAMMAR_TOPICS.filter(t => t.stage === st.id);
          const done = topics.filter(t => userData.topicProgress[t.id]?.status === 'completed').length;
          const pct = Math.round((done / topics.length) * 100);
          return (
            <div key={st.id} className="p-5 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between">
                <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${st.bgSoft} ${st.textAccent}`}>{st.code}</span>
                <span className="text-sm font-bold">{pct}%</span>
              </div>
              <h3 className="font-bold text-base">{st.title}</h3>
              <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: st.accent }} />
              </div>
              <div className="text-xs text-slate-500">{done} / {topics.length} chủ điểm đã hoàn thành</div>
            </div>
          );
        })}
      </div>

      {/* Band 6.0 / 6.5 / 7.0 Mastery & Mistake Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 space-y-4">
          <h3 className="font-bold text-base">Mức độ làm chủ theo Band 6.0 / 6.5 / 7.0</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.bandBreakdown}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="band" tick={{ fontSize: 12 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="masteryPct" name="Mức độ hoàn thành (%)" fill="#5B89B3" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 space-y-4">
          <h3 className="font-bold text-base">Chẩn đoán nhóm lỗi hay gặp nhất</h3>
          {analytics.categoryChartData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500">
              Chưa có dữ liệu lỗi sai để vẽ biểu đồ phân bổ.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.categoryChartData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="name" type="category" width={130} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Số lần mắc lỗi" fill="#8B78B5" radius={[0, 8, 8, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// VIEW 11: USER PROFILE (ACCOUNT, BOOKMARKED TOPICS, SUBMITTED ESSAYS ARCHIVE)
// ============================================================================
function UserProfileView({ user, userData, persistUserData, onOpenTopic, onNavigate, showToast }) {
  const [nameInput, setNameInput] = useState(userData.profile.displayName);
  const [bandInput, setBandInput] = useState(userData.profile.targetBand);

  const bookmarkedTopics = GRAMMAR_TOPICS.filter(t => userData.topicProgress[t.id]?.bookmarked);

  const handleSaveProfile = (e) => {
    e.preventDefault();
    persistUserData(prev => ({
      ...prev,
      profile: {
        ...prev.profile,
        displayName: nameInput.trim() || prev.profile.displayName,
        targetBand: bandInput
      }
    }));
    showToast("Đã cập nhật thông tin hồ sơ cá nhân!", "success");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Hồ sơ Học viên (User Profile)</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Quản lý mục tiêu IELTS, các chủ điểm đã đánh dấu và kho bài luận đã luyện tập
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Profile Form */}
        <form onSubmit={handleSaveProfile} className="p-5 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 space-y-4">
          <h3 className="font-bold text-base">Thông tin Tài khoản</h3>
          <div>
            <label className="block text-xs font-semibold mb-1">Tên hiển thị</label>
            <input
              type="text"
              value={nameInput}
              onChange={e => setNameInput(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Email / Trạng thái đồng bộ</label>
            <div className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-500">
              {user ? (user.email || `Cloud Guest (${user.uid.slice(0, 8)}...)`) : "Chưa đăng nhập"}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Mục tiêu IELTS Grammar Band</label>
            <select
              value={bandInput}
              onChange={e => setBandInput(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-sm"
            >
              <option value="6.5">Band 6.5</option>
              <option value="7.0">Band 7.0</option>
              <option value="7.5+">Band 7.5+</option>
            </select>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#5B89B3] hover:bg-[#49769E] text-white text-xs font-semibold"
          >
            Lưu thay đổi
          </button>
        </form>

        {/* Bookmarked Topics */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 space-y-3">
          <h3 className="font-bold text-base">Chủ điểm đã đánh dấu ({bookmarkedTopics.length})</h3>
          {bookmarkedTopics.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              Bạn chưa đánh dấu chủ điểm nào. Hãy nhấn biểu tượng Bookmark ở Thư viện 20 Chủ điểm để lưu nhanh tại đây.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {bookmarkedTopics.map(t => (
                <div
                  key={t.id}
                  onClick={() => onOpenTopic(t.id, 'theory')}
                  className="p-3.5 rounded-xl border border-[#E5E7EB] dark:border-slate-700 hover:border-[#8B78B5] cursor-pointer flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-bold">{t.code}. {t.title}</div>
                    <div className="text-[11px] text-slate-500">{t.viTitle}</div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Submitted Essays Archive */}
      <div className="p-5 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base">Kho bài viết đã luyện trong Writing Lab ({userData.essays.length})</h3>
          <button onClick={() => onNavigate('writing')} className="text-xs text-[#5B89B3] hover:underline">
            + Viết bài mới
          </button>
        </div>
        {userData.essays.length === 0 ? (
          <p className="text-xs text-slate-500">Chưa có bài viết nào được lưu.</p>
        ) : (
          <div className="space-y-3">
            {userData.essays.map(essay => (
              <div key={essay.id} className="p-4 rounded-2xl bg-[#FAFAF8] dark:bg-slate-800/70 border border-[#E5E7EB] dark:border-slate-700 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-[#5B89B3]">{essay.topic} • Trọng tâm: {essay.targetTopicTitle}</span>
                  <span className="text-slate-400">{new Date(essay.timestamp).toLocaleDateString('vi-VN')}</span>
                </div>
                <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">{essay.text}</p>
                {essay.rewriteText && (
                  <div className="p-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300">
                    <strong>✍️ Bản viết lại (Rewrite):</strong> {essay.rewriteText}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// VIEW 12: SETTINGS (DARK MODE, DAILY GOAL, GEMINI API CONFIG, EXPORT/RESET)
// ============================================================================
function SettingsView({ user, userData, persistUserData, showToast }) {
  const [dailyGoal, setDailyGoal] = useState(userData.profile.dailyGoalMinutes || 30);
  const [customKey, setCustomKey] = useState(userData.settings.customGeminiKey || '');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSaveSettings = (e) => {
    e.preventDefault();
    persistUserData(prev => ({
      ...prev,
      profile: { ...prev.profile, dailyGoalMinutes: Number(dailyGoal) },
      settings: { ...prev.settings, customGeminiKey: customKey.trim() }
    }));
    showToast("Đã lưu cài đặt hệ thống!", "success");
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(userData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-english-grammar-lab-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Đã xuất dữ liệu học tập thành công!", "success");
  };

  const handleResetProgress = () => {
    const fresh = createInitialUserData(userData.profile.displayName, userData.profile.email);
    fresh.settings = userData.settings;
    persistUserData(fresh);
    setConfirmReset(false);
    showToast("Đã đặt lại toàn bộ dữ liệu tiến độ học tập.", "info");
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Cài đặt Hệ thống (Settings)</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Tùy chỉnh giao diện, mục tiêu học tập hàng ngày, cấu hình AI và sao lưu dữ liệu
        </p>
      </div>

      <form onSubmit={handleSaveSettings} className="p-6 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 space-y-5">
        {/* Theme Toggle */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="text-sm font-bold">Giao diện Tối (Deep Slate Dark Mode)</div>
            <div className="text-xs text-slate-500">Chuyển đổi giữa nền Warm White học thuật và Deep Slate dịu mắt</div>
          </div>
          <button
            type="button"
            onClick={() => persistUserData(p => ({ ...p, settings: { ...p.settings, darkMode: !p.settings?.darkMode } }))}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition ${
              userData.settings?.darkMode
                ? 'bg-[#7FA6C9]/25 text-[#A3C5E5]'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {userData.settings?.darkMode ? <><Moon className="w-4 h-4" /> Đang bật Dark Mode</> : <><Sun className="w-4 h-4" /> Đang dùng Light Mode</>}
          </button>
        </div>

        {/* Daily Goal */}
        <div>
          <label className="block text-xs font-bold mb-1.5">Mục tiêu thời gian học mỗi ngày (phút)</label>
          <input
            type="number"
            min={10}
            max={180}
            value={dailyGoal}
            onChange={e => setDailyGoal(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-[#FAFAF8] dark:bg-slate-800 text-sm"
          />
        </div>

        {/* Gemini API Status & Optional Custom Key */}
        <div className="p-4 rounded-2xl bg-[#FAFAF8] dark:bg-slate-800/70 border border-[#E5E7EB] dark:border-slate-700 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold flex items-center gap-1.5 text-[#5B89B3]">
              <Key className="w-3.5 h-3.5" /> Trạng thái AI Engine (gemini-3-flash-preview)
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
              Runtime Ready
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Hệ thống tự động sử dụng Gemini Runtime tích hợp. Nếu muốn dùng khóa cá nhân dự phòng, bạn có thể nhập bên dưới (tùy chọn):
          </p>
          <input
            type="password"
            value={customKey}
            onChange={e => setCustomKey(e.target.value)}
            placeholder="AIza... (Để trống để dùng khóa mặc định của hệ thống)"
            className="w-full px-3.5 py-2 rounded-xl border border-[#E5E7EB] dark:border-slate-600 bg-white dark:bg-slate-900 text-xs"
          />
        </div>

        <button
          type="submit"
          className="px-6 py-2.5 rounded-xl bg-[#5B89B3] hover:bg-[#49769E] text-white text-xs font-semibold"
        >
          Lưu cài đặt
        </button>
      </form>

      {/* Export / Reset Study Data */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#1F2937] border border-[#E5E7EB] dark:border-slate-700 space-y-4">
        <h3 className="font-bold text-sm">Sao lưu & Quản lý Dữ liệu Học tập</h3>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJSON}
            className="px-4 py-2.5 rounded-xl bg-[#8AB09E]/20 hover:bg-[#8AB09E]/30 text-[#426E5A] dark:text-[#A3C9B7] text-xs font-semibold"
          >
            Xuất dữ liệu học tập (.JSON)
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
            >
              Đặt lại toàn bộ tiến độ
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetProgress}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold"
              >
                Xác nhận xóa & Đặt lại
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-2 rounded-xl border text-xs"
              >
                Hủy
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}