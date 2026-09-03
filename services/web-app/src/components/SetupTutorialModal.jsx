import { useState } from 'react';
import { Terminal, CheckCircle2, Copy, Sparkles, Cpu, ShieldCheck, ChevronLeft, ChevronRight, ArrowRight, Check, Play, GitBranch, Download, ExternalLink } from 'lucide-react';

export default function SetupTutorialModal({ isOpen, onClose }) {
  const [tab, setTab] = useState('auto'); // 'auto' or 'steps'
  const [activeStep, setActiveStep] = useState(0);
  const [copied, setCopied] = useState(false);
  const [copiedAutoCmd, setCopiedAutoCmd] = useState(null);

  if (!isOpen) return null;

  const steps = [
    {
      stepNumber: 1,
      title: "Clone Repository",
      desc: "Clone the project repository to your local machine to obtain the streaming bridge and automated scripts.",
      cmd: "git clone https://github.com/ciobdev/mobile-android-emulator.git && cd mobile-android-emulator",
      tip: "Contains the Python stream server bridge and 1-click startup automation."
    },
    {
      stepNumber: 2,
      title: "Pull Android 13 Docker Image",
      desc: "Downloads the official 64-bit Google APIs Android 13 image with KVM hardware acceleration.",
      cmd: "docker pull budtmo/docker-android:emulator_13.0",
      tip: "Image size is ~3.5 GB. Ensure Docker Desktop has WSL 2 / KVM enabled in settings."
    },
    {
      stepNumber: 3,
      title: "Start Android 13 Container",
      desc: "Spawns the emulator container with /dev/kvm mapped and ports 5555 (ADB), 6080 (noVNC), and 8000 exposed.",
      cmd: 'docker run -d --name mobile-android-sdk --privileged --device /dev/kvm -e DEVICE="Samsung Galaxy S10" -e WEB_VNC="true" -p 6080:6080 -p 5555:5555 -p 8000:8000 budtmo/docker-android:emulator_13.0',
      tip: "Executes QEMU with near-native CPU efficiency via kernel virtualization passthrough."
    },
    {
      stepNumber: 4,
      title: "Verify Boot Completion",
      desc: "Polls the Android OS sys.boot_completed property until the boot sequence finishes completely.",
      cmd: "docker exec mobile-android-sdk adb shell getprop sys.boot_completed",
      tip: "When this command outputs '1', Android 13 is fully booted and ready for display streaming."
    },
    {
      stepNumber: 5,
      title: "Install Bridge Dependency",
      desc: "Install the high-performance async HTTP & WebSocket library required by the bridge.",
      cmd: "pip install aiohttp",
      tip: "Python 3.9+ is recommended. Only 'aiohttp' is needed for binary streaming."
    },
    {
      stepNumber: 6,
      title: "Launch Hardware Stream Bridge",
      desc: "Starts the 60 FPS cropped display streamer and real ADB API bridge on localhost:8008.",
      cmd: "python services/stream-server/stream_server.py",
      tip: "You're done! Return to this browser window — it will automatically detect and display the live Android screen."
    }
  ];

  const currentStep = steps[activeStep];
  const isLastStep = activeStep === steps.length - 1;

  const handleCopy = (cmd) => {
    navigator.clipboard.writeText(cmd);
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
      if (activeStep < steps.length - 1) {
        setActiveStep(prev => prev + 1);
      }
    }, 1200);
  };

  const handleCopyAuto = (cmd, key) => {
    navigator.clipboard.writeText(cmd);
    setCopiedAutoCmd(key);
    setTimeout(() => setCopiedAutoCmd(null), 2000);
  };

  const handleNext = () => {
    if (!isLastStep) {
      setActiveStep(prev => prev + 1);
      setCopied(false);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (activeStep > 0) {
      setActiveStep(prev => prev - 1);
      setCopied(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-in fade-in">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-5 text-slate-100 max-h-[92vh] flex flex-col justify-between">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Android 13 Local Emulator Launcher</h2>
              <p className="text-xs text-slate-400 font-mono">Setup Instructions for Evaluators & Professors</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white text-xs font-bold px-3 py-1 bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
          >
            ✕ Close
          </button>
        </div>

        {/* Evaluator Explanatory Callout */}
        <div className="bg-indigo-950/40 border border-indigo-500/30 rounded-2xl p-3 flex items-start gap-3">
          <Cpu className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <div className="font-bold text-indigo-200">How It Works on Your Machine</div>
            <p className="text-slate-300 leading-relaxed">
              This hosted web client connects to your local machine at <code className="text-indigo-300 font-mono bg-black/40 px-1 py-0.5 rounded">ws://localhost:8008</code>. Once you start Docker and the Python bridge locally, the canvas in your browser will instantly display the live 60 FPS Android 13 emulator.
            </p>
          </div>
        </div>

        {/* Tab Toggle: 1-Click Auto vs Step-by-Step */}
        <div className="flex bg-slate-950 p-1 rounded-2xl border border-slate-800 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('auto')}
            className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
              tab === 'auto'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>1-Click Automated Start (Fastest)</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('steps')}
            className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
              tab === 'steps'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Step-by-Step Manual Guide</span>
          </button>
        </div>

        {/* Tab Content 1: Automated 1-Click Starter */}
        {tab === 'auto' && (
          <div className="space-y-4">
            {/* Windows PowerShell */}
            <div className="bg-slate-950 border border-slate-800/90 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5" />
                  Windows (PowerShell 1-Liner)
                </span>
                <span className="text-[10px] text-slate-500 font-mono">Clones, boots container & streams</span>
              </div>
              <div className="bg-black/90 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3 font-mono text-xs">
                <code className="text-indigo-300 truncate flex-1 select-all">
                  git clone https://github.com/ciobdev/mobile-android-emulator.git; cd mobile-android-emulator; .\start.ps1
                </code>
                <button
                  type="button"
                  onClick={() => handleCopyAuto("git clone https://github.com/ciobdev/mobile-android-emulator.git; cd mobile-android-emulator; .\\start.ps1", 'win')}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 transition-all"
                >
                  {copiedAutoCmd === 'win' ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedAutoCmd === 'win' ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-400">
                Or double-click <code className="text-slate-300">start-emulator.bat</code> after downloading the project.
              </p>
            </div>

            {/* Linux / macOS */}
            <div className="bg-slate-950 border border-slate-800/90 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5" />
                  Linux / macOS (Bash 1-Liner)
                </span>
                <span className="text-[10px] text-slate-500 font-mono">KVM passthrough enabled</span>
              </div>
              <div className="bg-black/90 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-3 font-mono text-xs">
                <code className="text-indigo-300 truncate flex-1 select-all">
                  git clone https://github.com/ciobdev/mobile-android-emulator.git && cd mobile-android-emulator && chmod +x start.sh && ./start.sh
                </code>
                <button
                  type="button"
                  onClick={() => handleCopyAuto("git clone https://github.com/ciobdev/mobile-android-emulator.git && cd mobile-android-emulator && chmod +x start.sh && ./start.sh", 'nix')}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 transition-all"
                >
                  {copiedAutoCmd === 'nix' ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedAutoCmd === 'nix' ? 'Copied!' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="text-center pt-1">
              <a
                href="https://github.com/ciobdev/mobile-android-emulator"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 underline font-mono"
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>View Source on GitHub (ciobdev/mobile-android-emulator)</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        )}

        {/* Tab Content 2: Step-by-Step Manual Stepper */}
        {tab === 'steps' && (
          <div className="space-y-4">
            {/* Step Pills */}
            <div className="flex items-center justify-between gap-1.5 px-1">
              {steps.map((s, idx) => {
                const isCompleted = idx < activeStep;
                const isCurrent = idx === activeStep;
                return (
                  <button
                    key={s.stepNumber}
                    type="button"
                    onClick={() => { setActiveStep(idx); setCopied(false); }}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 ring-2 ring-indigo-400/40'
                        : isCompleted
                        ? 'bg-emerald-950/50 text-emerald-400 border border-emerald-800/40 hover:bg-emerald-900/50'
                        : 'bg-slate-950/60 text-slate-500 border border-slate-800 hover:text-slate-300'
                    }`}
                  >
                    {isCompleted ? <Check className="w-3.5 h-3.5" /> : <span>{s.stepNumber}</span>}
                    <span className="hidden sm:inline text-[11px] truncate">
                      {idx === 0 ? "Clone" : idx === 1 ? "Image" : idx === 2 ? "Run" : idx === 3 ? "Boot" : idx === 4 ? "Pip" : "Bridge"}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Card */}
            <div className="bg-slate-950 border border-slate-800/90 rounded-2xl p-4 space-y-3 shadow-inner">
              <div className="space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-400 bg-indigo-950/80 px-2 py-0.5 rounded-full border border-indigo-800/50">
                  Step {currentStep.stepNumber} of {steps.length}
                </span>
                <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2 pt-1">
                  <Terminal className="w-4 h-4 text-indigo-400 shrink-0" />
                  {currentStep.title}
                </h3>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {currentStep.desc}
              </p>

              <div className="space-y-1.5">
                <div className="text-[10px] font-mono text-slate-400 flex items-center justify-between">
                  <span>TERMINAL COMMAND</span>
                  {copied && <span className="text-emerald-400 font-bold animate-pulse">✓ Copied! Advancing to next step...</span>}
                </div>
                <div className="bg-black/90 border border-slate-800 rounded-xl p-2.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-mono text-xs">
                  <code className="text-indigo-300 break-all flex-1 select-all">
                    {currentStep.cmd}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy(currentStep.cmd)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                      copied
                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                    }`}
                  >
                    {copied ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {currentStep.tip && (
                <div className="bg-indigo-950/20 border border-indigo-900/40 rounded-xl px-3 py-1.5 text-[11px] text-slate-400 flex items-center gap-2">
                  <Cpu className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span>{currentStep.tip}</span>
                </div>
              )}
            </div>

            {/* Stepper Controls */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handlePrev}
                disabled={activeStep === 0}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                  activeStep === 0
                    ? 'opacity-40 bg-slate-800/50 text-slate-500 cursor-not-allowed'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer'
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              <div className="text-xs text-slate-400 font-mono">
                {activeStep + 1} / {steps.length}
              </div>

              <button
                type="button"
                onClick={handleNext}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  isLastStep
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                }`}
              >
                <span>{isLastStep ? 'Finish' : 'Next Step'}</span>
                {isLastStep ? <Check className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-2.5 flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Academic Project — Faculty of Physics, University of Bucharest</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-indigo-400 hover:text-indigo-300 font-bold cursor-pointer"
          >
            Ready to Connect
          </button>
        </div>

      </div>
    </div>
  );
}
