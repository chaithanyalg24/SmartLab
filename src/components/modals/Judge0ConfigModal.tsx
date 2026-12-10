import React, { useState } from 'react';
import {
  getStoredJudge0Config,
  saveJudge0Config,
  testJudge0Endpoint,
} from '../../services/judge0Service';
import { Judge0Config } from '../../types';
import { X, ShieldAlert, Cpu } from 'lucide-react';

interface Judge0ConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const Judge0ConfigModal: React.FC<Judge0ConfigModalProps> = ({ isOpen, onClose }) => {
  const [config, setConfig] = useState<Judge0Config>(getStoredJudge0Config);
  const [testStatus, setTestStatus] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSave = () => {
    saveJudge0Config(config);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 600);
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestStatus(null);
    try {
      if (config.isMockEnabled) {
        setTestStatus('Native SmartLab Server Sandbox is active: Python 3 & C (GCC) run directly in isolated temp containers on the backend.');
        setIsTesting(false);
        return;
      }
      if (!config.apiKey || !config.baseUrl) {
        setTestStatus('Please enter an HTTPS Judge0 Base URL and API Key.');
        setIsTesting(false);
        return;
      }
      const res = await testJudge0Endpoint(config.baseUrl, config.apiKey);
      setTestStatus(res.message);
    } catch (err: unknown) {
      setTestStatus(err instanceof Error ? err.message : 'Unable to test Judge0 endpoint.');
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl bg-white border border-blue-200 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-blue-100 bg-[#f4f8ff]">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">Code Execution Engine Settings</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-slate-600 hover:text-slate-900 hover:bg-blue-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto text-xs text-slate-700">
          <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-semibold text-emerald-700">Real Isolated Server Compilation</span>
              <p className="text-slate-700 leading-relaxed text-[11px]">
                Python 3 and C (GCC) execute in isolated temporary directories on the server with a 5-second timeout and no simulated outputs. Java execution requires a configured HTTPS Judge0 Cloud API endpoint (or server <code>JUDGE0_API_KEY</code>) because OpenJDK is not pre-installed in this container.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label className="font-semibold text-slate-800 block">Execution Mode</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConfig({ ...config, isMockEnabled: true })}
                className={`p-3 rounded-lg border text-left transition-all ${
                  config.isMockEnabled
                    ? 'bg-blue-50 border-blue-500 text-blue-800 shadow-sm'
                    : 'bg-blue-50/60 border-blue-100 text-slate-600 hover:border-blue-200'
                }`}
              >
                <div className="font-bold mb-0.5">Native Server Sandbox</div>
                <div className="text-[11px] text-slate-600">
                  Real Python 3 &amp; C (GCC) execution directly on the SmartLab backend.
                </div>
              </button>

              <button
                type="button"
                onClick={() => setConfig({ ...config, isMockEnabled: false })}
                className={`p-3 rounded-lg border text-left transition-all ${
                  !config.isMockEnabled
                    ? 'bg-blue-100 border-blue-500 text-blue-800 shadow-sm'
                    : 'bg-blue-50/60 border-blue-100 text-slate-600 hover:border-blue-200'
                }`}
              >
                <div className="font-bold mb-0.5">Judge0 Cloud API Proxy</div>
                <div className="text-[11px] text-slate-600">
                  Containerized Judge0 CE execution for Python, C, and Java 17.
                </div>
              </button>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-blue-100">
            <div>
              <label className="font-medium text-slate-700 mb-1 block">Judge0 HTTPS Base URL</label>
              <input
                type="text"
                value={config.baseUrl}
                onChange={(e) => setConfig({ ...config, baseUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-blue-50/60 border border-blue-200 text-slate-800 font-mono text-xs focus:outline-hidden focus:border-blue-500"
                placeholder="https://judge0-ce.p.rapidapi.com"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-medium text-slate-700">API Key / Auth Token</label>
                <span className="text-[11px] text-slate-500">Proxied securely through SmartLab server</span>
              </div>
              <input
                type="password"
                value={config.apiKey}
                onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-blue-50/60 border border-blue-200 text-slate-800 font-mono text-xs focus:outline-hidden focus:border-blue-500"
                placeholder="RapidAPI Key or X-Auth-Token"
              />
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-blue-100">
            <span className="font-medium text-slate-700 block">Configured Language Runtimes</span>
            <div className="grid grid-cols-3 gap-2 font-mono text-center text-[11px]">
              <div className="p-2 rounded bg-emerald-50 border border-emerald-200">
                <div className="text-slate-700">Python 3</div>
                <div className="font-bold text-emerald-700">Native + ID 71</div>
              </div>
              <div className="p-2 rounded bg-emerald-50 border border-emerald-200">
                <div className="text-slate-700">C (GCC)</div>
                <div className="font-bold text-emerald-700">Native + ID 50</div>
              </div>
              <div className="p-2 rounded bg-amber-50 border border-amber-200">
                <div className="text-slate-700">Java 17</div>
                <div className="font-bold text-amber-700">Judge0 ID 62</div>
              </div>
            </div>
          </div>

          {testStatus && (
            <div className="p-2.5 rounded-lg bg-blue-50/60 border border-blue-200 text-xs text-blue-700">
              {testStatus}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-blue-100 bg-[#f4f8ff] flex items-center justify-between">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={isTesting}
            className="px-3 py-1.5 rounded-lg bg-blue-100 hover:bg-blue-200 text-slate-700 text-xs font-medium transition-colors"
          >
            {isTesting ? 'Testing Link...' : 'Test Connection'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-blue-100 hover:bg-blue-200 text-slate-700 text-xs font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors shadow-xs"
            >
              {savedSuccess ? 'Saved!' : 'Save Configuration'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
