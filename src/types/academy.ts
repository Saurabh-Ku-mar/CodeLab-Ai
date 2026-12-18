import type { SupportedLanguage } from './ide';

export type AcademyLanguageId =
  | 'python'
  | 'javascript'
  | 'typescript'
  | 'html'
  | 'css'
  | 'c'
  | 'cpp'
  | 'java'
  | 'php';

export type TeachingLanguage = 'en' | 'hinglish';

export type AcademyDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type AcademyExerciseType =
  | 'mcq'
  | 'predict-output'
  | 'find-error'
  | 'debug'
  | 'write-code';

export type VisualConceptKind =
  | 'memory-box'
  | 'flow-steps'
  | 'dom-tree'
  | 'box-model'
  | 'type-guard'
  | 'oop-blueprint'
  | 'request-cycle';

export interface BilingualText {
  en: string;
  hinglish: string;
}

export interface VisualConceptNode {
  label: string;
  value?: string;
  detail?: string;
  highlight?: boolean;
}

export interface VisualConceptBlock {
  kind: VisualConceptKind;
  title: string;
  caption: BilingualText;
  nodes: VisualConceptNode[];
}

export interface LineByLineItem {
  line: string;
  en: string;
  hinglish: string;
}

export interface CommonMistakeItem {
  title: string;
  wrongCode: string;
  errorMessage: string;
  fixCode: string;
  explanation: BilingualText;
}

export interface AcademyTestCase {
  id: string;
  label: string;
  stdin?: string;
  expectedOutputContains?: string[];
  expectedOutputExact?: string;
  expectedCodePattern?: string;
  description: string;
}

export interface LessonExercise {
  id: string;
  title: string;
  prompt: BilingualText;
  starterCode: string;
  entryFileName: string;
  expectedOutput: string;
  hints: BilingualText[];
  solutionCode: string;
  solutionExplanation: BilingualText;
  testCases: AcademyTestCase[];
}

export interface LessonQuizQuestion {
  id: string;
  question: BilingualText;
  options: string[];
  correctIndex: number;
  explanation: BilingualText;
}

export interface AcademyLesson {
  id: string;
  languageId: AcademyLanguageId;
  moduleId: string;
  moduleTitle: string;
  order: number;
  slug: string;
  title: string;
  estimatedMinutes: number;
  difficulty: AcademyDifficulty;

  // 1. Lesson title & estimated time -> above
  // 2. Simple introduction ("What will I learn?")
  intro: BilingualText;
  // 3. Learning objectives (bullet points)
  objectives: BilingualText[];
  // 4. Plain-English + Hinglish explanation
  explanation: BilingualText;
  // 5. Real-world analogy
  analogy: BilingualText;
  // 6. Visual diagram or concept block
  visualConcept: VisualConceptBlock;
  // 7. Syntax demonstration
  syntaxDemo: {
    label: string;
    code: string;
    notes: BilingualText;
  };
  // 8. Working code example (editable + runnable)
  workingExample: {
    fileName: string;
    code: string;
    stdin?: string;
    expectedOutput: string;
  };
  // 9. Line-by-line code breakdown
  lineByLine: LineByLineItem[];
  // 10-12. Guided try-it exercise, hints, hidden-until-requested solution
  exercise: LessonExercise;
  // 13. Common mistakes & error guide
  commonMistakes: CommonMistakeItem[];
  // 14. Mini quiz (3-5 questions)
  quiz: LessonQuizQuestion[];
  // 15. Lesson summary
  summary: BilingualText;
  // 16. Next lesson link
  nextLessonSlug: string | null;
}

export interface AcademyModule {
  id: string;
  languageId: AcademyLanguageId;
  order: number;
  title: string;
  summary: BilingualText;
  lessons: AcademyLesson[];
}

export interface AcademyCourse {
  id: AcademyLanguageId;
  title: string;
  tagline: BilingualText;
  level: AcademyDifficulty;
  shortDescription: BilingualText;
  runtimeLabel: string;
  browserRunnable: boolean;
  sandboxRequired: boolean;
  defaultFileName: string;
  totalEstimatedHours: number;
  modules: AcademyModule[];
}

export interface AcademyPracticeItem {
  id: string;
  languageId: AcademyLanguageId;
  difficulty: AcademyDifficulty;
  type: AcademyExerciseType;
  topic: string;
  title: string;
  prompt: BilingualText;
  codeSnippet?: string;
  starterCode?: string;
  entryFileName?: string;
  options?: string[];
  correctOptionIndex?: number;
  exampleWalkthrough: BilingualText;
  hints: BilingualText[];
  solutionCode?: string;
  solutionExplanation: BilingualText;
  testCases: AcademyTestCase[];
}

export interface AcademyProjectFile {
  path: string;
  language: SupportedLanguage;
  content: string;
}

export interface AcademyGuidedProject {
  id: string;
  languageId: AcademyLanguageId;
  difficulty: AcademyDifficulty;
  title: string;
  estimatedMinutes: number;
  goal: BilingualText;
  requiredConcepts: string[];
  steps: BilingualText[];
  starterFiles: AcademyProjectFile[];
  expectedBehavior: BilingualText;
  testChecklist: string[];
  hints: BilingualText[];
}

export interface AcademyDailyChallenge {
  id: string;
  title: string;
  languageId: AcademyLanguageId;
  difficulty: AcademyDifficulty;
  prompt: BilingualText;
  starterCode: string;
  entryFileName: string;
  testCases: AcademyTestCase[];
  hint: BilingualText;
  solutionCode: string;
  xpReward: number;
}

export interface AcademyAchievementDef {
  id: string;
  title: string;
  description: BilingualText;
  iconName: 'award' | 'flame' | 'code' | 'check' | 'rocket' | 'sparkles';
}

export type AcademyTutorAction =
  | 'explain-concept'
  | 'teach-hinglish'
  | 'give-example'
  | 'explain-error'
  | 'explain-code'
  | 'give-hint'
  | 'generate-practice'
  | 'recommend-next'
  | 'freeform';
