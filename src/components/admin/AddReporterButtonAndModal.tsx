import React, { useState } from 'react';
import { UserPlus, X, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { getStoredAccessToken } from '../../services/apiClient';

interface AddReporterButtonAndModalProps {
  onReporterCreated: () => void;
}

export const AddReporterButtonAndModal: React.FC<AddReporterButtonAndModalProps> = ({
  onReporterCreated,
}) => {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [badgeNumber, setBadgeNumber] = useState('');
  const [assignedDivision, setAssignedDivision] = useState('भोपाल संभाग');
  const [assignedDistricts, setAssignedDistricts] = useState('भोपाल');
  const [role, setRole] = useState('trusted_reporter');
  const [upiId, setUpiId] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('कृपया संवाददाता का पूरा नाम दर्ज करें।');
      return;
    }
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const token = getStoredAccessToken();
      const res = await fetch('/api/v1/admin/reporters', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          badgeNumber: badgeNumber.trim() || undefined,
          assignedDivision: assignedDivision.trim(),
          assignedDistricts: assignedDistricts
            .split(',')
            .map((d) => d.trim())
            .filter(Boolean),
          role,
          upiId: upiId.trim() || undefined,
          status: 'ACTIVE',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error?.message || 'संवाददाता जोड़ने में त्रुटि हुई।');
      }
      setSuccess(`✅ "${json.data.name}" (${json.data.badgeNumber}) सफलतापूर्वक जुड़ गए!`);
      setName('');
      setPhone('');
      setEmail('');
      setBadgeNumber('');
      setUpiId('');
      onReporterCreated();
      window.setTimeout(() => {
        setOpen(false);
        setSuccess(null);
      }, 900);
    } catch (err: any) {
      setError(err?.message || 'संवाददाता सेव नहीं हो सका।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setSuccess(null);
          setOpen(true);
        }}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black text-white bg-[#ED1727] hover:bg-red-700 shadow-xs transition-colors shrink-0 cursor-pointer"
      >
        <UserPlus className="w-3.5 h-3.5" />
        <span>+ नया संवाददाता जोड़ें</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-xs flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h4 className="text-sm font-black">नया मान्यता प्राप्त संवाददाता जोड़ें</h4>
                <p className="text-[11px] text-slate-300">सीधे डेटाबेस (Firestore) में स्थायी रूप से सहेजा जाएगा</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                aria-label="बंद करें"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
              {error && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              {success && (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{success}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">पूरा नाम *</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="उदा. अमित शर्मा"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">मोबाइल नंबर *</label>
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98260 XXXXX"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ईमेल</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="reporter@breakingnewswala.com"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">प्रेस बैज ID (वैकल्पिक)</label>
                  <input
                    value={badgeNumber}
                    onChange={(e) => setBadgeNumber(e.target.value)}
                    placeholder="स्वतः बनेगा (उदा. BNW-REP-0101)"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">संभाग / क्षेत्र</label>
                  <input
                    value={assignedDivision}
                    onChange={(e) => setAssignedDivision(e.target.value)}
                    placeholder="उदा. भोपाल संभाग"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">आवंटित जिले (कॉमा से अलग)</label>
                  <input
                    value={assignedDistricts}
                    onChange={(e) => setAssignedDistricts(e.target.value)}
                    placeholder="उदा. भोपाल, सीहोर"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">भूमिका (Role)</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-red-500"
                  >
                    <option value="trusted_reporter">प्रमाणित संवाददाता (Trusted)</option>
                    <option value="stringer">स्ट्रिंगर (Field Stringer)</option>
                    <option value="bureau_chief">ब्यूरो चीफ (Bureau Chief)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">UPI ID (भुगतान हेतु)</label>
                  <input
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="उदा. name@okaxis"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#ED1727] hover:bg-red-700 text-white font-black flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>संवाददाता जोड़ें</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
