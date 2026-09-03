import { useState } from 'react';
import { Smartphone, HelpCircle, ShieldCheck, FileText } from 'lucide-react';
import RealAndroidStream from './components/RealAndroidStream';
import ApkManager from './components/ApkManager';
import AdbConsole from './components/AdbConsole';
import SetupTutorialModal from './components/SetupTutorialModal';

export default function App() {
  const [navSignal, setNavSignal] = useState(null);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [logs, setLogs] = useState([
    { time: new Date().toLocaleTimeString(), tag: 'System', level: 'INFO', text: 'Mobile Android Virtualization Engine initialized.' },
    { time: new Date().toLocaleTimeString(), tag: 'KVM', level: 'INFO', text: 'Hardware acceleration bound to /dev/kvm.' },
    { time: new Date().toLocaleTimeString(), tag: 'StreamBridge', level: 'INFO', text: 'Listening for canvas frames on ws://localhost:8008/ws/stream.' }
  ]);

  const handleLogMessage = (tag, text, level = 'INFO') => {
    setLogs(prev => [
      { time: new Date().toLocaleTimeString(), tag, level, text },
      ...prev.slice(0, 99)
    ]);
  };

  const dispatchNavKey = (type) => {
    const keyMap = { back: '◀ Back', home: '● Home', recents: '■ Recents' };
    handleLogMessage('InputDispatcher', `adb shell input keyevent (${keyMap[type]})`);
    setNavSignal({ type, timestamp: Date.now() });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-500 selection:text-white">
      {/* Top Navigation Bar */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-md px-6 py-3 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-center text-slate-200 shadow-sm">
            <Smartphone className="w-4.5 h-4.5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-slate-100">
                Android 13 Virtual Device
              </h1>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800/90 text-slate-300 border border-slate-700/60 font-medium">
                API 33
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
              <span>Hardware-accelerated display</span>
              <span className="text-slate-600">·</span>
              <span className="flex items-center gap-1.5 text-emerald-400 text-[11px] font-mono font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                60 FPS Live
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsTutorialOpen(true)}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700/70 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
            <span>Setup Guide</span>
          </button>

          <a
            href="/paper.html"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1.5 bg-slate-800/70 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-all"
            title="Preview IEEE Academic Paper"
          >
            <FileText className="w-3.5 h-3.5 text-indigo-400" />
            <span>IEEE Paper</span>
          </a>
        </div>
      </header>

      {/* Main Workspace Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Pure 100% Borderless Android Device Canvas */}
        <div className="lg:col-span-6 flex flex-col items-center justify-center bg-slate-900/40 border border-slate-800 rounded-2xl p-6 min-h-[680px] shadow-lg relative">
          <div className="text-xs text-slate-400 mb-3 flex items-center justify-between w-[360px]">
            <span className="flex items-center gap-1.5 font-medium text-slate-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Hardware Stream</span>
            </span>
            <span className="text-[11px] font-mono text-slate-500">720×1280 Native</span>
          </div>

          {/* Locked Pure Screen Viewport */}
          <div 
            style={{ width: '360px', height: '640px' }}
            className="bg-black rounded-2xl shadow-2xl flex flex-col relative overflow-hidden border border-slate-800"
          >
            {/* Live Hardware Screen */}
            <div className="flex-1 bg-black overflow-hidden flex flex-col relative select-none">
              <RealAndroidStream 
                navigationSignal={navSignal}
                onSendAdbInput={(ev) => {
                  if (ev.action === 'touch') {
                    handleLogMessage('InputDispatcher', `adb shell input tap ${ev.x} ${ev.y}`);
                  } else if (ev.action === 'swipe') {
                    handleLogMessage('InputDispatcher', `adb shell input swipe ${ev.x1} ${ev.y1} ${ev.x2} ${ev.y2} ${ev.duration}ms`);
                  }
                }}
                onOpenTutorial={() => setIsTutorialOpen(true)}
              />
            </div>

            {/* Hardware Key Navigation Bar */}
            <div className="flex justify-around items-center py-2 bg-slate-950 border-t border-slate-800/80 text-slate-400 text-sm select-none">
              <button 
                type="button" 
                onClick={() => dispatchNavKey('back')}
                title="Back (ADB Keyevent 4)"
                className="hover:text-white px-5 py-1 cursor-pointer transition-colors"
              >
                ◀
              </button>
              <button 
                type="button" 
                onClick={() => dispatchNavKey('home')}
                title="Home (ADB Keyevent 3)"
                className="hover:text-white px-5 py-1 cursor-pointer transition-colors"
              >
                ●
              </button>
              <button 
                type="button" 
                onClick={() => dispatchNavKey('recents')}
                title="Recent Apps (ADB Keyevent 187)"
                className="hover:text-white px-5 py-1 cursor-pointer transition-colors"
              >
                ■
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: APK Manager & ADB Command Suite */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          <ApkManager onLogMessage={handleLogMessage} />
          <AdbConsole logs={logs} onClearLogs={() => setLogs([])} />
        </div>
      </main>

      {/* Interactive Setup Tutorial Modal */}
      <SetupTutorialModal 
        isOpen={isTutorialOpen} 
        onClose={() => setIsTutorialOpen(false)} 
      />
    </div>
  );
}
