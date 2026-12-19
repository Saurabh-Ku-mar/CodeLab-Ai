import type { SupportedLanguage } from './ide';

export type AcademyLanguageId = 'python';

export type TeachingLanguage = 'en' | 'hinglish';

export type AcademyStage =
  | 'Beginner'
  | 'Intermediate'
  | 'Advanced'
  | 'Professional'
  | 'Projects';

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
  | 'oop-blueprint'
  | 'request-cycle'
  | 'type-guard';

export interface BilingualText {
  en: string;
  /** Hindi / Hinglish learner-friendly explanation */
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
  languageId: 'python';
  stage: AcademyStage;
  chapterNumber: number;
  moduleId: string;
  moduleTitle: string;
  order: number;
  slug: string;
  title: string;
  estimatedMinutes: number;
  difficulty: AcademyDifficulty;

  intro: BilingualText;
  objectives: BilingualText[];
  explanation: BilingualText;
  analogy: BilingualText;
  visualConcept: VisualConceptBlock;
  syntaxDemo: {
    label: string;
    code: string;
    notes: BilingualText;
  };
  workingExample: {
    fileName: string;
    code: string;
    stdin?: string;
    expectedOutput: string;
  };
  lineByLine: LineByLineItem[];
  exercise: LessonExercise;
  commonMistakes: CommonMistakeItem[];
  quiz: LessonQuizQuestion[];
  assessmentPrompt: BilingualText;
  summary: BilingualText;
  nextLessonSlug: string | null;
}

export interface AcademyModule {
  id: string;
  languageId: 'python';
  stage: AcademyStage;
  order: number;
  title: string;
  summary: BilingualText;
  lessons: AcademyLesson[];
}

export interface AcademyCourse {
  id: 'python';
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
  languageId: 'python';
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
  languageId: 'python';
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
  languageId: 'python';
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
