import { useState, useEffect, useRef } from 'react';
import { Upload, Play, Trash2, Package, RotateCw, AlertCircle } from 'lucide-react';

export default function ApkManager({ onLogMessage }) {
  const [installedApps, setInstalledApps] = useState([]);
  const [isLoadingPackages, setIsLoadingPackages] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const fileInputRef = useRef(null);

  // Fetch real third-party packages from running Android container
  const fetchPackages = async () => {
    setIsLoadingPackages(true);
    try {
      const res = await fetch('http://localhost:8008/api/packages');
      if (res.ok) {
        const data = await res.json();
        setInstalledApps(data.packages || []);
      }
    } catch {
      // Stream server might be offline or still starting
    } finally {
      setIsLoadingPackages(false);
    }
  };

  useEffect(() => {
    fetchPackages();
  }, []);

  const handleUploadApk = (file) => {
    if (!file || !file.name.toLowerCase().endsWith('.apk')) {
      alert('Please choose a valid .apk application package.');
      return;
    }

    setIsUploading(true);
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    setUploadProgress(`Streaming '${file.name}' (${sizeMb} MB)...`);
    if (onLogMessage) onLogMessage('PackageManager', `>> Uploading '${file.name}' (${sizeMb} MB) to ADB installer...`);

    const formData = new FormData();
    formData.append('file', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', 'http://localhost:8008/api/upload-apk');
    xhr.timeout = 300000;

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        const pct = Math.round((e.loaded / e.total) * 100);
        setUploadProgress(`Uploading: ${pct}% (${(e.loaded / 1048576).toFixed(1)} / ${sizeMb} MB)...`);
      }
    };

    xhr.onload = () => {
      setIsUploading(false);
      setUploadProgress('');
      try {
        const res = JSON.parse(xhr.responseText);
        if (res.success) {
          const pkgName = res.launched_package || file.name.replace('.apk', '');
          if (onLogMessage) onLogMessage('PackageManager', `✓ Installed & Launched '${file.name}' (${pkgName}) via ADB.`);
          fetchPackages();
        } else {
          if (onLogMessage) onLogMessage('PackageManager', `❌ ADB Install Error: ${res.error || res.raw_output || 'Unknown error'}`);
        }
      } catch {
        if (xhr.status >= 200 && xhr.status < 300) {
          if (onLogMessage) onLogMessage('PackageManager', `✓ Processed '${file.name}' on device.`);
          fetchPackages();
        } else {
          if (onLogMessage) onLogMessage('PackageManager', `❌ Upload failed with HTTP ${xhr.status}`);
        }
      }
    };

    xhr.onerror = () => {
      setIsUploading(false);
      setUploadProgress('');
      if (onLogMessage) onLogMessage('PackageManager', `❌ Network error connecting to stream bridge (localhost:8008).`);
    };

    xhr.send(formData);
  };

  const launchApp = async (pkg) => {
    if (onLogMessage) onLogMessage('ActivityManager', `🚀 adb shell monkey -p ${pkg.package_name} -c android.intent.category.LAUNCHER 1`);
    try {
      const res = await fetch('http://localhost:8008/api/launch-app', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ package: pkg.package_name })
      });
      if (res.ok && onLogMessage) {
        onLogMessage('ActivityManager', `✓ Launched ${pkg.package_name}`);
      }
    } catch {
      // Fallback
    }
  };

  const uninstallApp = async (pkg) => {
    if (onLogMessage) onLogMessage('PackageManager', `>> adb shell pm uninstall ${pkg.package_name}...`);
    try {
      const res = await fetch('http://localhost:8008/api/uninstall-apk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ package: pkg.package_name })
      });
      if (res.ok) {
        if (onLogMessage) onLogMessage('PackageManager', `✓ Package ${pkg.package_name} uninstalled.`);
        fetchPackages();
      }
    } catch {
      setInstalledApps(prev => prev.filter(a => a.package_name !== pkg.package_name));
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Upload & Drag-Drop Card */}
      <div 
        onClick={() => fileInputRef.current?.click()}
        className="p-5 border-2 border-dashed border-slate-800 hover:border-indigo-500/80 bg-slate-900/50 hover:bg-slate-900/80 rounded-2xl cursor-pointer transition-all flex flex-col items-center justify-center text-center gap-2 group"
      >
        <input 
          type="file" 
          ref={fileInputRef} 
          accept=".apk" 
          className="hidden" 
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) handleUploadApk(e.target.files[0]);
          }} 
        />
        <div className="w-10 h-10 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 group-hover:scale-110 transition-transform">
          <Upload className="w-5 h-5" />
        </div>
        <div>
          <h4 className="text-xs font-bold text-slate-200">Upload Android APK Package</h4>
          <p className="text-[11px] text-slate-400">Drag & drop or click to install directly via ADB</p>
          <span className="text-[10px] text-slate-500 font-mono block mt-0.5">Supports Universal & x86_64 packages</span>
        </div>
        {isUploading && (
          <div className="w-full mt-2 text-center text-xs font-mono text-amber-400 animate-pulse">
            {uploadProgress}
          </div>
        )}
      </div>

      {/* 2. Real Installed Apps List */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Package className="w-4 h-4 text-indigo-400" />
            <span>Installed Packages ({installedApps.length})</span>
          </h4>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-500 font-mono">pm list packages -3</span>
            <button
              type="button"
              onClick={fetchPackages}
              className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors cursor-pointer"
              title="Refresh installed packages from ADB"
            >
              <RotateCw className={`w-3 h-3 ${isLoadingPackages ? 'animate-spin text-indigo-400' : ''}`} />
            </button>
          </div>
        </div>

        {installedApps.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-xs border border-dashed border-slate-800/80 rounded-xl space-y-1.5">
            <Package className="w-6 h-6 mx-auto text-slate-600 mb-1" />
            <p className="font-bold text-slate-400">No third-party packages installed</p>
            <p className="text-[11px] text-slate-500 font-mono">
              Upload an .apk package above to install and launch on Android 13
            </p>
          </div>
        ) : (
          <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
            {installedApps.map(app => (
              <div 
                key={app.package_name}
                className="p-2.5 rounded-xl border border-slate-800 bg-slate-950 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-base">{app.icon}</span>
                  <div>
                    <div className="font-bold text-slate-200">{app.app_name}</div>
                    <div className="text-[10px] text-slate-500 font-mono truncate max-w-[150px]">{app.package_name}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => launchApp(app)}
                    className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Launch</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => uninstallApp(app)}
                    className="p-1 text-slate-400 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                    title="Uninstall"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
