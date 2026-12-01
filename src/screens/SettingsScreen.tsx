import React, { useMemo, useState } from 'react';
import { ChevronRight, LogOut, Lock, Plus, Trash2, Smartphone, Moon, Sun, MonitorSmartphone } from 'lucide-react';
import { AppState } from '../state/useAppState';
import { ProgramConfig, SessionTemplate, SessionType } from '../types';
import { DAY_NAMES_TR, DEFAULT_THERAPY_CATEGORIES, getTherapyIcon } from '../data/initialData';
import { MAX_RAPORLU_HOURS_PER_MONTH } from '../utils/dateUtils';
import { Button, Card, Field, Pill, SectionTitle, Segmented, Sheet, inputClass } from '../ui/kit';
import { TYPE_META, formatDuration, formatMoney, DAY_SHORT } from '../ui/meta';

export type ThemePref = 'system' | 'light' | 'dark';

interface Props {
  app: AppState;
  theme: ThemePref;
  onTheme: (t: ThemePref) => void;
  requireLogin: (reason: string) => void;
  onShowInstall: () => void;
}

// Pazartesi'den başlayan hafta sırası
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const SettingsScreen: React.FC<Props> = ({ app, theme, onTheme, requireLogin, onShowInstall }) => {
  const cfg = app.config;
  const [profileOpen, setProfileOpen] = useState(false);
  const [tpl, setTpl] = useState<SessionTemplate | null>(null);
  const [tplIsNew, setTplIsNew] = useState(false);

  const guard = (fn: () => void) => () => (app.authenticated ? fn() : requireLogin('Ayarları değiştirmek için giriş yapın.'));

  const weekly = useMemo(() => {
    const r = cfg.templates.filter((t) => t.type === 'raporlu');
    const o = cfg.templates.filter((t) => t.type === 'ozel');
    const minutes = cfg.templates.reduce((a, t) => a + (t.durationMinutes || 40), 0);
    return { r: r.length, o: o.length, minutes };
  }, [cfg.templates]);

  const toggleDay = (d: number) => {
    const working = cfg.workingDays.includes(d);
    const next: ProgramConfig = {
      ...cfg,
      workingDays: working ? cfg.workingDays.filter((x) => x !== d) : [...cfg.workingDays, d].sort(),
      offDays: working ? [...cfg.offDays, d].sort() : cfg.offDays.filter((x) => x !== d),
    };
    app.saveConfig(next);
  };

  return (
    <div className="anim-screen">
      <div className="px-1 pt-2 pb-4">
        <p className="text-sm font-bold text-muted">Program ve hesap</p>
        <h1 className="text-[28px] leading-tight font-black">Ayarlar</h1>
      </div>

      {/* Hesap */}
      {app.authenticated ? (
        <Card className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-primary-soft text-primary flex items-center justify-center text-xl">👨‍👩‍👦</div>
          <div className="flex-1">
            <p className="font-extrabold">Veli girişi açık</p>
            <p className="text-sm text-muted">Düzenleme ve ödemeler açık</p>
          </div>
          <Button variant="outline" size="sm" icon={<LogOut className="w-4 h-4" />} onClick={app.logout}>
            Çıkış
          </Button>
        </Card>
      ) : (
        <Card className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-card-2 text-muted flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <p className="font-extrabold">Görüntüleme modu</p>
            <p className="text-sm text-muted">Düzenlemek için veli girişi yapın</p>
          </div>
          <Button size="sm" onClick={() => requireLogin('')}>
            Giriş
          </Button>
        </Card>
      )}

      {/* Profil */}
      <SectionTitle>Öğrenci</SectionTitle>
      <Card pad={false}>
        <button type="button" onClick={guard(() => setProfileOpen(true))} className="w-full flex items-center gap-3 p-4 text-left">
          <div className="h-12 w-12 rounded-full bg-peach-soft text-peach flex items-center justify-center text-xl font-black">{(cfg.childName || 'E').charAt(0)}</div>
          <div className="flex-1 min-w-0">
            <p className="font-extrabold truncate">{cfg.childName || 'İsim girilmedi'}</p>
            <p className="text-sm text-muted">Özel ders ücreti: {formatMoney(cfg.sessionFee)}</p>
          </div>
          <ChevronRight className="w-5 h-5 text-muted" />
        </button>
      </Card>

      {/* Haftalık program */}
      <SectionTitle
        action={
          <button
            type="button"
            className="text-sm font-extrabold text-primary flex items-center gap-1"
            onClick={guard(() => {
              setTplIsNew(true);
              setTpl({ id: `t-${Date.now()}`, dayOfWeek: 2, startTime: '14:00', durationMinutes: 40, type: 'ozel', therapyCategory: 'Özel Eğitim' });
            })}
          >
            <Plus className="w-4 h-4" /> Ekle
          </button>
        }
      >
        Haftalık program
      </SectionTitle>
      <div className="flex gap-2 mb-2.5 px-1 flex-wrap">
        <Pill tone="primary">{weekly.r} raporlu</Pill>
        <Pill tone="peach">{weekly.o} özel</Pill>
        <Pill>{formatDuration(weekly.minutes)} / hafta</Pill>
      </div>
      <Card pad={false} className="divide-y divide-line">
        {WEEK_ORDER.map((d) => {
          const list = cfg.templates.filter((t) => t.dayOfWeek === d).sort((a, b) => a.startTime.localeCompare(b.startTime));
          const off = cfg.offDays.includes(d);
          return (
            <div key={d} className="px-4 py-3">
              <div className="flex items-center justify-between">
                <span className={`font-extrabold ${off ? 'text-muted' : ''}`}>{DAY_NAMES_TR[d]}</span>
                {off && <span className="text-xs font-bold text-muted">Kapalı</span>}
              </div>
              {list.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {list.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={guard(() => {
                        setTplIsNew(false);
                        setTpl({ ...t });
                      })}
                      className="w-full flex items-center gap-2.5 rounded-2xl bg-card-2 px-3 py-2 text-left active:scale-[0.98] transition"
                    >
                      <span className="text-lg">{getTherapyIcon(t.therapyCategory)}</span>
                      <span className="font-black tabular-nums">{t.startTime}</span>
                      <span className="flex-1 min-w-0 truncate text-sm font-semibold text-ink-2">{t.therapyCategory || 'Özel Eğitim'}</span>
                      <Pill tone={TYPE_META[t.type].tone}>{TYPE_META[t.type].label}</Pill>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </Card>
      <p className="text-xs text-muted px-2 mt-2">Raporlu dersler ayda en fazla {MAX_RAPORLU_HOURS_PER_MONTH} saat sayılır; fazlası takvime eklenmez.</p>

      {/* Ders günleri */}
      <SectionTitle>Ders günleri</SectionTitle>
      <div className="grid grid-cols-7 gap-1.5">
        {WEEK_ORDER.map((d) => {
          const on = cfg.workingDays.includes(d);
          return (
            <button
              key={d}
              type="button"
              onClick={guard(() => toggleDay(d))}
              className={`h-12 rounded-2xl text-sm font-extrabold transition active:scale-95 ${on ? 'bg-primary text-primary-ink' : 'bg-card shadow-card text-muted'}`}
            >
              {DAY_SHORT[d]}
            </button>
          );
        })}
      </div>

      {/* Görünüm */}
      <SectionTitle>Görünüm</SectionTitle>
      <Segmented<ThemePref>
        value={theme}
        onChange={onTheme}
        options={[
          { value: 'system', label: <span className="inline-flex items-center gap-1.5"><MonitorSmartphone className="w-4 h-4" />Sistem</span> },
          { value: 'light', label: <span className="inline-flex items-center gap-1.5"><Sun className="w-4 h-4" />Açık</span> },
          { value: 'dark', label: <span className="inline-flex items-center gap-1.5"><Moon className="w-4 h-4" />Koyu</span> },
        ]}
      />

      <SectionTitle>Uygulama</SectionTitle>
      <Card pad={false} className="divide-y divide-line">
        <button type="button" onClick={onShowInstall} className="w-full flex items-center gap-3 p-4 text-left">
          <Smartphone className="w-5 h-5 text-primary" />
          <span className="flex-1 font-bold">Ana ekrana ekle</span>
          <ChevronRight className="w-5 h-5 text-muted" />
        </button>
        <div className="flex items-center gap-3 p-4 text-sm text-muted">
          <span className="flex-1">ReHa Takip · Sürüm 2.0</span>
        </div>
      </Card>

      <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} app={app} />
      <TemplateSheet tpl={tpl} isNew={tplIsNew} onClose={() => setTpl(null)} app={app} />
    </div>
  );
};

const ProfileSheet: React.FC<{ open: boolean; onClose: () => void; app: AppState }> = ({ open, onClose, app }) => {
  const [name, setName] = useState(app.config.childName);
  const [fee, setFee] = useState(String(app.config.sessionFee));
  const [was, setWas] = useState(false);
  if (open !== was) {
    setWas(open);
    if (open) {
      setName(app.config.childName);
      setFee(String(app.config.sessionFee));
    }
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Öğrenci bilgileri"
      footer={
        <Button
          block
          size="lg"
          onClick={async () => {
            if (await app.saveConfig({ ...app.config, childName: name.trim() || app.config.childName, sessionFee: Number(fee) || 0 })) onClose();
          }}
        >
          Kaydet
        </Button>
      }
    >
      <div className="space-y-4">
        <Field label="Adı soyadı">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Özel ders ücreti (₺)" hint="Ücretli (özel) her ders için; raporlu dersler ücretsizdir.">
          <input type="number" inputMode="numeric" className={inputClass} value={fee} onChange={(e) => setFee(e.target.value)} />
        </Field>
      </div>
    </Sheet>
  );
};

const TemplateSheet: React.FC<{ tpl: SessionTemplate | null; isNew: boolean; onClose: () => void; app: AppState }> = ({ tpl, isNew, onClose, app }) => {
  const [t, setT] = useState<SessionTemplate | null>(tpl);
  const [lastId, setLastId] = useState<string | null>(null);
  if ((tpl?.id || null) !== lastId) {
    setLastId(tpl?.id || null);
    setT(tpl);
  }
  if (!t) return null;
  const therapies = Array.from(new Set([...DEFAULT_THERAPY_CATEGORIES.map((c) => c.name), 'Fizyoterapi', 'Ergoterapi', 'Duyu Bütünleme', 'Oyun Terapisi', t.therapyCategory || 'Özel Eğitim']));
  const set = (p: Partial<SessionTemplate>) => setT({ ...t, ...p });

  const save = async () => {
    const list = isNew ? [...app.config.templates, t] : app.config.templates.map((x) => (x.id === t.id ? t : x));
    if (await app.saveConfig({ ...app.config, templates: list })) onClose();
  };
  const remove = async () => {
    if (await app.saveConfig({ ...app.config, templates: app.config.templates.filter((x) => x.id !== t.id) })) onClose();
  };

  return (
    <Sheet
      open={!!tpl}
      onClose={onClose}
      title={isNew ? 'Programa ders ekle' : 'Dersi düzenle'}
      subtitle="Her hafta bu günde tekrarlanır"
      footer={
        <div className="flex gap-2.5">
          {!isNew && (
            <Button variant="danger" onClick={remove} icon={<Trash2 className="w-4 h-4" />}>
              Sil
            </Button>
          )}
          <Button className="flex-1" size="lg" onClick={save}>
            Kaydet
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="Gün">
          <div className="grid grid-cols-7 gap-1.5">
            {WEEK_ORDER.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => set({ dayOfWeek: d })}
                className={`h-11 rounded-xl text-xs font-extrabold ${t.dayOfWeek === d ? 'bg-primary text-primary-ink' : 'bg-card shadow-card text-ink-2'}`}
              >
                {DAY_SHORT[d]}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Saat">
            <input type="time" className={inputClass} value={t.startTime} onChange={(e) => set({ startTime: e.target.value })} />
          </Field>
          <Field label="Süre (dk)">
            <input type="number" inputMode="numeric" className={inputClass} value={t.durationMinutes} onChange={(e) => set({ durationMinutes: Number(e.target.value) || 40 })} />
          </Field>
        </div>
        <Field label="Ders türü" hint={TYPE_META[t.type].hint}>
          <Segmented<SessionType>
            value={t.type === 'telafi' ? 'ozel' : t.type}
            onChange={(v) => set({ type: v })}
            options={[
              { value: 'raporlu', label: 'Raporlu' },
              { value: 'ozel', label: 'Özel (ücretli)' },
            ]}
          />
        </Field>
        <Field label="Terapi alanı">
          <select className={inputClass} value={t.therapyCategory || 'Özel Eğitim'} onChange={(e) => set({ therapyCategory: e.target.value })}>
            {therapies.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </Field>
      </div>
    </Sheet>
  );
};
