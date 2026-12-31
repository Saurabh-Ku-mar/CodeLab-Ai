import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Save, Trash2 } from 'lucide-react';
import {
  clearPersonalAiKeys,
  hasPersonalAiKey,
  savePersonalAiKey,
  type PersonalAiProvider,
} from '../lib/aiKeyStore';

const PROVIDERS: Array<{ id: PersonalAiProvider; label: string; placeholder: string }> = [
  { id: 'gemini', label: 'Google Gemini', placeholder: 'Paste your Gemini API key' },
  { id: 'deepseek', label: 'DeepSeek', placeholder: 'Paste your DeepSeek API key' },
  { id: 'openai', label: 'OpenAI-compatible', placeholder: 'Paste your OpenAI API key' },
];

export const AiKeySettings: React.FC = () => {
  const [selected, setSelected] = useState<PersonalAiProvider>('gemini');
  const [key, setKey] = useState('');
  const [visible, setVisible] = useState(false);
  const [saved, setSaved] = useState(() => PROVIDERS.filter((p) => hasPersonalAiKey(p.id)).map((p) => p.id));
  const [message, setMessage] = useState('');

  const save = () => {
    if (!key.trim()) {
      setMessage('Enter an API key before saving.');
      return;
    }
    savePersonalAiKey(selected, key);
    setSaved((current) => current.includes(selected) ? current : [...current, selected]);
    setKey('');
    setMessage(`${PROVIDERS.find((p) => p.id === selected)?.label} key saved on this device.`);
  };

  const remove = () => {
    savePersonalAiKey(selected, '');
    setSaved((current) => current.filter((item) => item !== selected));
    setKey('');
    setMessage(`${PROVIDERS.find((p) => p.id === selected)?.label} key removed.`);
  };

  const clearAll = () => {
    clearPersonalAiKeys();
    setSaved([]);
    setKey('');
    setMessage('All personal API keys removed from this device.');
  };

  return (
    <section className="mb-4 rounded-xl border border-cyan-500/25 bg-cyan-500/[0.04] p-3">
      <div className="mb-2 flex items-center gap-2">
        <KeyRound className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
        <h3 className="text-xs font-semibold text-slate-900 dark:text-[#F1F5F9]">Personal AI API keys</h3>
        <span className="ml-auto text-[10px] text-slate-500 dark:text-[#718096]">Bring your own key</span>
      </div>
      <p className="mb-3 text-[11px] leading-relaxed text-slate-600 dark:text-[#A8B6C8]">
        Keys are saved in this browser's local storage and sent only with requests to this app's AI backend.
        Use this only on a device you trust. Anyone with access to this browser profile may be able to access saved keys.
      </p>
      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Personal API key provider"
          value={selected}
          onChange={(event) => { setSelected(event.target.value as PersonalAiProvider); setKey(''); setMessage(''); }}
          className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 dark:border-[#1E2D45] dark:bg-[#101D30] dark:text-[#F1F5F9]"
        >
          {PROVIDERS.map((provider) => <option key={provider.id} value={provider.id}>{provider.label}</option>)}
        </select>
        <span className="self-center text-[10px] text-slate-500 dark:text-[#718096]">
          {saved.includes(selected) ? 'Key saved' : 'No key saved'}
        </span>
      </div>
      <div className="mt-2 flex gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            type={visible ? 'text' : 'password'}
            autoComplete="off"
            spellCheck={false}
            value={key}
            onChange={(event) => setKey(event.target.value)}
            placeholder={PROVIDERS.find((p) => p.id === selected)?.placeholder}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 pr-9 text-xs text-slate-900 outline-none focus:border-cyan-500 dark:border-[#1E2D45] dark:bg-[#050B16] dark:text-[#F1F5F9]"
          />
          <button type="button" onClick={() => setVisible((value) => !value)} aria-label={visible ? 'Hide API key' : 'Show API key'} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500">
            {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        </div>
        <button type="button" onClick={save} className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-3 py-2 text-xs font-semibold text-white hover:bg-cyan-500">
          <Save className="h-3.5 w-3.5" /> Save
        </button>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <button type="button" onClick={remove} disabled={!saved.includes(selected)} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-rose-600 hover:bg-rose-500/10 disabled:opacity-40 dark:text-rose-300">
          <Trash2 className="h-3 w-3" /> Remove selected key
        </button>
        <button type="button" onClick={clearAll} disabled={saved.length === 0} className="text-[11px] text-slate-500 underline disabled:opacity-40 dark:text-[#A8B6C8]">
          Clear all keys
        </button>
      </div>
      {message && <p role="status" className="mt-2 text-[11px] text-emerald-700 dark:text-emerald-300">{message}</p>}
    </section>
  );
};
