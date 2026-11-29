import { useCallback, useEffect, useState } from 'react';
import { T, SPEECH_LANG } from './i18n.js';
import { seedIfEmpty, listPatients, listVisits, listAlerts, syncPending, resetDemo } from './lib/db.js';
import { speak, setMuted, unlockAudio } from './lib/speech.js';
import { checkCloud, setOnline, onCloudChange } from './lib/cloud.js';
import { getApiKey, setApiKey } from './lib/apikey.js';
import Record from './components/Record.jsx';
import Patients from './components/Patients.jsx';
import Alerts from './components/Alerts.jsx';
import Summary from './components/Summary.jsx';

const TABS = [
  ['record', '🎙️'],
  ['patients', '👥'],
  ['alerts', '🚨'],
  ['summary', '📊'],
];

function useOnline(forceOffline) {
  const [net, setNet] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setNet(true), off = () => setNet(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return net && !forceOffline;
}

export default function App() {
  const [lang, setLang] = useState(() => localStorage.getItem('awaaz.lang') || 'hi');
  const [tab, setTab] = useState('record');
  const [data, setData] = useState({ patients: [], visits: [], alerts: [] });
  const [openId, setOpenId] = useState(null);
  const [started, setStarted] = useState(() => sessionStorage.getItem('awaaz.started') === '1');
  const [settings, setSettings] = useState(false);
  const [forceOffline, setForceOffline] = useState(false);
  const [mute, setMute] = useState(false);
  const [toast, setToast] = useState('');
  const [seenAlerts, setSeenAlerts] = useState(() => localStorage.getItem('awaaz.seenAlerts') || '');
  const online = useOnline(forceOffline);
  const [cloud, setCloud] = useState(false); // Sarvam reachable

  useEffect(() => {
    const off = onCloudChange(setCloud);
    checkCloud();
    return off;
  }, []);
  useEffect(() => setOnline(online), [online]);
  const t = T[lang];

  const refresh = useCallback(async () => {
    const [patients, visits, alerts] = await Promise.all([listPatients(), listVisits(), listAlerts()]);
    setData({ patients, visits, alerts });
  }, []);

  useEffect(() => {
    seedIfEmpty().then(refresh);
  }, [refresh]);

  useEffect(() => {
    localStorage.setItem('awaaz.lang', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => setMuted(mute), [mute]);

  // Back online -> sync queued visits and alerts
  useEffect(() => {
    if (!online) return;
    syncPending().then((n) => {
      if (n) {
        setToast(t.synced(n));
        refresh();
        setTimeout(() => setToast(''), 3500);
      }
    });
  }, [online]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (tab === 'alerts' && data.alerts[0]) {
      localStorage.setItem('awaaz.seenAlerts', data.alerts[0].created_at);
      setSeenAlerts(data.alerts[0].created_at);
    }
  }, [tab, data.alerts]);

  const unseen = data.alerts.filter((a) => a.created_at > seenAlerts).length;

  function begin() {
    sessionStorage.setItem('awaaz.started', '1');
    setStarted(true);
    unlockAudio();
    speak(t.greet, SPEECH_LANG[lang]);
  }

  const openPatient = (id) => {
    setOpenId(id);
    setTab('patients');
  };

  return (
    <div className="min-h-dvh max-w-md mx-auto flex flex-col bg-cream">
      <header className="sticky top-0 z-10 bg-teal-700 text-white px-4 pt-3 pb-3 shadow">
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold leading-tight">{t.hello} 🙏</h1>
            <p className="text-teal-100 text-base">
              {t.role} · <span className="font-semibold">आवाज़ डायरी</span>
            </p>
          </div>
          <button
            onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')}
            className="tap min-w-[56px] rounded-xl bg-white/15 font-bold px-3"
            aria-label="Change language"
          >
            {lang === 'hi' ? 'EN' : 'हि'}
          </button>
          <button onClick={() => setSettings(true)} className="tap w-14 rounded-xl bg-white/15 text-2xl" aria-label={t.settings}>
            ⚙️
          </button>
        </div>
      </header>

      {!online && <div className="bg-saffron-500 text-slate-900 text-center font-semibold py-2 text-lg">📴 {t.offline}</div>}
      {toast && <div className="bg-green-600 text-white text-center font-semibold py-2">✓ {toast}</div>}

      <main className="flex-1 px-4 pt-4 pb-28">
        {tab === 'record' && <Record lang={lang} online={online} cloud={cloud} patients={data.patients} visits={data.visits} onSaved={refresh} onOpenPatient={openPatient} />}
        {tab === 'patients' && <Patients lang={lang} patients={data.patients} visits={data.visits} openId={openId} setOpenId={setOpenId} />}
        {tab === 'alerts' && <Alerts lang={lang} alerts={data.alerts} onOpenPatient={openPatient} />}
        {tab === 'summary' && <Summary lang={lang} visits={data.visits} />}
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-10 bg-white border-t border-slate-200 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
        <div className="max-w-md mx-auto grid grid-cols-4">
          {TABS.map(([id, icon]) => (
            <button
              key={id}
              onClick={() => {
                setTab(id);
                if (id === 'patients') setOpenId(null);
              }}
              aria-current={tab === id ? 'page' : undefined}
              className={`relative h-[68px] flex flex-col items-center justify-center gap-0.5 text-base font-semibold ${tab === id ? 'text-teal-800' : 'text-slate-500'}`}
            >
              {tab === id && <span className="absolute top-0 inset-x-4 h-1 rounded-b bg-saffron-500" />}
              <span className="text-2xl" aria-hidden="true">{icon}</span>
              {t.tabs[id]}
              {id === 'alerts' && unseen > 0 && (
                <span className="absolute top-1.5 right-[22%] min-w-[24px] h-6 px-1 rounded-full bg-danger text-white text-sm grid place-items-center">{unseen}</span>
              )}
            </button>
          ))}
        </div>
      </nav>

      {!started && (
        <div className="fixed inset-0 z-30 bg-teal-700 text-white flex flex-col items-center justify-center gap-6 p-8 text-center">
          <p className="text-6xl">🎙️📒</p>
          <h1 className="text-4xl font-bold">आवाज़ डायरी</h1>
          <p className="text-xl text-teal-100">{lang === 'hi' ? 'बोलिए, लिखने का काम हम करेंगे' : 'You speak, we do the writing'}</p>
          <button onClick={begin} className="tap rounded-full bg-saffron-500 text-slate-900 text-2xl font-bold px-10 py-4 shadow-mic">
            {lang === 'hi' ? 'शुरू करें 🔊' : 'Start 🔊'}
          </button>
        </div>
      )}

      {settings && (
        <Settings
          lang={lang}
          onClose={() => setSettings(false)}
          forceOffline={forceOffline}
          cloud={cloud}
          setForceOffline={setForceOffline}
          mute={mute}
          setMute={setMute}
          onReset={async () => {
            await resetDemo();
            await refresh();
            setSettings(false);
          }}
        />
      )}
    </div>
  );
}

function Settings({ lang, onClose, cloud, forceOffline, setForceOffline, mute, setMute, onReset }) {
  const t = T[lang];
  const [key, setKey] = useState(getApiKey());
  return (
    <div className="fixed inset-0 z-40 bg-black/40 flex items-end" onClick={onClose}>
      <div className="w-full max-w-md mx-auto bg-white rounded-t-3xl p-5 flex flex-col gap-4" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-2xl font-bold">{t.settings}</h2>
        <label className="flex flex-col gap-1">
          <span className="text-slate-600">{t.apiKey}</span>
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            onBlur={() => setApiKey(key)}
            placeholder="sk-ant-…"
            className="tap rounded-2xl border-2 border-slate-300 px-4"
          />
          <span className="text-sm text-slate-500">{t.aiMode(!!key)}</span>
        </label>
        <p className={`rounded-2xl px-4 py-3 font-semibold ${cloud ? 'bg-teal-50 text-teal-800' : 'bg-slate-100 text-slate-600'}`}>
          {cloud ? '✓ Sarvam AI: Saaras (सुनना) · Bulbul (बोलना) · Sarvam 105B (समझना)' : lang === 'hi' ? 'Sarvam AI उपलब्ध नहीं – फ़ोन की आवाज़ और ऑफ़लाइन समझ चल रही है' : 'Sarvam AI unavailable – using on-device voice and offline parser'}
        </p>
        <Toggle label={t.simOffline} on={forceOffline} set={setForceOffline} />
        <Toggle label={t.mute} on={mute} set={setMute} />
        <button className="tap rounded-2xl bg-slate-100 font-semibold" onClick={onReset}>
          ↺ {t.reset}
        </button>
        <button
          className="tap rounded-2xl bg-teal-700 text-white font-bold text-xl"
          onClick={() => {
            setApiKey(key);
            onClose();
          }}
        >
          {t.close}
        </button>
      </div>
    </div>
  );
}

function Toggle({ label, on, set }) {
  return (
    <button onClick={() => set(!on)} className="tap flex items-center justify-between rounded-2xl bg-slate-50 px-4" role="switch" aria-checked={on}>
      <span className="text-lg">{label}</span>
      <span className={`w-14 h-8 rounded-full p-1 transition ${on ? 'bg-teal-700' : 'bg-slate-300'}`}>
        <span className={`block w-6 h-6 rounded-full bg-white transition ${on ? 'translate-x-6' : ''}`} />
      </span>
    </button>
  );
}
