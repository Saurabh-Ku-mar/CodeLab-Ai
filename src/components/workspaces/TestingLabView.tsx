import React, { useState } from 'react';
import { CheckCircle2, FlaskConical, Play, XCircle } from 'lucide-react';
import { runPyodideOnce } from '../../lib/academy/runtimeRunner';

interface TestItemReport {
  name: string;
  status: 'passed' | 'failed';
  detail?: string;
}

interface TestSuiteReport {
  total: number;
  passed: number;
  failed: number;
  tests: TestItemReport[];
}

const DEFAULT_SOURCE = `def calculate_discount(price: float, percent: float) -> float:
    if percent < 0 or percent > 100:
        raise ValueError("Percent must be between 0 and 100")
    return round(price * (1 - percent / 100), 2)
`;

const DEFAULT_TESTS = `class TestDiscount(unittest.TestCase):
    def test_standard_discount(self):
        self.assertEqual(calculate_discount(1000, 10), 900.0)

    def test_zero_discount(self):
        self.assertEqual(calculate_discount(250, 0), 250.0)

    def test_invalid_negative_raises(self):
        with self.assertRaises(ValueError):
            calculate_discount(100, -5)
`;

export const TestingLabView: React.FC = () => {
  const [sourceCode, setSourceCode] = useState(DEFAULT_SOURCE);
  const [testCode, setTestCode] = useState(DEFAULT_TESTS);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<TestSuiteReport | null>(null);
  const [rawError, setRawError] = useState('');
  const [durationMs, setDurationMs] = useState<number | null>(null);

  const runSuite = async () => {
    setRunning(true);
    setReport(null);
    setRawError('');
    try {
      const harness = `
import json, unittest, traceback

${sourceCode}

${testCode}

class _JsonResult(unittest.TestResult):
    def __init__(self):
        super().__init__()
        self.items = []
    def addSuccess(self, test):
        super().addSuccess(test)
        self.items.append({"name": test._testMethodName, "status": "passed"})
    def addFailure(self, test, err):
        super().addFailure(test, err)
        self.items.append({"name": test._testMethodName, "status": "failed", "detail": str(err[1])})
    def addError(self, test, err):
        super().addError(test, err)
        self.items.append({"name": test._testMethodName, "status": "failed", "detail": "".join(traceback.format_exception_only(err[0], err[1])).strip()})

_loader = unittest.TestLoader()
_suite = unittest.TestSuite()
for _obj in list(globals().values()):
    if isinstance(_obj, type) and issubclass(_obj, unittest.TestCase) and _obj is not unittest.TestCase:
        _suite.addTests(_loader.loadTestsFromTestCase(_obj))
_res = _JsonResult()
_suite.run(_res)
print("__CODELAB_TEST_JSON__" + json.dumps({
    "total": len(_res.items),
    "passed": sum(1 for i in _res.items if i["status"] == "passed"),
    "failed": sum(1 for i in _res.items if i["status"] == "failed"),
    "tests": _res.items
}))
`;
      const res = await runPyodideOnce(harness, 'test_suite.py');
      setDurationMs(res.durationMs);
      const marker = '__CODELAB_TEST_JSON__';
      const idx = res.stdout.indexOf(marker);
      if (idx >= 0) {
        const jsonPart = res.stdout.slice(idx + marker.length).trim().split('\n')[0];
        setReport(JSON.parse(jsonPart) as TestSuiteReport);
      } else {
        setRawError(res.stderr || res.stdout || 'No test cases were discovered.');
      }
    } catch (err) {
      setRawError(err instanceof Error ? err.message : 'Failed to parse test results.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 pb-20 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
            <FlaskConical className="h-5 w-5 text-cyan-500" />
            <span>Python Testing Lab</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-[#A8B6C8]">
            Execute real Python unittest / pytest-style assertions inside an isolated Pyodide Web Worker.
          </p>
        </div>
        <button
          type="button"
          disabled={running}
          onClick={() => void runSuite()}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          <span>{running ? 'Running Suite...' : 'Run Unit Tests'}</span>
        </button>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs font-bold text-slate-800 dark:text-white">
            Source Module (app.py)
          </div>
          <textarea
            rows={12}
            value={sourceCode}
            onChange={(e) => setSourceCode(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-cyan-100"
          />
        </section>

        <section className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="text-xs font-bold text-slate-800 dark:text-white">
            Test Suite (test_app.py · unittest.TestCase)
          </div>
          <textarea
            rows={12}
            value={testCode}
            onChange={(e) => setTestCode(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-cyan-500 focus:outline-none dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-emerald-200"
          />
        </section>
      </div>

      {rawError && (
        <pre className="overflow-auto rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 font-mono text-xs text-rose-800 dark:text-rose-200">
          {rawError}
        </pre>
      )}

      {report && (
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-[#1E2D45] dark:bg-[#091426]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Test Execution Report
            </h2>
            <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
              <span className="text-emerald-500">{report.passed} passed</span>
              <span className="text-rose-500">{report.failed} failed</span>
              <span className="text-slate-500">{report.total} total</span>
              {durationMs !== null && <span className="text-slate-400">{durationMs} ms</span>}
            </div>
          </div>

          <div className="space-y-2">
            {report.tests.map((t) => (
              <div
                key={t.name}
                className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                  t.status === 'passed'
                    ? 'border-emerald-500/30 bg-emerald-500/10'
                    : 'border-rose-500/30 bg-rose-500/10'
                }`}
              >
                {t.status === 'passed' ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                )}
                <div className="min-w-0">
                  <div className="font-mono font-semibold text-slate-900 dark:text-white">
                    {t.name}
                  </div>
                  {t.detail && (
                    <div className="mt-0.5 text-rose-700 dark:text-rose-200">{t.detail}</div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-slate-500 dark:text-[#A8B6C8]">
            Coverage note: Browser unittest executes assertions directly in Pyodide. Full line-coverage reporting (`pytest --cov`) requires running in the optional backend Linux sandbox.
          </p>
        </section>
      )}
    </div>
  );
};
