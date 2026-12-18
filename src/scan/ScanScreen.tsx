import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  X, Zap, ZapOff, Images, Star, RotateCcw, Pencil, Check, CircleAlert, CameraOff, Sparkles, Plus, ChevronDown,
} from 'lucide-react';
import { FoodItem } from '../types';
import { Spinner, cx, fmt, haptic, spring } from '../ui/primitives';
import { useModalBehaviour } from '../ui/chrome';

/* ──────────────────────────────────────────────────────────────
   Camera-first scan — opens straight into the viewfinder.
   Shoot → AI boxes each dish → check the tray → record.
   It only collects drafts; App owns saving (local + Firestore).
   ────────────────────────────────────────────────────────────── */

export type MealType = '朝食' | '昼食' | '夕食' | '間食';
export type FoodDraft = Omit<FoodItem, 'id' | 'mealType'>;

type Mode = 'photo' | 'text' | 'set';
type Phase = 'live' | 'analyzing' | 'result';
type CamState = 'idle' | 'starting' | 'on' | 'denied' | 'unavailable';
type Box = [number, number, number, number]; // ymin, xmin, ymax, xmax on a 0–1000 grid

type ScanItem = FoodDraft & {
  key: string;
  amount?: string;
  box?: Box;
  selected: boolean;
  source: 'ai' | 'favorite';
};

type Photo = { url: string; w: number; h: number };

const MEALS: readonly MealType[] = ['朝食', '昼食', '夕食', '間食'];
const MODES: readonly { value: Mode; label: string }[] = [
  { value: 'photo', label: '写真' },
  { value: 'text', label: '文字' },
  { value: 'set', label: 'セット' },
];

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const toBox = (v: unknown): Box | undefined => {
  if (!Array.isArray(v) || v.length !== 4) return undefined;
  const b = v.map(Number);
  if (b.some(n => !Number.isFinite(n))) return undefined;
  const [y0, x0, y1, x1] = b.map(n => Math.min(1000, Math.max(0, n)));
  if (y1 - y0 < 20 || x1 - x0 < 20) return undefined;
  return [y0, x0, y1, x1];
};

const toItem = (d: any, source: ScanItem['source'] = 'ai'): ScanItem => {
  const protein = num(d.protein);
  const fat = num(d.fat);
  const carbs = num(d.carbs);
  const kcal = num(d.calories);
  return {
    key: crypto.randomUUID(),
    name: String(d.name || '').trim() || '名称未設定',
    amount: d.amount ? String(d.amount) : undefined,
    protein,
    fat,
    carbs,
    // Same fallback the form uses: Atwater 4/9/4 when no kcal came back.
    calories: kcal || Math.round(protein * 4 + fat * 9 + carbs * 4),
    fiber: num(d.fiber),
    salt: num(d.salt),
    vitaminC: num(d.vitaminC),
    calcium: num(d.calcium),
    iron: num(d.iron),
    box: toBox(d.box_2d),
    selected: true,
    source,
  };
};

/* Downscale to ≤1024px and encode as JPEG, like the record form does. */
const encode = (src: CanvasImageSource, sw: number, sh: number, max = 1024): Photo => {
  const scale = Math.min(1, max / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('画像を処理できませんでした。');
  ctx.drawImage(src, 0, 0, w, h);
  return { url: canvas.toDataURL('image/jpeg', 0.85), w, h };
};

const readError = async (res: Response, fallback: string) => {
  const data = await res.json().catch(() => ({}));
  return new Error(data?.error || fallback);
};

export function ScanScreen({
  open,
  onClose,
  defaultMealType,
  remainingKcal,
  favorites,
  onRecord,
  onEdit,
}: {
  open: boolean;
  onClose: () => void;
  defaultMealType: MealType;
  remainingKcal: number;
  favorites: FoodItem[];
  onRecord: (items: FoodDraft[], mealType: MealType) => void;
  onEdit: (item: FoodDraft, mealType: MealType) => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef(0);

  const [mode, setMode] = useState<Mode>('photo');
  const [phase, setPhase] = useState<Phase>('live');
  const [cam, setCam] = useState<CamState>('idle');
  const [torch, setTorch] = useState<boolean | null>(null); // null = not supported
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [items, setItems] = useState<ScanItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [meal, setMeal] = useState<MealType>(defaultMealType);
  const [showFavs, setShowFavs] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);

  useModalBehaviour(open, onClose, rootRef);

  // Fresh start every time the scanner opens.
  useEffect(() => {
    if (!open) return;
    requestRef.current++;
    setMode('photo');
    setPhase('live');
    setPhoto(null);
    setItems([]);
    setError(null);
    setText('');
    setShowFavs(false);
    setMeal(defaultMealType);
  }, [open]);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setTorch(null);
  };

  // The camera runs only while the viewfinder is on screen.
  const wantCamera = open && phase === 'live' && mode === 'photo';
  useEffect(() => {
    if (!wantCamera) return;
    let cancelled = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCam('unavailable');
        return;
      }
      setCam('starting');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }
        const caps = (stream.getVideoTracks()[0]?.getCapabilities?.() ?? {}) as { torch?: boolean };
        setTorch(caps.torch ? false : null);
        setCam('on');
      } catch (e: any) {
        if (cancelled) return;
        setCam(e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'denied' : 'unavailable');
      }
    })();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [wantCamera]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || torch === null) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] });
      setTorch(!torch);
    } catch {
      setTorch(null);
    }
  };

  /* ── Analysis ─────────────────────────────────────────────── */

  const keepFavourites = (prev: ScanItem[]) => prev.filter(i => i.source === 'favorite');

  const analyzePhoto = async (p: Photo) => {
    const req = ++requestRef.current;
    setPhoto(p);
    setError(null);
    setShowFavs(false);
    setPhase('analyzing');
    haptic(10);
    const body = JSON.stringify({ image: p.url.split(',')[1], mimeType: 'image/jpeg' });
    const headers = { 'Content-Type': 'application/json' };
    try {
      let found: ScanItem[];
      let res = await fetch('/api/analyze-meal-scan', { method: 'POST', headers, body });
      if (res.status === 404) {
        // A server without the scan endpoint: fall back to whole-photo analysis.
        res = await fetch('/api/analyze-food-image', { method: 'POST', headers, body });
        if (!res.ok) throw await readError(res, '画像解析に失敗しました。');
        const d = await res.json();
        found = [toItem({ ...d, name: d.food_name })];
      } else {
        if (!res.ok) throw await readError(res, '画像解析に失敗しました。');
        const d = await res.json();
        found = (Array.isArray(d.items) ? d.items : []).map((x: unknown) => toItem(x));
      }
      if (req !== requestRef.current) return;
      setItems(prev => [...found, ...keepFavourites(prev)]);
      if (!found.length) setError('食べ物が見つかりませんでした。料理全体が写るように撮り直してください。');
      haptic(found.length ? 14 : 30);
    } catch (e: any) {
      if (req !== requestRef.current) return;
      setError(e?.message || '画像解析中にエラーが発生しました。もう一度お試しください。');
    } finally {
      if (req === requestRef.current) setPhase('result');
    }
  };

  const analyzeText = async () => {
    const q = text.trim();
    if (!q) return;
    const req = ++requestRef.current;
    setPhoto(null);
    setError(null);
    setShowFavs(false);
    setPhase('analyzing');
    try {
      const isSet = mode === 'set';
      const res = await fetch(isSet ? '/api/analyze-routine' : '/api/analyze-food', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: q }),
      });
      if (!res.ok) {
        throw await readError(
          res,
          isSet ? 'セットメニューの自動計算に失敗しました。' : '自動計算に失敗しました。詳細な食品名を入力してください。',
        );
      }
      const d = await res.json();
      const item = isSet
        ? toItem({
            name: d.routine_name,
            amount: Array.isArray(d.detected_items) ? d.detected_items.join('・') : undefined,
            protein: d.total_protein,
            fat: d.total_fat,
            carbs: d.total_carbs,
            calories: d.total_calories,
          })
        : toItem(d);
      if (req !== requestRef.current) return;
      setItems(prev => [item, ...keepFavourites(prev)]);
      haptic(14);
    } catch (e: any) {
      if (req !== requestRef.current) return;
      setError(e?.message || '解析に失敗しました。もう一度お試しください。');
    } finally {
      if (req === requestRef.current) setPhase('result');
    }
  };

  const shoot = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    try {
      analyzePhoto(encode(v, v.videoWidth, v.videoHeight));
    } catch (e: any) {
      setError(e?.message || '撮影できませんでした。');
    }
  };

  const onFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('画像ファイルを選択してください。');
      setPhase('result');
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      try {
        analyzePhoto(encode(img, img.naturalWidth, img.naturalHeight));
      } catch (e: any) {
        setError(e?.message || '画像を読み込めませんでした。');
        setPhase('result');
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError('画像を読み込めませんでした。');
      setPhase('result');
    };
    img.src = url;
  };

  const retake = () => {
    requestRef.current++;
    setPhoto(null);
    setError(null);
    setItems(keepFavourites);
    setShowFavs(false);
    setPhase('live');
  };

  const openFavourites = () => {
    requestRef.current++;
    setPhoto(null);
    setError(null);
    setShowFavs(true);
    setPhase('result');
  };

  const addFavourite = (f: FoodItem) => {
    haptic(8);
    setItems(prev => [...prev, toItem(f, 'favorite')]);
  };

  const toggle = (key: string) => {
    haptic(5);
    setItems(prev => prev.map(i => (i.key === key ? { ...i, selected: !i.selected } : i)));
  };

  const strip = ({ key, amount, box, selected, source, ...draft }: ScanItem): FoodDraft => draft;

  const chosen = items.filter(i => i.selected);
  const sum = (k: 'protein' | 'fat' | 'carbs' | 'calories') => chosen.reduce((s, i) => s + i[k], 0);
  const kcal = Math.round(sum('calories'));
  const after = Math.round(remainingKcal - kcal);

  const record = () => {
    if (!chosen.length) return;
    onRecord(chosen.map(strip), meal);
  };

  const fromAi = items.filter(i => i.source === 'ai').length;
  const headline = error
    ? '解析できませんでした'
    : phase === 'analyzing'
      ? 'AIが解析しています…'
      : fromAi
        ? photo
          ? `AIが${fromAi}品を見つけました`
          : '解析しました'
        : items.length
          ? `${items.length}品を選んでいます`
          : 'お気に入りから選ぶ';

  /* ── Render ───────────────────────────────────────────────── */

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={rootRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label="スキャンして記録"
          initial={{ opacity: 0, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
          className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#0B0C0B] text-white outline-none"
        >
          {/* Viewfinder (photo mode, live) */}
          {phase === 'live' && mode === 'photo' && (
            <div className="absolute inset-0">
              <video
                ref={videoRef}
                playsInline
                muted
                aria-hidden
                className={cx('size-full object-cover transition-opacity duration-300', cam === 'on' ? 'opacity-100' : 'opacity-0')}
              />
              <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="aspect-square w-[72%] max-w-[420px] rounded-[36px] border-2 border-white/35" />
              </div>
              {cam === 'starting' && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <Spinner size={28} className="text-white/70" />
                </div>
              )}
              {(cam === 'denied' || cam === 'unavailable') && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-10 text-center">
                  <CameraOff size={40} strokeWidth={1.6} className="text-white/60" aria-hidden />
                  <p className="text-headline font-semibold">
                    {cam === 'denied' ? 'カメラへのアクセスが許可されていません' : 'この端末ではカメラを使えません'}
                  </p>
                  <p className="text-subhead text-white/65">
                    {cam === 'denied'
                      ? 'ブラウザの設定でカメラを許可するか、撮った写真を選んで解析できます。'
                      : '撮った写真を選んで解析できます。'}
                  </p>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="pressable mt-2 flex h-12 cursor-pointer items-center gap-2 rounded-full bg-scan px-6 text-headline font-semibold text-scan-ink"
                  >
                    <Images size={20} aria-hidden />
                    写真を選ぶ
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Top bar */}
          <div
            className={cx(
              'relative z-10 flex items-center justify-between gap-2 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+10px)]',
              phase === 'live' && mode === 'photo' && 'bg-gradient-to-b from-black/55 to-transparent',
            )}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="閉じる"
              className="pressable flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-black/45 backdrop-blur-md"
            >
              <X size={20} strokeWidth={2.4} aria-hidden />
            </button>

            <div role="radiogroup" aria-label="入力方法" className="flex rounded-full bg-black/45 p-1 backdrop-blur-md">
              {MODES.map(m => {
                const active = m.value === mode;
                return (
                  <button
                    key={m.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      if (active) return;
                      haptic(5);
                      requestRef.current++;
                      setMode(m.value);
                      setPhoto(null);
                      setError(null);
                      setItems(keepFavourites);
                      setShowFavs(false);
                      setPhase('live');
                    }}
                    className={cx(
                      'relative min-h-9 cursor-pointer rounded-full px-4 text-subhead font-semibold',
                      active ? 'text-scan-ink' : 'text-white/80 hover:text-white',
                    )}
                  >
                    {active && (
                      <motion.span layoutId="scan-mode" transition={spring} className="absolute inset-0 rounded-full bg-scan" />
                    )}
                    <span className="relative">{m.label}</span>
                  </button>
                );
              })}
            </div>

            {torch !== null && phase === 'live' && mode === 'photo' ? (
              <button
                type="button"
                onClick={toggleTorch}
                aria-label="ライト"
                aria-pressed={torch}
                className={cx(
                  'pressable flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full backdrop-blur-md',
                  torch ? 'bg-scan text-scan-ink' : 'bg-black/45',
                )}
              >
                {torch ? <Zap size={19} aria-hidden /> : <ZapOff size={19} aria-hidden />}
              </button>
            ) : (
              <span className="size-11 shrink-0" aria-hidden />
            )}
          </div>

          {/* Stage */}
          {phase === 'live' && mode !== 'photo' && (
            <form
              className="relative z-10 mx-auto flex w-full max-w-[680px] flex-1 flex-col justify-end gap-3 px-5 pb-[calc(env(safe-area-inset-bottom)+20px)]"
              onSubmit={e => {
                e.preventDefault();
                analyzeText();
              }}
            >
              <label htmlFor="scan-text" className="text-title-2 font-bold">
                {mode === 'set' ? 'セットメニューを入力' : '食べたものを入力'}
              </label>
              <p className="-mt-1 text-subhead text-white/65">
                {mode === 'set'
                  ? '定食やコースの内容をまとめて書くと、合計の栄養素をAIが計算します。'
                  : '料理名と量を書くと、AIが栄養素を計算します。'}
              </p>
              <textarea
                id="scan-text"
                value={text}
                onChange={e => setText(e.target.value)}
                rows={mode === 'set' ? 4 : 2}
                placeholder={mode === 'set' ? '例：焼き魚定食（ご飯 普通盛り、みそ汁、小鉢）' : '例：鮭の塩焼き 1切れ'}
                className="w-full resize-none rounded-[20px] bg-white/10 p-4 text-body text-white outline-none ring-1 ring-white/15 placeholder:text-white/40 focus:ring-2 focus:ring-scan"
              />
              <button
                type="submit"
                disabled={!text.trim()}
                className="pressable flex h-14 cursor-pointer items-center justify-center gap-2 rounded-full bg-scan text-headline font-bold text-scan-ink disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Sparkles size={20} aria-hidden />
                AIで解析
              </button>
            </form>
          )}

          {phase !== 'live' && (
            <PhotoStage
              photo={photo}
              items={items}
              analyzing={phase === 'analyzing'}
              activeKey={activeKey}
              onToggle={toggle}
              fallbackTitle={items.length === 1 && !photo ? items[0].name : null}
            />
          )}

          {/* Shutter row */}
          {phase === 'live' && mode === 'photo' && (
            <div className="relative z-10 mt-auto bg-gradient-to-t from-black/60 to-transparent px-8 pb-[calc(env(safe-area-inset-bottom)+22px)] pt-10">
              <p className="mb-5 text-center text-footnote font-semibold text-white/80">
                料理全体が枠に入るように撮影してください
              </p>
              <div className="mx-auto flex max-w-[360px] items-center justify-between">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  aria-label="写真を選ぶ"
                  className="pressable flex size-14 cursor-pointer items-center justify-center rounded-full bg-white/15 backdrop-blur-md"
                >
                  <Images size={22} aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={shoot}
                  disabled={cam !== 'on'}
                  aria-label="撮影して解析"
                  className="pressable flex size-[78px] cursor-pointer items-center justify-center rounded-full border-4 border-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="size-[62px] rounded-full bg-white" />
                </button>
                <button
                  type="button"
                  onClick={openFavourites}
                  aria-label="お気に入りから選ぶ"
                  className="pressable flex size-14 cursor-pointer items-center justify-center rounded-full bg-white/15 backdrop-blur-md"
                >
                  <Star size={22} aria-hidden />
                </button>
              </div>
            </div>
          )}

          {/* Result tray */}
          {phase !== 'live' && (
            <motion.section
              aria-label="解析結果"
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={spring}
              className="elevated relative z-10 mx-auto mb-[max(8px,env(safe-area-inset-bottom))] flex w-[calc(100%-16px)] max-w-[680px] max-h-[60%] flex-col rounded-[34px] bg-surface text-label shadow-float"
            >
              <div className="flex flex-col gap-3 overflow-y-auto overscroll-contain px-5 pb-3 pt-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-subhead font-semibold text-label-2" aria-live="polite">
                    {headline}
                  </p>
                  {phase === 'analyzing' && <Spinner size={16} className="text-label-2" />}
                </div>

                {error && (
                  <div role="alert" className="flex gap-2.5 rounded-[16px] bg-danger/10 p-3 text-subhead text-label">
                    <CircleAlert size={20} className="mt-px shrink-0 text-danger" aria-hidden />
                    <span>{error}</span>
                  </div>
                )}

                {phase === 'analyzing' ? (
                  <div aria-hidden className="space-y-3">
                    <div className="h-11 w-40 animate-pulse rounded-[12px] bg-fill" />
                    <div className="grid grid-cols-3 gap-2">
                      {[0, 1, 2].map(i => (
                        <div key={i} className="h-[58px] animate-pulse rounded-[16px] bg-fill" />
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    {items.length > 0 && (
                      <>
                        <div className="flex items-baseline gap-1.5">
                          <span className="num text-[2.5rem] font-bold leading-none tracking-tight">{fmt(kcal)}</span>
                          <span className="text-callout font-semibold text-label-2">kcal</span>
                          <span className={cx('ml-auto text-footnote', after < 0 ? 'font-semibold text-danger' : 'text-label-2')}>
                            {after < 0 ? `記録すると ${fmt(-after)} kcal オーバー` : `記録後 のこり ${fmt(after)}`}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              ['P', 'タンパク質', 'protein', 'var(--p)'],
                              ['F', '脂質', 'fat', 'var(--f)'],
                              ['C', '炭水化物', 'carbs', 'var(--c)'],
                            ] as const
                          ).map(([k, label, field, color]) => (
                            <div key={k} className="rounded-[16px] bg-fill-2 px-3 py-2">
                              <p className="flex items-center gap-1.5 text-caption font-semibold text-label-2">
                                <span className="size-2 rounded-full" style={{ background: color }} aria-hidden />
                                <abbr title={label} className="no-underline">{k}</abbr>
                              </p>
                              <p className="num text-title-3 font-bold">
                                {fmt(sum(field), 1)}
                                <span className="text-caption font-semibold text-label-2">g</span>
                              </p>
                            </div>
                          ))}
                        </div>

                        <div className="pt-0.5">
                          <p className="sr-only font-semibold text-label-2" id="scan-meal-label">
                            記録する食事
                          </p>
                          <div role="radiogroup" aria-labelledby="scan-meal-label" className="flex rounded-[12px] bg-fill p-[2px]">
                            {MEALS.map(m => (
                              <button
                                key={m}
                                type="button"
                                role="radio"
                                aria-checked={meal === m}
                                onClick={() => setMeal(m)}
                                className={cx(
                                  'min-h-9 flex-1 cursor-pointer rounded-[10px] text-subhead',
                                  meal === m ? 'bg-[var(--seg-thumb)] font-semibold text-label shadow-sm' : 'text-label-2',
                                )}
                              >
                                {m}
                              </button>
                            ))}
                          </div>
                        </div>
                        <ul className="ios-list -mx-1" aria-label="見つかった食べ物">
                          {items.map(i => (
                            <li
                              key={i.key}
                              className="ios-row flex items-center gap-2"
                              style={{ '--inset': '48px' } as React.CSSProperties}
                              onMouseEnter={() => setActiveKey(i.key)}
                              onMouseLeave={() => setActiveKey(null)}
                            >
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={i.selected}
                                onClick={() => toggle(i.key)}
                                onFocus={() => setActiveKey(i.key)}
                                onBlur={() => setActiveKey(null)}
                                className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-[12px] px-1 py-1.5 text-left"
                              >
                                <span
                                  className={cx(
                                    'flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                                    i.selected ? 'border-label bg-label text-bg' : 'border-label-3',
                                  )}
                                  aria-hidden
                                >
                                  {i.selected && <Check size={14} strokeWidth={3} />}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className={cx('block truncate text-body', !i.selected && 'text-label-2 line-through')}>
                                    {i.name}
                                  </span>
                                  <span className="block truncate text-footnote text-label-2">
                                    {[i.source === 'favorite' ? 'お気に入り' : i.amount, `P${fmt(i.protein, 1)} F${fmt(i.fat, 1)} C${fmt(i.carbs, 1)}`]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </span>
                                </span>
                                <span className="num shrink-0 text-callout font-semibold">{fmt(i.calories)}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onEdit(strip(i), meal)}
                                aria-label={`「${i.name}」を記録フォームで編集`}
                                className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-label-2 hover:bg-fill"
                              >
                                <Pencil size={17} aria-hidden />
                              </button>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}

                    {/* Favourites drawer */}
                    {favorites.length > 0 && (
                      <div>
                        <button
                          type="button"
                          aria-expanded={showFavs}
                          onClick={() => setShowFavs(v => !v)}
                          className="flex min-h-11 w-full cursor-pointer items-center gap-2 text-subhead font-semibold text-tint"
                        >
                          <Star size={17} aria-hidden />
                          お気に入りから追加
                          <ChevronDown size={17} className={cx('ml-auto transition-transform', showFavs && 'rotate-180')} aria-hidden />
                        </button>
                        {showFavs && (
                          <div className="flex flex-wrap gap-2 pb-1 pt-1">
                            {favorites.map(f => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => addFavourite(f)}
                                className="pressable flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full bg-fill px-3.5 text-subhead"
                              >
                                <Plus size={15} aria-hidden />
                                {f.name}
                                <span className="num text-label-2">{fmt(f.calories)}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {favorites.length === 0 && !items.length && !error && (
                      <p className="text-subhead text-label-2">
                        お気に入りはまだありません。記録した食べ物の星をタップすると、ここからすぐ選べます。
                      </p>
                    )}

                  </>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2.5 px-4 pb-4 pt-2">
                <button
                  type="button"
                  onClick={retake}
                  aria-label={mode === 'photo' ? '撮り直す' : '入力し直す'}
                  className="pressable flex size-14 shrink-0 cursor-pointer items-center justify-center rounded-full bg-fill text-label"
                >
                  <RotateCcw size={21} aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={record}
                  disabled={phase === 'analyzing' || !chosen.length}
                  className="pressable flex h-14 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-scan text-headline font-bold text-scan-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Check size={20} strokeWidth={2.8} aria-hidden />
                  {chosen.length ? `${chosen.length}品を${meal}に記録` : '記録するものを選んでください'}
                </button>
              </div>
            </motion.section>
          )}

          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            tabIndex={-1}
            aria-hidden
            onChange={e => {
              onFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* The captured photo, fitted into the space above the tray, with a box
   and a tag drawn over each dish the AI found. */
function PhotoStage({
  photo,
  items,
  analyzing,
  activeKey,
  onToggle,
  fallbackTitle,
}: {
  photo: Photo | null;
  items: ScanItem[];
  analyzing: boolean;
  activeKey: string | null;
  onToggle: (key: string) => void;
  fallbackTitle: string | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = photo && size.w ? Math.min(size.w / photo.w, size.h / photo.h) : 0;
  const dw = photo ? photo.w * scale : 0;
  const dh = photo ? photo.h * scale : 0;

  return (
    <div ref={ref} className="relative mx-3 mb-3 min-h-0 flex-1">
      {photo && scale > 0 && (
        <div
          className="absolute overflow-hidden rounded-[24px]"
          style={{ width: dw, height: dh, left: (size.w - dw) / 2, top: (size.h - dh) / 2 }}
        >
          <img src={photo.url} alt="撮影した食事の写真" className="size-full object-cover" />
          {analyzing && (
            <>
              <div className="absolute inset-0 bg-black/25" aria-hidden />
              <motion.div
                aria-hidden
                className="absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-scan/35 to-transparent"
                initial={{ top: '-25%' }}
                animate={{ top: '100%' }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
              />
            </>
          )}
          {!analyzing &&
            items.map((i, idx) => {
              if (!i.box) return null;
              const [y0, x0, y1, x1] = i.box;
              const right = x0 > 560;
              const below = y0 < 90;
              const hot = activeKey === i.key;
              return (
                <motion.div
                  key={i.key}
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ ...spring, delay: 0.06 * idx }}
                  className={cx(
                    'pointer-events-none absolute rounded-[14px] border-2 transition-colors',
                    i.selected ? 'border-scan' : 'border-dashed border-white/60',
                    hot && 'bg-scan/15',
                  )}
                  style={{ top: `${y0 / 10}%`, left: `${x0 / 10}%`, width: `${(x1 - x0) / 10}%`, height: `${(y1 - y0) / 10}%` }}
                >
                  <button
                    type="button"
                    onClick={() => onToggle(i.key)}
                    aria-hidden
                    tabIndex={-1}
                    className={cx(
                      'pointer-events-auto absolute max-w-[180px] cursor-pointer truncate rounded-[10px] px-2.5 py-1.5 text-caption font-bold shadow-float',
                      right ? 'right-[-2px]' : 'left-[-2px]',
                      below ? 'top-1.5' : 'bottom-full mb-1.5',
                      i.selected ? 'bg-scan text-scan-ink' : 'bg-white/80 text-black/60 line-through',
                    )}
                  >
                    {i.name} · {fmt(i.calories)}kcal
                  </button>
                </motion.div>
              );
            })}
        </div>
      )}
      {!photo && (
        <div className="flex h-full flex-col items-center justify-center gap-2 px-8 text-center">
          {analyzing ? (
            <Spinner size={30} className="text-scan" />
          ) : fallbackTitle ? (
            <>
              <Sparkles size={26} className="text-scan" aria-hidden />
              <p className="text-title-2 font-bold">{fallbackTitle}</p>
            </>
          ) : (
            <Star size={30} className="text-white/50" aria-hidden />
          )}
        </div>
      )}
    </div>
  );
}
