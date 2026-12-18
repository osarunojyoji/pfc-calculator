import React, { useState, useMemo, FormEvent, useEffect, ChangeEvent, useRef } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import {
  Plus, Trash2, Star, X, Download, Upload, Copy, ClipboardList, Search, Sunrise, Sun, Moon, Cookie,
  Gauge, CirclePlus, Leaf, ChartColumn, Camera, WandSparkles, ChevronDown, ChevronLeft, Pencil, Cloud,
  CloudCheck, Target, HardDriveDownload, UserRound, LogOut, Check, Utensils, ArrowRight,
} from 'lucide-react';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Line, ComposedChart, Bar } from 'recharts';
import { FoodItem, DailyHistory } from './types';
import { CountUp } from './components/CountUp';
import { AppleFitnessRings } from './components/AppleFitnessRings';
import {
  Card, Section, GroupLabel, List, Row, IconTile, Dot, NumberRow, TextRow, Button, IconButton, Spinner,
  Segmented, ProgressBar, StackedBar, Pill, EmptyState, cx, fmt, haptic, spring,
} from './ui/primitives';
import { TopBar, LargeTitle, TabBar, Toast, Sheet, BarButton, ActionSheet } from './ui/chrome';
import { usePalette } from './ui/palette';
import { ScanScreen, FoodDraft } from './scan/ScanScreen';

type Tab = 'today' | 'add' | 'micro' | 'history';
type MealType = '朝食' | '昼食' | '夕食' | '間食';
type SettingsPage = 'root' | 'goals' | 'backup';

const MEAL_TYPES: readonly MealType[] = ['朝食', '昼食', '夕食', '間食'];
const MEAL_ICON: Record<MealType, React.ElementType> = { 朝食: Sunrise, 昼食: Sun, 夕食: Moon, 間食: Cookie };

const TABS = [
  { id: 'today', label: '今日', icon: Gauge },
  { id: 'add', label: '記録', icon: CirclePlus },
  { id: 'micro', label: '栄養素', icon: Leaf },
  { id: 'history', label: '履歴', icon: ChartColumn },
] as const;

const TAB_TITLE: Record<Tab, string> = { today: '今日', add: '記録', micro: '栄養素', history: '履歴' };

const MICRO_NUTRIENTS = [
  { key: 'fiber', label: '食物繊維', short: '繊維', unit: 'g', fallback: 20, limit: false },
  { key: 'salt', label: '食塩相当量', short: '食塩', unit: 'g', fallback: 7.0, limit: true },
  { key: 'vitaminC', label: 'ビタミンC', short: 'ビタミンC', unit: 'mg', fallback: 100, limit: false },
  { key: 'calcium', label: 'カルシウム', short: 'カルシウム', unit: 'mg', fallback: 650, limit: false },
  { key: 'iron', label: '鉄分', short: '鉄', unit: 'mg', fallback: 10, limit: false },
] as const;
import { signInWithPopup, signInWithRedirect, GoogleAuthProvider, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, writeBatch, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('today');

  // The app opens on 今日. The scanner opens on launch only if turned on in Settings.
  // (New key: the old 'pfc_scan_on_launch' defaulted to on and was saved as '1' for everyone.)
  const [scanOnLaunch, setScanOnLaunch] = useState(() => localStorage.getItem('pfc_scan_on_launch_v2') === '1');
  const [scanOpen, setScanOpen] = useState(scanOnLaunch);
  useEffect(() => {
    localStorage.setItem('pfc_scan_on_launch_v2', scanOnLaunch ? '1' : '0');
    localStorage.removeItem('pfc_scan_on_launch');
  }, [scanOnLaunch]);
  
  const [goals, setGoals] = useState(() => {
    try {
      const savedGoals = localStorage.getItem('pfc_goals');
      const defaultGoals = { calories: 1930, protein: 120, fat: 50, carbs: 250, fiber: 20, salt: 7.0, vitaminC: 100, calcium: 650, iron: 10 };
      if (savedGoals) {
        const parsed = JSON.parse(savedGoals);
        return { ...defaultGoals, ...parsed };
      }
      return defaultGoals;
    } catch (e) {
      return { calories: 1930, protein: 120, fat: 50, carbs: 250, fiber: 20, salt: 7.0, vitaminC: 100, calcium: 650, iron: 10 };
    }
  });
  
  const [goalInputs, setGoalInputs] = useState(goals);

  // Settings sheet (account, goals, backup) with its own small navigation stack
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsPage, setSettingsPage] = useState<SettingsPage>('root');
  const [settingsEntry, setSettingsEntry] = useState<SettingsPage>('root');
  const [settingsDir, setSettingsDir] = useState(1);
  const settingsBodyRef = useRef<HTMLDivElement>(null);

  const openSettings = (page: SettingsPage = 'root') => {
    if (page === 'goals') setGoalInputs(goals);
    setSettingsEntry(page);
    setSettingsPage(page);
    setSettingsDir(1);
    setSettingsOpen(true);
  };
  const pushSettings = (page: SettingsPage) => {
    if (page === 'goals') setGoalInputs(goals);
    setSettingsDir(1);
    setSettingsPage(page);
  };
  const popSettings = () => {
    if (settingsEntry !== 'root') {
      setSettingsOpen(false);
      return;
    }
    setSettingsDir(-1);
    setSettingsPage('root');
  };
  
  const [history, setHistory] = useState<DailyHistory[]>(() => {
    try {
      const savedHistory = localStorage.getItem('pfc_history');
      return savedHistory ? JSON.parse(savedHistory) : [];
    } catch (e) {
      return [];
    }
  });

  const [favorites, setFavorites] = useState<FoodItem[]>(() => {
    try {
      const savedFavorites = localStorage.getItem('pfc_favorites');
      return savedFavorites ? JSON.parse(savedFavorites) : [];
    } catch (e) {
      return [];
    }
  });

  const [items, setItems] = useState<FoodItem[]>(() => {
    try {
      const savedItemsStr = localStorage.getItem('pfc_items');
      const savedDate = localStorage.getItem('pfc_date');
      const today = new Date().toDateString();
      const savedItems = savedItemsStr ? JSON.parse(savedItemsStr) : [];

      if (savedDate && savedDate !== today && savedItems.length > 0) {
        const totalP = savedItems.reduce((sum: number, item: FoodItem) => sum + item.protein, 0);
        const totalF = savedItems.reduce((sum: number, item: FoodItem) => sum + item.fat, 0);
        const totalC = savedItems.reduce((sum: number, item: FoodItem) => sum + item.carbs, 0);
        const totalKcal = savedItems.reduce((sum: number, item: FoodItem) => sum + item.calories, 0);

        const historyItem: DailyHistory = {
          date: savedDate,
          calories: totalKcal,
          protein: totalP,
          fat: totalF,
          carbs: totalC,
          fiber: savedItems.reduce((sum: number, item: FoodItem) => sum + (item.fiber || 0), 0),
          salt: savedItems.reduce((sum: number, item: FoodItem) => sum + (item.salt || 0), 0),
          vitaminC: savedItems.reduce((sum: number, item: FoodItem) => sum + (item.vitaminC || 0), 0),
          calcium: savedItems.reduce((sum: number, item: FoodItem) => sum + (item.calcium || 0), 0),
          iron: savedItems.reduce((sum: number, item: FoodItem) => sum + (item.iron || 0), 0),
          items: savedItems,
        };

        const existingHistoryStr = localStorage.getItem('pfc_history');
        let existingHistory: DailyHistory[] = existingHistoryStr ? JSON.parse(existingHistoryStr) : [];
        if (!existingHistory.some(h => h.date === savedDate)) {
           existingHistory = [historyItem, ...existingHistory];
           localStorage.setItem('pfc_history', JSON.stringify(existingHistory));
        }
        localStorage.setItem('pfc_date', today);
        return [];
      } else if (savedDate === today) {
        return savedItems;
      }
      return [];
    } catch (e) {
      return [];
    }
  });
  const [name, setName] = useState(() => localStorage.getItem('pfc_draft_name') || '');
  const [protein, setProtein] = useState(() => localStorage.getItem('pfc_draft_protein') || '');
  const [fat, setFat] = useState(() => localStorage.getItem('pfc_draft_fat') || '');
  const [carbs, setCarbs] = useState(() => localStorage.getItem('pfc_draft_carbs') || '');
  const [calories, setCalories] = useState(() => localStorage.getItem('pfc_draft_calories') || '');
  const [fiber, setFiber] = useState(() => localStorage.getItem('pfc_draft_fiber') || '');
  const [salt, setSalt] = useState(() => localStorage.getItem('pfc_draft_salt') || '');
  const [vitaminC, setVitaminC] = useState(() => localStorage.getItem('pfc_draft_vitaminC') || '');
  const [calcium, setCalcium] = useState(() => localStorage.getItem('pfc_draft_calcium') || '');
  const [iron, setIron] = useState(() => localStorage.getItem('pfc_draft_iron') || '');
  const [draftMealType, setDraftMealType] = useState<'朝食' | '昼食' | '夕食' | '間食'>(() => {
    const saved = localStorage.getItem('pfc_draft_mealType');
    if (saved === '朝食' || saved === '昼食' || saved === '夕食' || saved === '間食') {
      return saved;
    }
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 11) return '朝食';
    if (hour >= 11 && hour < 16) return '昼食';
    if (hour >= 16 && hour < 22) return '夕食';
    return '間食';
  });

  useEffect(() => {
    localStorage.setItem('pfc_draft_name', name);
    localStorage.setItem('pfc_draft_protein', protein);
    localStorage.setItem('pfc_draft_fat', fat);
    localStorage.setItem('pfc_draft_carbs', carbs);
    localStorage.setItem('pfc_draft_calories', calories);
    localStorage.setItem('pfc_draft_fiber', fiber);
    localStorage.setItem('pfc_draft_salt', salt);
    localStorage.setItem('pfc_draft_vitaminC', vitaminC);
    localStorage.setItem('pfc_draft_calcium', calcium);
    localStorage.setItem('pfc_draft_iron', iron);
    localStorage.setItem('pfc_draft_mealType', draftMealType);
  }, [name, protein, fat, carbs, calories, fiber, salt, vitaminC, calcium, iron, draftMealType]);
  const [inputType, setInputType] = useState<'single' | 'set'>('single');
  const [detectedItemsList, setDetectedItemsList] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    // Sync history state from localstorage if it was modified during items initialization
    const storedHistory = localStorage.getItem('pfc_history');
    if (storedHistory) {
      const parsed = JSON.parse(storedHistory);
      if (parsed.length !== history.length) {
        setHistory(parsed);
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('pfc_items', JSON.stringify(items));
    localStorage.setItem('pfc_date', new Date().toDateString());
  }, [items]);

  useEffect(() => {
    localStorage.setItem('pfc_history', JSON.stringify(history));
  }, [history]);

  useEffect(() => {
    localStorage.setItem('pfc_goals', JSON.stringify(goals));
  }, [goals]);

  useEffect(() => {
    localStorage.setItem('pfc_favorites', JSON.stringify(favorites));
  }, [favorites]);

  // Firebase Auth & Cloud state
  const [user, setUser] = useState<User | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const restoreLocalData = () => {
    try {
      const savedGoals = localStorage.getItem('pfc_goals');
      const defaultGoals = { calories: 2000, protein: 150, fat: 55, carbs: 225, fiber: 20, salt: 7.0, vitaminC: 100, calcium: 650, iron: 10 };
      setGoals(savedGoals ? { ...defaultGoals, ...JSON.parse(savedGoals) } : defaultGoals);
      
      const savedHistory = localStorage.getItem('pfc_history');
      setHistory(savedHistory ? JSON.parse(savedHistory) : []);

      const savedFavorites = localStorage.getItem('pfc_favorites');
      setFavorites(savedFavorites ? JSON.parse(savedFavorites) : []);

      const savedItemsStr = localStorage.getItem('pfc_items');
      setItems(savedItemsStr ? JSON.parse(savedItemsStr) : []);
    } catch (e) {
      console.error(e);
    }
  };

  const syncCloudData = async (currentUser: User) => {
    setIsSyncing(true);
    try {
      const userRef = doc(db, 'users', currentUser.uid);
      const userSnap = await getDoc(userRef);
      const today = new Date().toDateString();

      if (!userSnap.exists()) {
        // First time login! Seed Firestore with existing local data.
        await setDoc(userRef, {
          goals,
          currentDate: today,
          updatedAt: serverTimestamp()
        });

        const batch = writeBatch(db);
        for (const h of history) {
          const hRef = doc(db, 'users', currentUser.uid, 'history', h.date);
          batch.set(hRef, {
            ...h,
            createdAt: serverTimestamp()
          });
        }
        for (const fav of favorites) {
          const fRef = doc(db, 'users', currentUser.uid, 'favorites', fav.id);
          batch.set(fRef, {
            ...fav,
            createdAt: serverTimestamp()
          });
        }
        for (const item of items) {
          const iRef = doc(db, 'users', currentUser.uid, 'items', item.id);
          batch.set(iRef, {
            ...item,
            createdAt: serverTimestamp()
          });
        }
        await batch.commit();
        setBackupMessage({ text: 'ローカルデータをクラウドに自動同期しました！', type: 'success' });
      } else {
        // Load data from Firestore
        const userData = userSnap.data();
        const defaultGoals = { calories: 2000, protein: 150, fat: 55, carbs: 225, fiber: 20, salt: 7.0, vitaminC: 100, calcium: 650, iron: 10 };
        const cloudGoals = userData.goals ? { ...defaultGoals, ...userData.goals } : defaultGoals;
        const cloudDate = userData.currentDate;

        const favsSnap = await getDocs(collection(db, 'users', currentUser.uid, 'favorites'));
        const cloudFavs: FoodItem[] = [];
        favsSnap.forEach(docSnap => {
          cloudFavs.push(docSnap.data() as FoodItem);
        });

        const histSnap = await getDocs(collection(db, 'users', currentUser.uid, 'history'));
        let cloudHistory: DailyHistory[] = [];
        histSnap.forEach(docSnap => {
          cloudHistory.push(docSnap.data() as DailyHistory);
        });
        cloudHistory.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        const itemsSnap = await getDocs(collection(db, 'users', currentUser.uid, 'items'));
        let cloudItems: FoodItem[] = [];
        itemsSnap.forEach(docSnap => {
          cloudItems.push(docSnap.data() as FoodItem);
        });

        // Date check & Day transition on Cloud
        if (cloudDate && cloudDate !== today) {
          if (cloudItems.length > 0) {
            const totalP = cloudItems.reduce((sum, item) => sum + item.protein, 0);
            const totalF = cloudItems.reduce((sum, item) => sum + item.fat, 0);
            const totalC = cloudItems.reduce((sum, item) => sum + item.carbs, 0);
            const totalKcal = cloudItems.reduce((sum, item) => sum + item.calories, 0);

            const newHistoryItem: DailyHistory = {
              date: cloudDate,
              calories: totalKcal,
              protein: totalP,
              fat: totalF,
              carbs: totalC,
              fiber: cloudItems.reduce((sum, item) => sum + (item.fiber || 0), 0),
              salt: cloudItems.reduce((sum, item) => sum + (item.salt || 0), 0),
              vitaminC: cloudItems.reduce((sum, item) => sum + (item.vitaminC || 0), 0),
              calcium: cloudItems.reduce((sum, item) => sum + (item.calcium || 0), 0),
              iron: cloudItems.reduce((sum, item) => sum + (item.iron || 0), 0),
              items: cloudItems,
            };

            await setDoc(doc(db, 'users', currentUser.uid, 'history', cloudDate), {
              ...newHistoryItem,
              createdAt: serverTimestamp()
            });

            const batch = writeBatch(db);
            itemsSnap.forEach(docSnap => {
              batch.delete(docSnap.ref);
            });
            await batch.commit();

            cloudHistory = [newHistoryItem, ...cloudHistory];
            cloudItems = [];
          }

          await updateDoc(userRef, {
            currentDate: today,
            updatedAt: serverTimestamp()
          });
        }

        setGoals(cloudGoals);
        setGoalInputs(cloudGoals);
        setFavorites(cloudFavs);
        setHistory(cloudHistory);
        setItems(cloudItems);

        setBackupMessage({ text: 'クラウドデータを読み込みました！', type: 'success' });
      }
    } catch (error) {
      console.error("Cloud sync error: ", error);
      setBackupMessage({ text: 'データの同期中にエラーが発生しました。', type: 'error' });
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        syncCloudData(currentUser);
      } else {
        restoreLocalData();
      }
    });
    return () => unsubscribe();
  }, []);

  const handleSignIn = async () => {
    const provider = new GoogleAuthProvider();
    setIsSyncing(true);
    try {
      await signInWithPopup(auth, provider);
    } catch (e: any) {
      console.error("Sign in error: ", e);
      let errorMsg = e.message || 'ログイン中にエラーが発生しました。';
      if (e.code === 'auth/unauthorized-domain') {
        errorMsg = '【Firebase設定エラー】現在のドメイン (localhost 等) が Firebase コンソールの Authentication > 設定 > 承認済みドメインに追加されていません。';
      } else if (e.code === 'auth/operation-not-allowed') {
        errorMsg = '【Firebase設定エラー】Firebase コンソールで Google ログインが有効化されていません。';
      } else if (e.code === 'auth/popup-blocked') {
        // Fallback to redirect sign-in if popup is blocked
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirectErr: any) {
          errorMsg = 'ポップアップがブロックされました。ブラウザの設定でポップアップを許可してください。';
        }
      } else if (e.code === 'auth/popup-closed-by-user') {
        errorMsg = 'ログイン画面が閉じられました。';
      } else if (e.code === 'auth/configuration-not-found' || e.code === 'auth/invalid-api-key') {
        errorMsg = '【Firebase設定エラー】APIキーまたは認証設定が無効です。';
      }
      setBackupMessage({ text: `ログイン失敗: ${errorMsg}`, type: 'error' });
      setIsSyncing(false);
    }
  };

  const handleSignOut = async () => {
    setIsSyncing(true);
    try {
      await signOut(auth);
      setBackupMessage({ text: 'ログアウトしました。データをローカルモードに戻しました。', type: 'success' });
    } catch (e: any) {
      console.error("Sign out error: ", e);
      setBackupMessage({ text: 'ログアウトに失敗しました。', type: 'error' });
    } finally {
      setIsSyncing(false);
    }
  };

  const toggleFavorite = async (item: FoodItem) => {
    const exists = favorites.find(f => f.name === item.name && f.protein === item.protein && f.fat === item.fat && f.carbs === item.carbs);
    if (exists) {
      setFavorites(favorites.filter(f => f.id !== exists.id));
      if (auth.currentUser) {
        try {
          await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'favorites', exists.id));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `users/${auth.currentUser.uid}/favorites/${exists.id}`);
        }
      }
    } else {
      const newFav = { ...item, id: crypto.randomUUID() };
      setFavorites([...favorites, newFav]);
      if (auth.currentUser) {
        try {
          await setDoc(doc(db, 'users', auth.currentUser.uid, 'favorites', newFav.id), {
            ...newFav,
            createdAt: serverTimestamp()
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${auth.currentUser.uid}/favorites/${newFav.id}`);
        }
      }
    }
  };

  const addFavoriteToToday = async (fav: FoodItem) => {
    const newItem: FoodItem = { ...fav, id: crypto.randomUUID(), mealType: fav.mealType || draftMealType };
    setItems([newItem, ...items]);
    if (auth.currentUser) {
      try {
        await setDoc(doc(db, 'users', auth.currentUser.uid, 'items', newItem.id), {
          ...newItem,
          createdAt: serverTimestamp()
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${auth.currentUser.uid}/items/${newItem.id}`);
      }
    }
  };

  // Record what the scanner collected: same item shape and saving as the form.
  const commitScanItems = async (drafts: FoodDraft[], mealType: MealType) => {
    const newItems: FoodItem[] = drafts.map(d => ({ ...d, id: crypto.randomUUID(), mealType }));
    setItems(prev => [...newItems, ...prev]);
    setScanOpen(false);
    setActiveTab('today');
    haptic(12);
    setBackupMessage({
      text:
        newItems.length === 1
          ? `「${newItems[0].name}」を${mealType}に記録しました`
          : `${newItems.length}品を${mealType}に記録しました`,
      type: 'success',
    });
    if (auth.currentUser) {
      const uid = auth.currentUser.uid;
      for (const item of newItems) {
        try {
          await setDoc(doc(db, 'users', uid, 'items', item.id), { ...item, createdAt: serverTimestamp() });
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `users/${uid}/items/${item.id}`);
        }
      }
    }
  };

  // Open one scanned item in the full record form for fine-tuning.
  const editScanItem = (d: FoodDraft, mealType: MealType) => {
    setInputType('single');
    setDetectedItemsList([]);
    setName(d.name);
    setProtein(String(d.protein));
    setFat(String(d.fat));
    setCarbs(String(d.carbs));
    setCalories(String(d.calories));
    setFiber(String(d.fiber ?? 0));
    setSalt(String(d.salt ?? 0));
    setVitaminC(String(d.vitaminC ?? 0));
    setCalcium(String(d.calcium ?? 0));
    setIron(String(d.iron ?? 0));
    setDraftMealType(mealType);
    setScanOpen(false);
    setActiveTab('add');
  };

  const removeFavorite = async (id: string) => {
    setFavorites(favorites.filter(f => f.id !== id));
    if (auth.currentUser) {
      try {
        await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'favorites', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${auth.currentUser.uid}/favorites/${id}`);
      }
    }
  };

  const handleSaveGoals = async (e: FormEvent) => {
    e.preventDefault();
    setGoals(goalInputs);
    setBackupMessage({ text: '目標を保存しました。', type: 'success' });
    if (settingsEntry === 'goals') {
      setSettingsOpen(false);
    } else {
      setSettingsDir(-1);
      setSettingsPage('root');
    }
    if (auth.currentUser) {
      try {
        await setDoc(doc(db, 'users', auth.currentUser.uid), {
          goals: goalInputs,
          currentDate: new Date().toDateString(),
          updatedAt: serverTimestamp()
        }, { merge: true });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${auth.currentUser.uid}`);
      }
    }
  };


  // バックアップ・復元用の状態管理
  const [backupMessage, setBackupMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [backupCodeInput, setBackupCodeInput] = useState('');
  const [showBackupCodeArea, setShowBackupCodeArea] = useState(false);

  useEffect(() => {
    if (backupMessage) {
      const timer = setTimeout(() => {
        setBackupMessage(null);
      }, backupMessage.text.length > 40 || backupMessage.type === 'error' ? 5000 : 3000);
      return () => clearTimeout(timer);
    }
  }, [backupMessage]);

  // JSONファイルとしてエクスポート
  const handleExportJSON = () => {
    try {
      const pfcDate = localStorage.getItem('pfc_date') || new Date().toDateString();
      const backupData = {
        goals,
        history,
        favorites,
        items,
        date: pfcDate,
        version: "1.0"
      };
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `pfc_balance_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setBackupMessage({ text: 'データをファイルとして保存しました！スマホの「ファイル」やダウンロードフォルダを確認してください。', type: 'success' });
    } catch (e) {
      setBackupMessage({ text: 'エクスポート中にエラーが発生しました。', type: 'error' });
    }
  };

  // JSONファイルをインポート
  const handleImportJSON = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const backupData = JSON.parse(event.target?.result as string);
        if (backupData && typeof backupData === 'object') {
          if (backupData.goals) {
            setGoals(backupData.goals);
            setGoalInputs(backupData.goals);
          }
          if (backupData.history) setHistory(backupData.history);
          if (backupData.favorites) setFavorites(backupData.favorites);
          if (backupData.items) setItems(backupData.items);
          if (backupData.date) {
            localStorage.setItem('pfc_date', backupData.date);
          }
          setBackupMessage({ text: 'バックアップファイルからデータを正常に復元しました！', type: 'success' });
        } else {
          setBackupMessage({ text: '無効なバックアップファイル形式です。', type: 'error' });
        }
      } catch (err) {
        setBackupMessage({ text: 'ファイルの読み込みに失敗しました。正しいJSONファイルであることを確認してください。', type: 'error' });
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset input so same file can be uploaded again
  };

  // テキスト形式のバックアップコード生成
  const handleGenerateBackupCode = () => {
    try {
      const pfcDate = localStorage.getItem('pfc_date') || new Date().toDateString();
      const backupData = {
        goals,
        history,
        favorites,
        items,
        date: pfcDate,
        version: "1.0"
      };
      const jsonStr = JSON.stringify(backupData);
      const encoded = btoa(unescape(encodeURIComponent(jsonStr)));
      navigator.clipboard.writeText(encoded).then(() => {
        setBackupMessage({ text: 'バックアップコードをコピーしました！メモ帳やLINE等に貼り付けて保存してください。', type: 'success' });
      }).catch(() => {
        setBackupCodeInput(encoded);
        setShowBackupCodeArea(true);
        setBackupMessage({ text: 'コードを生成しました。下の入力欄からコピーしてください。', type: 'success' });
      });
    } catch (e) {
      setBackupMessage({ text: 'コード生成中にエラーが発生しました。', type: 'error' });
    }
  };

  // テキスト形式のバックアップコードから復元
  const handleImportFromBackupCode = () => {
    if (!backupCodeInput.trim()) {
      setBackupMessage({ text: 'バックアップコードを入力欄に貼り付けてください。', type: 'error' });
      return;
    }
    try {
      const decodedStr = decodeURIComponent(escape(atob(backupCodeInput.trim())));
      const backupData = JSON.parse(decodedStr);
      if (backupData && typeof backupData === 'object') {
        if (backupData.goals) {
          setGoals(backupData.goals);
          setGoalInputs(backupData.goals);
        }
        if (backupData.history) setHistory(backupData.history);
        if (backupData.favorites) setFavorites(backupData.favorites);
        if (backupData.items) setItems(backupData.items);
        if (backupData.date) {
          localStorage.setItem('pfc_date', backupData.date);
        }
        setBackupCodeInput('');
        setShowBackupCodeArea(false);
        setBackupMessage({ text: 'バックアップコードからデータを正常に復元しました！', type: 'success' });
      } else {
        setBackupMessage({ text: '無効なバックアップコード形式です。', type: 'error' });
      }
    } catch (err) {
      setBackupMessage({ text: 'バックアップコードの解析に失敗しました。正しいコードであることを確認してください。', type: 'error' });
    }
  };

  // Calculate total macros, calories and micro-nutrients
  const { totalP, totalF, totalC, totalKcal, totalFiber, totalSalt, totalVitaminC, totalCalcium, totalIron } = useMemo(() => {
    return items.reduce(
      (acc, item) => ({
        totalP: acc.totalP + item.protein,
        totalF: acc.totalF + item.fat,
        totalC: acc.totalC + item.carbs,
        totalKcal: acc.totalKcal + item.calories,
        totalFiber: acc.totalFiber + (item.fiber || 0),
        totalSalt: acc.totalSalt + (item.salt || 0),
        totalVitaminC: acc.totalVitaminC + (item.vitaminC || 0),
        totalCalcium: acc.totalCalcium + (item.calcium || 0),
        totalIron: acc.totalIron + (item.iron || 0),
      }),
      { totalP: 0, totalF: 0, totalC: 0, totalKcal: 0, totalFiber: 0, totalSalt: 0, totalVitaminC: 0, totalCalcium: 0, totalIron: 0 }
    );
  }, [items]);

  // Calculate PFC ratio based on calories
  // P: 4kcal/g, F: 9kcal/g, C: 4kcal/g
  const pKcal = totalP * 4;
  const fKcal = totalF * 9;
  const cKcal = totalC * 4;
  
  const pRatio = totalKcal > 0 ? (pKcal / totalKcal) * 100 : 0;
  const fRatio = totalKcal > 0 ? (fKcal / totalKcal) * 100 : 0;
  const cRatio = totalKcal > 0 ? (cKcal / totalKcal) * 100 : 0;

  const mealTypeStats = useMemo(() => {
    const types = ['朝食', '昼食', '夕食', '間食'] as const;
    return types.map(type => {
      const mealItems = items.filter(item => item.mealType === type);
      const p = mealItems.reduce((sum, item) => sum + item.protein, 0);
      const f = mealItems.reduce((sum, item) => sum + item.fat, 0);
      const c = mealItems.reduce((sum, item) => sum + item.carbs, 0);
      const kcal = mealItems.reduce((sum, item) => sum + item.calories, 0);
      
      const pKcalVal = p * 4;
      const fKcalVal = f * 9;
      const cKcalVal = c * 4;
      const totalMacroKcal = pKcalVal + fKcalVal + cKcalVal;
      
      const pRatioVal = totalMacroKcal > 0 ? (pKcalVal / totalMacroKcal) * 100 : 0;
      const fRatioVal = totalMacroKcal > 0 ? (fKcalVal / totalMacroKcal) * 100 : 0;
      const cRatioVal = totalMacroKcal > 0 ? (cKcalVal / totalMacroKcal) * 100 : 0;
      
      return {
        type,
        protein: p,
        fat: f,
        carbs: c,
        calories: kcal,
        pRatio: pRatioVal,
        fRatio: fRatioVal,
        cRatio: cRatioVal,
        hasItems: mealItems.length > 0,
        count: mealItems.length
      };
    });
  }, [items]);

  const recordedMealsCount = useMemo(() => {
    return mealTypeStats.filter(stat => stat.hasItems).length;
  }, [mealTypeStats]);

  const totalFoodItemsCount = items.length;

  const avgCaloriesPerMeal = useMemo(() => {
    return recordedMealsCount > 0 ? Math.round(totalKcal / recordedMealsCount) : 0;
  }, [totalKcal, recordedMealsCount]);

  const avgItemsPerMeal = useMemo(() => {
    return recordedMealsCount > 0 ? (totalFoodItemsCount / recordedMealsCount).toFixed(1) : '0';
  }, [totalFoodItemsCount, recordedMealsCount]);

  const handleAutoFill = async () => {
    if (!name.trim()) return;
    setIsAnalyzing(true);
    
    try {
      const res = await fetch('/api/analyze-food', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ text: name })
      });
      
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Analysis failed');
      }
      
      const data = await res.json();
      
      setName(data.name);
      setProtein(data.protein.toString());
      setFat(data.fat.toString());
      setCarbs(data.carbs.toString());
      setCalories(data.calories.toString());
      setFiber((data.fiber ?? 0).toString());
      setSalt((data.salt ?? 0).toString());
      setVitaminC((data.vitaminC ?? 0).toString());
      setCalcium((data.calcium ?? 0).toString());
      setIron((data.iron ?? 0).toString());
      
    } catch (err: any) {
      console.error(err);
      setBackupMessage({ text: err.message || '自動計算に失敗しました。詳細な食品名を入力してください。', type: 'error' });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAutoFillRoutine = async () => {
    if (!name.trim()) return;
    setIsAnalyzing(true);
    setDetectedItemsList([]);
    
    try {
      const res = await fetch('/api/analyze-routine', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ text: name })
      });
      
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Set menu analysis failed');
      }
      
      const data = await res.json();
      
      setName(data.routine_name);
      setProtein(data.total_protein.toString());
      setFat(data.total_fat.toString());
      setCarbs(data.total_carbs.toString());
      setCalories(data.total_calories.toString());
      setFiber('0');
      setSalt('0');
      setVitaminC('0');
      setCalcium('0');
      setIron('0');
      setDetectedItemsList(data.detected_items || []);
      
    } catch (err: any) {
      console.error(err);
      setBackupMessage({ text: err.message || 'セットメニューの自動計算に失敗しました。詳細なメニューを入力してください。', type: 'error' });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleImageAnalysis(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleImageAnalysis(file);
    }
  };

  const resizeAndCompressImage = (file: File, maxWidth = 1024, maxHeight = 1024): Promise<{ base64: string, mimeType: string }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas context generation failed'));
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
          const base64 = compressedDataUrl.split(',')[1];
          resolve({ base64, mimeType: 'image/jpeg' });
        };
        img.onerror = (err) => reject(err);
      };
      reader.onerror = (err) => reject(err);
    });
  };

  const handleImageAnalysis = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setBackupMessage({ text: '画像ファイルを選択してください。', type: 'error' });
      return;
    }

    setIsAnalyzingImage(true);

    try {
      let base64Data = '';
      let mimeType = file.type;

      try {
        // Resize and compress the image before sending to prevent payload too large errors
        const compressed = await resizeAndCompressImage(file);
        base64Data = compressed.base64;
        mimeType = compressed.mimeType;
      } catch (compressErr) {
        console.warn('Image compression failed, falling back to raw upload:', compressErr);
        // Fallback to reading the raw file as base64
        const rawBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const result = reader.result as string;
            resolve(result.split(',')[1]);
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        base64Data = rawBase64;
      }

      const res = await fetch('/api/analyze-food-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ image: base64Data, mimeType }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || '画像解析に失敗しました。');
      }

      const data = await res.json();

      setName(data.food_name || '');
      setProtein((data.protein ?? 0).toString());
      setFat((data.fat ?? 0).toString());
      setCarbs((data.carbs ?? 0).toString());
      setCalories((data.calories ?? 0).toString());
      setFiber((data.fiber ?? 0).toString());
      setSalt((data.salt ?? 0).toString());
      setVitaminC((data.vitaminC ?? 0).toString());
      setCalcium((data.calcium ?? 0).toString());
      setIron((data.iron ?? 0).toString());

      setBackupMessage({
        text: `「${data.food_name}」の栄養素データを画像から抽出しました！`,
        type: 'success',
      });
    } catch (err: any) {
      console.error(err);
      setBackupMessage({
        text: err.message || '画像解析中にエラーが発生しました。もう一度お試しください。',
        type: 'error',
      });
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  const handleAddItem = async (e: FormEvent) => {
    e.preventDefault();
    
    const pVal = parseFloat(protein) || 0;
    const fVal = parseFloat(fat) || 0;
    const cVal = parseFloat(carbs) || 0;
    const fiberVal = parseFloat(fiber) || 0;
    const saltVal = parseFloat(salt) || 0;
    const vitaminCVal = parseFloat(vitaminC) || 0;
    const calciumVal = parseFloat(calcium) || 0;
    const ironVal = parseFloat(iron) || 0;
    
    // Use exact calories if provided, otherwise fallback to Atwater system calculation
    const inputKcal = parseFloat(calories);
    const itemKcal = !isNaN(inputKcal) ? inputKcal : ((pVal * 4) + (fVal * 9) + (cVal * 4));

    if (itemKcal === 0 && !name.trim()) return;

    const newItem: FoodItem = {
      id: crypto.randomUUID(),
      name: name.trim() || '名称未設定',
      protein: pVal,
      fat: fVal,
      carbs: cVal,
      calories: itemKcal,
      fiber: fiberVal,
      salt: saltVal,
      vitaminC: vitaminCVal,
      calcium: calciumVal,
      iron: ironVal,
      mealType: draftMealType,
    };

    setItems([newItem, ...items]);
    setName('');
    setProtein('');
    setFat('');
    setCarbs('');
    setCalories('');
    setFiber('');
    setSalt('');
    setVitaminC('');
    setCalcium('');
    setIron('');
    setDetectedItemsList([]);
    localStorage.removeItem('pfc_draft_name');
    localStorage.removeItem('pfc_draft_protein');
    localStorage.removeItem('pfc_draft_fat');
    localStorage.removeItem('pfc_draft_carbs');
    localStorage.removeItem('pfc_draft_calories');
    localStorage.removeItem('pfc_draft_fiber');
    localStorage.removeItem('pfc_draft_salt');
    localStorage.removeItem('pfc_draft_vitaminC');
    localStorage.removeItem('pfc_draft_calcium');
    localStorage.removeItem('pfc_draft_iron');
    haptic(12);
    setBackupMessage({ text: `「${newItem.name}」を${draftMealType}に記録しました`, type: 'success' });

    if (auth.currentUser) {
      try {
        await setDoc(doc(db, 'users', auth.currentUser.uid, 'items', newItem.id), {
          ...newItem,
          createdAt: serverTimestamp()
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${auth.currentUser.uid}/items/${newItem.id}`);
      }
    }
  };

  const removeItem = async (id: string) => {
    setItems(items.filter(item => item.id !== id));
    if (auth.currentUser) {
      try {
        await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'items', id));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${auth.currentUser.uid}/items/${id}`);
      }
    }
  };

  const [editingHistoryDate, setEditingHistoryDate] = useState<string | null>(null);
  const [editP, setEditP] = useState('');
  const [editF, setEditF] = useState('');
  const [editC, setEditC] = useState('');
  const [editKcal, setEditKcal] = useState('');

  const handleEditHistoryClick = (record: DailyHistory) => {
    setEditingHistoryDate(record.date);
    setEditP(record.protein.toString());
    setEditF(record.fat.toString());
    setEditC(record.carbs.toString());
    setEditKcal(record.calories.toString());
  };

  const handleSaveHistory = async (date: string) => {
    const pVal = parseFloat(editP) || 0;
    const fVal = parseFloat(editF) || 0;
    const cVal = parseFloat(editC) || 0;
    const inputKcal = parseFloat(editKcal);
    const itemKcal = !isNaN(inputKcal) ? inputKcal : ((pVal * 4) + (fVal * 9) + (cVal * 4));

    setHistory(history.map(h => 
      h.date === date 
        ? { ...h, protein: pVal, fat: fVal, carbs: cVal, calories: itemKcal }
        : h
    ));
    setEditingHistoryDate(null);

    if (auth.currentUser) {
      try {
        await setDoc(doc(db, 'users', auth.currentUser.uid, 'history', date), {
          date,
          protein: pVal,
          fat: fVal,
          carbs: cVal,
          calories: itemKcal,
          createdAt: serverTimestamp()
        }, { merge: true });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${auth.currentUser.uid}/history/${date}`);
      }
    }
  };

  // Asks first (via the action sheet), then deletes.
  const [pendingDeleteDate, setPendingDeleteDate] = useState<string | null>(null);

  const handleDeleteHistory = async (date: string) => {
    setPendingDeleteDate(null);
    setHistory(history.filter(h => h.date !== date));
    setEditingHistoryDate(null);

    if (auth.currentUser) {
      try {
        await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'history', date));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${auth.currentUser.uid}/history/${date}`);
      }
    }
  };

  const [historyPeriod, setHistoryPeriod] = useState<'1w' | '1m' | '3m'>('1w');
  const [historySearchQuery, setHistorySearchQuery] = useState('');

  const filteredHistory = useMemo(() => {
    const limitDate = new Date();
    limitDate.setHours(0, 0, 0, 0);
    if (historyPeriod === '1w') {
      limitDate.setDate(limitDate.getDate() - 7);
    } else if (historyPeriod === '1m') {
      limitDate.setDate(limitDate.getDate() - 30);
    } else if (historyPeriod === '3m') {
      limitDate.setDate(limitDate.getDate() - 90);
    }
    const limitTime = limitDate.getTime();
    
    let result = history.filter(h => new Date(h.date).getTime() >= limitTime);

    if (historySearchQuery.trim()) {
      const q = historySearchQuery.toLowerCase().trim();
      result = result.filter(h => {
        // Search in date string
        const dateStr = new Date(h.date).toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).toLowerCase();
        if (dateStr.includes(q)) return true;

        // Search in food item names
        if (h.items && h.items.length > 0) {
          return h.items.some(item => item.name.toLowerCase().includes(q));
        }

        return false;
      });
    }

    return result;
  }, [history, historyPeriod, historySearchQuery]);

  const chartData = useMemo(() => {
    return [...filteredHistory].reverse().map(h => ({
      ...h,
      dateShort: new Date(h.date).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' }),
      proteinKcal: h.protein * 4,
      fatKcal: h.fat * 9,
      carbsKcal: h.carbs * 4,
    }));
  }, [filteredHistory]);

  /* ════════════════════════════════════════════════════════════
     Presentation layer
     Everything below is UI only: it reads the state above and
     calls the existing handlers. No data or API logic lives here.
     ════════════════════════════════════════════════════════════ */

  const [showMicroInputs, setShowMicroInputs] = useState(false);
  const [expandedDates, setExpandedDates] = useState<Set<string>>(() => new Set());
  const [scrolled, setScrolled] = useState(false);
  const palette = usePalette();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    setScrolled(false);
  }, [activeTab]);

  const switchTab = (tab: Tab) => {
    if (tab === activeTab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setActiveTab(tab);
  };

  // Same Atwater rule the form always used: P・C 4 kcal/g, F 9 kcal/g.
  const recalcFrom = (p: string, f: string, c: string) => {
    const pv = parseFloat(p) || 0;
    const fv = parseFloat(f) || 0;
    const cv = parseFloat(c) || 0;
    if (pv > 0 || fv > 0 || cv > 0) {
      setCalories(Math.round(pv * 4 + fv * 9 + cv * 4).toString());
    }
  };
  const onProtein = (v: string) => { setProtein(v); recalcFrom(v, fat, carbs); };
  const onFat = (v: string) => { setFat(v); recalcFrom(protein, v, carbs); };
  const onCarbs = (v: string) => { setCarbs(v); recalcFrom(protein, fat, v); };
  const forceRecalc = () => {
    const p = parseFloat(protein) || 0;
    const f = parseFloat(fat) || 0;
    const c = parseFloat(carbs) || 0;
    setCalories(Math.round(p * 4 + f * 9 + c * 4).toString());
  };

  const canSubmit = !!(protein || fat || carbs || name || calories);
  const todayLabel = new Date().toLocaleDateString('ja-JP', { month: 'long', day: 'numeric', weekday: 'long' });
  const isFavorite = (item: FoodItem) =>
    favorites.some(f => f.name === item.name && f.protein === item.protein && f.fat === item.fat && f.carbs === item.carbs);

  const macroRows = [
    { key: 'P', label: 'タンパク質', total: totalP, goal: goals.protein, ratio: pRatio, color: 'var(--p)' },
    { key: 'F', label: '脂質', total: totalF, goal: goals.fat, ratio: fRatio, color: 'var(--f)' },
    { key: 'C', label: '炭水化物', total: totalC, goal: goals.carbs, ratio: cRatio, color: 'var(--c)' },
  ];
  const kcalOver = totalKcal > goals.calories;

  const microTotals: Record<(typeof MICRO_NUTRIENTS)[number]['key'], number> = {
    fiber: totalFiber,
    salt: totalSalt,
    vitaminC: totalVitaminC,
    calcium: totalCalcium,
    iron: totalIron,
  };

  const historyAvgKcal = filteredHistory.length
    ? filteredHistory.reduce((s, h) => s + h.calories, 0) / filteredHistory.length
    : 0;

  const longDate = (d: string, weekday: 'short' | 'long' = 'short') =>
    new Date(d).toLocaleDateString('ja-JP', { month: 'long', day: 'numeric', weekday });

  // Keep the last shown record so a closing sheet doesn't empty out mid-animation.
  const editingRecord = history.find(h => h.date === editingHistoryDate) ?? null;
  const lastEditRef = useRef<DailyHistory | null>(null);
  if (editingRecord) lastEditRef.current = editingRecord;
  const shownEdit = editingRecord ?? lastEditRef.current;

  const lastDeleteRef = useRef<string | null>(null);
  if (pendingDeleteDate) lastDeleteRef.current = pendingDeleteDate;

  const toggleDate = (date: string) =>
    setExpandedDates(prev => {
      const next = new Set(prev);
      if (next.has(date)) next.delete(date);
      else next.add(date);
      return next;
    });

  /* ── Shared pieces ─────────────────────────────────────────── */

  const accountButton = (
    <button
      type="button"
      onClick={() => {
        haptic();
        openSettings('root');
      }}
      aria-label={user ? `アカウントと設定（${user.displayName || 'ユーザー'}、${isSyncing ? '同期中' : '同期済み'}）` : '設定とクラウド同期'}
      className="pressable relative mb-0.5 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full"
    >
      {user?.photoURL ? (
        <img
          src={user.photoURL}
          alt=""
          referrerPolicy="no-referrer"
          className="size-9 rounded-full object-cover ring-[0.5px] ring-separator"
        />
      ) : (
        <span className="flex size-9 items-center justify-center rounded-full bg-fill text-label-2">
          <UserRound size={20} />
        </span>
      )}
      {isSyncing ? (
        <span className="absolute bottom-0 right-0 flex size-5 items-center justify-center rounded-full bg-surface shadow-card">
          <Spinner size={12} className="text-label-2" />
        </span>
      ) : (
        user && <span aria-hidden className="absolute bottom-1 right-1 size-3 rounded-full bg-success ring-2 ring-bg" />
      )}
    </button>
  );

  const macroLine = (p: number, f: number, c: number) => (
    <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-footnote text-label-2 tabular">
      <span className="inline-flex items-center gap-1"><Dot color="var(--p)" size={6} />P {p.toFixed(1)}g</span>
      <span className="inline-flex items-center gap-1"><Dot color="var(--f)" size={6} />F {f.toFixed(1)}g</span>
      <span className="inline-flex items-center gap-1"><Dot color="var(--c)" size={6} />C {c.toFixed(1)}g</span>
    </span>
  );

  const mealOptions = MEAL_TYPES.map(t => ({ value: t, label: t }));

  const macroFields = (
    <>
      <NumberRow label="タンパク質" dot="var(--p)" unit="g" value={protein} onChange={onProtein} />
      <NumberRow label="脂質" dot="var(--f)" unit="g" value={fat} onChange={onFat} />
      <NumberRow label="炭水化物" dot="var(--c)" unit="g" value={carbs} onChange={onCarbs} />
    </>
  );

  /* ── 今日 ─────────────────────────────────────────────────── */

  const renderToday = () => (
    <>
      <LargeTitle overline={todayLabel} title="今日" trailing={accountButton} />

      <Card className="p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-headline font-semibold text-label">本日の達成度</h2>
          <Button variant="tinted" size="sm" icon={<Target size={15} />} onClick={() => openSettings('goals')}>
            目標
          </Button>
        </div>

        <div className="mt-4 flex flex-col items-center gap-6 sm:flex-row sm:gap-8">
          <AppleFitnessRings
            totalP={totalP}
            goalP={goals.protein}
            totalF={totalF}
            goalF={goals.fat}
            totalC={totalC}
            goalC={goals.carbs}
            totalKcal={totalKcal}
            goalKcal={goals.calories}
          />
          <ul className="w-full space-y-4">
            {macroRows.map(m => {
              const over = m.goal > 0 && m.total > m.goal;
              return (
                <li key={m.key}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="flex items-center gap-2 text-subhead font-semibold text-label">
                      <Dot color={m.color} />
                      {m.label}
                    </span>
                    <span className="text-subhead text-label-2 tabular">
                      <span className={cx('num font-semibold', over ? 'text-danger' : 'text-label')}>
                        <CountUp value={m.total} decimals={1} />
                      </span>{' '}
                      / {fmt(m.goal)} g
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <ProgressBar
                      value={m.total / (m.goal || 1)}
                      color={over ? 'var(--danger)' : m.color}
                      label={`${m.label}の目標達成率`}
                    />
                  </div>
                  <p className="mt-1 text-caption text-label-2 tabular">エネルギー比 {m.ratio.toFixed(0)}%</p>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="mt-5 border-t-[0.5px] border-separator pt-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-subhead font-semibold text-label">総エネルギー</span>
            <span className="text-subhead text-label-2 tabular">
              <span className={cx('num text-title-3 font-bold', kcalOver ? 'text-danger' : 'text-label')}>
                <CountUp value={Math.round(totalKcal)} />
              </span>{' '}
              / {fmt(goals.calories)} kcal
            </span>
          </div>
          <div className="mt-2">
            <ProgressBar
              value={totalKcal / (goals.calories || 1)}
              color={kcalOver ? 'var(--danger)' : 'var(--label)'}
              height={8}
              label="総エネルギーの目標達成率"
            />
          </div>
          <p className={cx('mt-1.5 text-footnote tabular', kcalOver ? 'text-danger' : 'text-label-2')}>
            {kcalOver
              ? `目標を ${fmt(totalKcal - goals.calories)} kcal 超えています`
              : `あと ${fmt(goals.calories - totalKcal)} kcal`}
          </p>
        </div>
      </Card>

      <Section
        title="食事"
        accessory={
          recordedMealsCount === 4 ? (
            <span className="flex items-center gap-1 font-semibold text-success">
              <Check size={16} strokeWidth={2.6} />
              1日分を記録済み
            </span>
          ) : (
            <span className="tabular">{recordedMealsCount} / 4 区分を記録</span>
          )
        }
      >
        <div className="grid grid-cols-3 gap-2.5">
          <StatTile
            label="食事回数"
            value={<CountUp value={recordedMealsCount} />}
            unit="/ 4 回"
            note={recordedMealsCount > 0 ? `${recordedMealsCount}区分を記録済み` : '未記録'}
          />
          <StatTile
            label="食品数"
            value={<CountUp value={totalFoodItemsCount} />}
            unit="品目"
            note={`平均 ${avgItemsPerMeal} 品目/食`}
          />
          <StatTile
            label="1食の平均"
            value={<CountUp value={avgCaloriesPerMeal} />}
            unit="kcal"
            note={`目安 ${fmt(Math.round(goals.calories / 3))} kcal`}
          />
        </div>

        <List inset={58}>
          {mealTypeStats.map(stat => {
            const Icon = MEAL_ICON[stat.type];
            return (
              <div key={stat.type} className="ios-row flex gap-3 px-4 py-3">
                <IconTile className={stat.hasItems ? 'bg-label! text-bg!' : undefined}>
                  <Icon size={17} strokeWidth={2} />
                </IconTile>
                <div className="min-w-0 flex-1">
                  <div className="flex min-h-[30px] items-center justify-between gap-2">
                    <span className="text-body font-medium text-label">
                      {stat.type}
                      {stat.hasItems && <span className="ml-2 text-footnote font-normal text-label-2">{stat.count}品目</span>}
                    </span>
                    {stat.hasItems ? (
                      <span className="tabular">
                        <span className="num text-headline font-semibold text-label">{fmt(stat.calories)}</span>
                        <span className="text-footnote text-label-2"> kcal</span>
                      </span>
                    ) : (
                      <span className="text-subhead text-label-3">未記録</span>
                    )}
                  </div>
                  {stat.hasItems && (
                    <div className="mt-1.5 space-y-1.5">
                      <StackedBar p={stat.pRatio} f={stat.fRatio} c={stat.cRatio} height={5} />
                      <div className="grid grid-cols-3 text-caption text-label-2 tabular">
                        <span>P {stat.protein.toFixed(1)}g · {stat.pRatio.toFixed(0)}%</span>
                        <span className="text-center">F {stat.fat.toFixed(1)}g · {stat.fRatio.toFixed(0)}%</span>
                        <span className="text-right">C {stat.carbs.toFixed(1)}g · {stat.cRatio.toFixed(0)}%</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </List>
      </Section>

      <Section
        title="クイック記録"
        accessory={
          <Button variant="plain" size="sm" onClick={() => switchTab('add')}>
            写真・AIで記録
            <ArrowRight size={15} />
          </Button>
        }
      >
        <form onSubmit={handleAddItem} className="space-y-3">
          <List>
            <TextRow label="食事名" value={name} onChange={setName} placeholder="食事名（例: サラダチキンと玄米ごはん）" />
          </List>
          <Segmented label="食事のタイミング" value={draftMealType} onChange={setDraftMealType} options={mealOptions} />
          <List inset={36}>
            {macroFields}
            <NumberRow label="エネルギー" unit="kcal" value={calories} onChange={setCalories} placeholder="自動計算" />
          </List>
          <Button type="submit" size="lg" block icon={<Plus size={20} strokeWidth={2.4} />} disabled={!canSubmit}>
            記録する
          </Button>
        </form>
      </Section>
    </>
  );

  /* ── 記録 ─────────────────────────────────────────────────── */

  const renderAdd = () => (
    <>
      <LargeTitle overline={todayLabel} title="記録" trailing={accountButton} />

      <label
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        aria-busy={isAnalyzingImage || undefined}
        className={cx(
          'pressable block rounded-card has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-tint',
          isAnalyzingImage ? 'pointer-events-none' : 'cursor-pointer',
        )}
      >
        <input
          type="file"
          accept="image/*"
          disabled={isAnalyzingImage}
          onChange={e => {
            handleFileChange(e);
            e.target.value = '';
          }}
          className="sr-only"
        />
        <Card
          className={cx(
            'flex items-center gap-4 p-4 transition-[box-shadow,background-color]',
            isDragging && 'bg-tint/8 ring-2 ring-tint',
          )}
        >
          <span className="flex size-14 shrink-0 items-center justify-center rounded-[16px] bg-tint/12 text-tint">
            {isAnalyzingImage ? <Spinner size={26} /> : <Camera size={26} strokeWidth={1.9} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-headline font-semibold text-label">
              {isAnalyzingImage ? '画像を解析しています…' : isDragging ? 'ドロップして解析' : '写真から自動入力'}
            </span>
            <span className="mt-0.5 block text-footnote text-label-2">
              {isAnalyzingImage
                ? '料理の推定や、栄養成分表示の読み取りを行っています'
                : '料理の写真や栄養成分表示のラベルから、AIが栄養素を読み取ります'}
            </span>
          </span>
        </Card>
      </label>

      <form onSubmit={handleAddItem} className="space-y-6">
        <Segmented
          label="入力方法"
          value={inputType}
          onChange={v => {
            setInputType(v);
            setDetectedItemsList([]);
          }}
          options={[
            { value: 'single', label: '単品' },
            { value: 'set', label: 'セットメニュー' },
          ]}
        />

        <div>
          <GroupLabel>{inputType === 'single' ? '食品名' : 'セットメニューの内容'}</GroupLabel>
          <List inset={50}>
            <TextRow
              label={inputType === 'single' ? '食品名' : 'セットメニューの内容'}
              multiline={inputType === 'set'}
              value={name}
              onChange={setName}
              placeholder={inputType === 'single' ? '例: 鶏もも 皮あり 250g' : '例: ごはん、生卵、味噌汁、ブラックコーヒー'}
            />
            <Row
              tint
              icon={isAnalyzing ? <Spinner size={20} className="text-tint" /> : <WandSparkles size={20} className="text-tint" />}
              title={
                isAnalyzing
                  ? 'AIが解析しています…'
                  : inputType === 'single'
                    ? 'AIで栄養素を自動入力'
                    : 'AIでセットを解析して入力'
              }
              disabled={!name.trim() || isAnalyzing}
              onClick={inputType === 'single' ? handleAutoFill : handleAutoFillRoutine}
            />
          </List>

          <AnimatePresence initial={false}>
            {inputType === 'set' && detectedItemsList.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={spring}
                className="overflow-hidden"
              >
                <Card className="mt-3 p-4">
                  <p className="text-footnote font-semibold text-label">検出されたアイテム（{detectedItemsList.length}件）</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {detectedItemsList.map((item, idx) => (
                      <React.Fragment key={idx}>
                        <Pill>{item}</Pill>
                      </React.Fragment>
                    ))}
                  </div>
                  <p className="mt-2.5 text-caption text-label-2">
                    栄養価のないサプリメントや水などは、PFCの計算から自動で除外しています。
                  </p>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div>
          <GroupLabel>食事のタイミング</GroupLabel>
          <Segmented label="食事のタイミング" value={draftMealType} onChange={setDraftMealType} options={mealOptions} />
        </div>

        <div>
          <GroupLabel>栄養素</GroupLabel>
          <List inset={36}>
            {macroFields}
            <NumberRow
              label="エネルギー"
              unit="kcal"
              value={calories}
              onChange={setCalories}
              placeholder="自動計算"
              accessory={
                <button
                  type="button"
                  onClick={() => {
                    haptic();
                    forceRecalc();
                  }}
                  className="pressable shrink-0 cursor-pointer rounded-full bg-tint/12 px-2.5 py-1 text-caption font-semibold text-tint"
                >
                  再計算
                </button>
              }
            />
          </List>
          <p className="px-4 pt-1.5 text-footnote text-label-2">
            P・F・Cを入力すると、エネルギーは自動で計算されます（P・C 4 kcal/g、F 9 kcal/g）。
          </p>
        </div>

        <List inset={58}>
          <Row
            icon={<IconTile><Leaf size={17} /></IconTile>}
            title="詳細栄養素"
            subtitle="食物繊維・食塩・ビタミンC・カルシウム・鉄分"
            expanded={showMicroInputs}
            trailing={
              <ChevronDown
                size={20}
                className={cx('shrink-0 text-label-3 transition-transform duration-200', showMicroInputs && 'rotate-180')}
                aria-hidden
              />
            }
            onClick={() => setShowMicroInputs(v => !v)}
          />
          <AnimatePresence initial={false}>
            {showMicroInputs && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={spring}
                className="ios-row overflow-hidden"
              >
                <div className="ios-list">
                  <NumberRow label="食物繊維" unit="g" value={fiber} onChange={setFiber} />
                  <NumberRow label="食塩相当量" unit="g" value={salt} onChange={setSalt} />
                  <NumberRow label="ビタミンC" unit="mg" value={vitaminC} onChange={setVitaminC} />
                  <NumberRow label="カルシウム" unit="mg" value={calcium} onChange={setCalcium} />
                  <NumberRow label="鉄分" unit="mg" value={iron} onChange={setIron} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </List>

        <Button type="submit" size="lg" block icon={<Plus size={20} strokeWidth={2.4} />} disabled={!canSubmit}>
          リストに追加
        </Button>
      </form>

      <Section
        title="今日の記録"
        accessory={
          <span className="tabular">
            <span className={cx('num font-semibold', kcalOver ? 'text-danger' : 'text-label')}>
              <CountUp value={totalKcal} />
            </span>{' '}
            / {fmt(goals.calories)} kcal
          </span>
        }
      >
        <Card className="space-y-4 p-4">
          <ProgressBar
            value={totalKcal / (goals.calories || 1)}
            color={kcalOver ? 'var(--danger)' : 'var(--label)'}
            height={8}
            label="総エネルギーの目標達成率"
          />
          <div className="grid grid-cols-3 gap-3">
            {macroRows.map(m => {
              const over = m.total > m.goal;
              return (
                <div key={m.key} className="min-w-0">
                  <div className="flex items-center justify-between gap-1 text-caption">
                    <span className="flex items-center gap-1.5 font-semibold text-label">
                      <Dot color={m.color} size={6} />
                      {m.key}
                    </span>
                    <span className={cx('truncate tabular', over ? 'text-danger' : 'text-label-2')}>
                      {m.total.toFixed(1)}/{fmt(m.goal)}g
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <ProgressBar
                      value={m.total / (m.goal || 1)}
                      color={over ? 'var(--danger)' : m.color}
                      height={4}
                      label={`${m.label}の目標達成率`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {items.length === 0 ? (
          <Card>
            <EmptyState
              compact
              icon={<Utensils size={24} />}
              title="まだ記録がありません"
              message="写真やフォームから、今日の食事を追加しましょう。"
            />
          </Card>
        ) : (
          <List>
            <AnimatePresence initial={false}>
              {items.map(item => {
                const fav = isFavorite(item);
                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={spring}
                    className="ios-row overflow-hidden"
                  >
                    <div className="flex items-center gap-1 py-2 pl-4 pr-1">
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-body font-medium text-label">{item.name}</span>
                          {item.mealType && <Pill>{item.mealType}</Pill>}
                        </div>
                        {macroLine(item.protein, item.fat, item.carbs)}
                      </div>
                      <span className="shrink-0 pl-2 text-right leading-tight">
                        <span className="num block text-headline font-semibold text-label">{fmt(item.calories)}</span>
                        <span className="block text-caption-2 text-label-2">kcal</span>
                      </span>
                      <IconButton
                        label={fav ? `${item.name}をお気に入りから外す` : `${item.name}をお気に入りに追加`}
                        active={fav}
                        onClick={() => toggleFavorite(item)}
                        className={fav ? 'text-tint' : undefined}
                      >
                        <Star size={19} fill={fav ? 'currentColor' : 'none'} />
                      </IconButton>
                      <IconButton label={`${item.name}を削除`} onClick={() => removeItem(item.id)} className="hover:text-danger">
                        <Trash2 size={18} />
                      </IconButton>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </List>
        )}
      </Section>

      {favorites.length > 0 && (
        <Section title="お気に入り" footer="タップすると、今日の記録にすぐ追加されます。">
          <List inset={58}>
            {favorites.map(fav => (
              <div key={fav.id} className="ios-row flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    haptic(10);
                    addFavoriteToToday(fav);
                    setBackupMessage({ text: `「${fav.name}」を追加しました`, type: 'success' });
                  }}
                  aria-label={`${fav.name}を今日の記録に追加`}
                  className="row-press flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2.5 pl-4 text-left"
                >
                  <span className="flex size-[30px] shrink-0 items-center justify-center rounded-full bg-tint text-white">
                    <Plus size={18} strokeWidth={2.6} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body text-label">{fav.name}</span>
                    {macroLine(fav.protein, fav.fat, fav.carbs)}
                  </span>
                  <span className="shrink-0 text-subhead text-label-2 tabular">{fmt(fav.calories)} kcal</span>
                </button>
                <IconButton label={`${fav.name}をお気に入りから削除`} onClick={() => removeFavorite(fav.id)}>
                  <X size={18} />
                </IconButton>
              </div>
            ))}
          </List>
        </Section>
      )}
    </>
  );

  /* ── 栄養素 ───────────────────────────────────────────────── */

  const renderMicro = () => (
    <>
      <LargeTitle overline="ビタミン・ミネラル" title="栄養素" trailing={accountButton} />

      <Section title="今日の合計" footer="食塩相当量は上限の目安です。目標値は「設定 › 栄養目標」で変更できます。">
        <List>
          {MICRO_NUTRIENTS.map(n => {
            const total = microTotals[n.key];
            const goal = goals[n.key] || n.fallback;
            const over = n.limit && total > goal;
            const met = !n.limit && total >= goal;
            return (
              <div key={n.key} className="ios-row px-4 py-3.5">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-body text-label">{n.label}</span>
                  <span className="text-subhead text-label-2 tabular">
                    <span className={cx('num text-headline font-semibold', over ? 'text-danger' : 'text-label')}>
                      <CountUp value={total} decimals={1} />
                    </span>{' '}
                    / {n.limit ? `${goal.toFixed(1)} ${n.unit} 以下` : `${fmt(goal)} ${n.unit}`}
                  </span>
                </div>
                <div className="mt-2">
                  <ProgressBar
                    value={total / goal}
                    color={over ? 'var(--danger)' : met ? 'var(--success)' : 'var(--label)'}
                    label={`${n.label}の目標達成率`}
                  />
                </div>
              </div>
            );
          })}
        </List>
      </Section>

      <Section title="食品別の内訳">
        {items.length === 0 ? (
          <Card>
            <EmptyState
              compact
              icon={<Leaf size={24} />}
              title="食品がありません"
              message="「今日」または「記録」タブで食品を追加すると、ここに内訳が表示されます。"
              action={
                <Button variant="tinted" size="sm" onClick={() => switchTab('add')}>
                  記録する
                </Button>
              }
            />
          </Card>
        ) : (
          <List>
            {items.map(item => (
              <div key={item.id} className="ios-row px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-body font-medium text-label">{item.name}</span>
                  {item.mealType && <Pill>{item.mealType}</Pill>}
                </div>
                <dl className="mt-2 grid grid-cols-5 gap-1.5">
                  {MICRO_NUTRIENTS.map(n => (
                    <div key={n.key} className="min-w-0 rounded-[10px] bg-fill-2 px-1 py-1.5 text-center">
                      <dt className="truncate text-caption-2 text-label-2">{n.short}</dt>
                      <dd className="num text-footnote font-semibold text-label">{(item[n.key] || 0).toFixed(1)}</dd>
                      <dd className="text-caption-2 text-label-2">{n.unit}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </List>
        )}
      </Section>
    </>
  );

  /* ── 履歴 ─────────────────────────────────────────────────── */

  const renderHistory = () => (
    <>
      <LargeTitle overline="これまでの記録" title="履歴" trailing={accountButton} />

      {history.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ChartColumn size={26} />}
            title="まだ履歴がありません"
            message="日付が変わると、その日の記録が自動的に履歴として保存されます。"
          />
        </Card>
      ) : (
        <>
          <Segmented
            label="表示する期間"
            value={historyPeriod}
            onChange={setHistoryPeriod}
            options={[
              { value: '1w', label: '1週間' },
              { value: '1m', label: '1か月' },
              { value: '3m', label: '3か月' },
            ]}
          />

          <Card className="px-4 pb-3 pt-4">
            <p className="text-footnote text-label-2">1日あたりの平均</p>
            <p className="mt-0.5">
              <span className="num text-title-1 font-bold text-label">{fmt(historyAvgKcal)}</span>
              <span className="text-subhead text-label-2"> kcal</span>
            </p>

            <div className="mt-3 h-56 sm:h-64">
              {chartData.length === 0 ? (
                <EmptyState compact icon={<ChartColumn size={24} />} title="この期間のデータはありません" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData} margin={{ top: 8, right: 4, left: -14, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={palette.grid} />
                    <XAxis
                      dataKey="dateShort"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: palette.label2, fontSize: 11 }}
                      dy={6}
                      minTickGap={12}
                    />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: palette.label2, fontSize: 11 }} width={48} />
                    <Tooltip
                      cursor={{ fill: palette.grid }}
                      contentStyle={{
                        borderRadius: 14,
                        border: 'none',
                        background: palette.surface,
                        boxShadow: '0 8px 30px rgba(0,0,0,0.14)',
                        fontSize: 13,
                        color: palette.label,
                      }}
                      labelStyle={{ color: palette.label2, marginBottom: 4 }}
                      formatter={(value: number, name: string) => {
                        if (name === 'calories') return [`${value.toFixed(0)} kcal`, '合計カロリー'];
                        if (name === 'proteinKcal') return [`${(value / 4).toFixed(1)} g`, 'タンパク質 (P)'];
                        if (name === 'fatKcal') return [`${(value / 9).toFixed(1)} g`, '脂質 (F)'];
                        if (name === 'carbsKcal') return [`${(value / 4).toFixed(1)} g`, '炭水化物 (C)'];
                        return [value, name];
                      }}
                    />
                    <Bar dataKey="proteinKcal" stackId="a" fill={palette.p} maxBarSize={24} />
                    <Bar dataKey="fatKcal" stackId="a" fill={palette.f} maxBarSize={24} />
                    <Bar dataKey="carbsKcal" stackId="a" fill={palette.c} maxBarSize={24} radius={[4, 4, 0, 0]} />
                    <Line
                      type="monotone"
                      dataKey="calories"
                      stroke={palette.label}
                      strokeWidth={2}
                      dot={{ r: 2.5, fill: palette.label, strokeWidth: 0 }}
                      activeDot={{ r: 4.5 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </div>

            <div aria-hidden className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pt-2 text-caption text-label-2">
              <span className="flex items-center gap-1.5"><Dot color="var(--p)" size={7} />タンパク質</span>
              <span className="flex items-center gap-1.5"><Dot color="var(--f)" size={7} />脂質</span>
              <span className="flex items-center gap-1.5"><Dot color="var(--c)" size={7} />炭水化物</span>
              <span className="flex items-center gap-1.5"><span className="h-0.5 w-3.5 rounded-full bg-label" />合計エネルギー</span>
            </div>
          </Card>

          <div role="search" className="relative">
            <Search size={17} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-label-2" />
            <input
              type="search"
              aria-label="履歴を検索"
              placeholder="食品名や日付で検索"
              value={historySearchQuery}
              onChange={e => setHistorySearchQuery(e.target.value)}
              enterKeyHint="search"
              className="h-11 w-full rounded-control bg-fill pl-10 pr-11 text-body text-label outline-none placeholder:text-label-2 focus-visible:ring-2 focus-visible:ring-tint/50"
            />
            {historySearchQuery && (
              <button
                type="button"
                aria-label="検索語をクリア"
                onClick={() => setHistorySearchQuery('')}
                className="absolute right-0 top-0 flex size-11 cursor-pointer items-center justify-center"
              >
                <span className="flex size-[18px] items-center justify-center rounded-full bg-label-3 text-bg">
                  <X size={12} strokeWidth={3} />
                </span>
              </button>
            )}
          </div>

          {filteredHistory.length === 0 ? (
            <Card>
              <EmptyState
                compact
                icon={<Search size={24} />}
                title="一致する記録はありません"
                message="期間や検索キーワードを変えてみてください。"
              />
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredHistory.map(record => {
                const pCal = record.protein * 4;
                const fCal = record.fat * 9;
                const cCal = record.carbs * 4;
                const totalCal = pCal + fCal + cCal;
                const pPct = totalCal > 0 ? (pCal / totalCal) * 100 : 0;
                const fPct = totalCal > 0 ? (fCal / totalCal) * 100 : 0;
                const cPct = totalCal > 0 ? (cCal / totalCal) * 100 : 0;
                const dateLabel = longDate(record.date);
                const expanded = expandedDates.has(record.date) || !!historySearchQuery.trim();

                return (
                  <Card key={record.date} className="overflow-hidden">
                    <div className="flex items-start gap-1 pl-4 pr-1 pt-3">
                      <div className="min-w-0 flex-1 pt-0.5">
                        <h3 className="text-headline font-semibold text-label">{dateLabel}</h3>
                        <p className="mt-0.5">
                          <span className="num text-title-2 font-bold text-label">{fmt(record.calories)}</span>
                          <span className="text-subhead text-label-2"> kcal</span>
                        </p>
                      </div>
                      <IconButton label={`${dateLabel}の記録を編集`} onClick={() => handleEditHistoryClick(record)}>
                        <Pencil size={18} />
                      </IconButton>
                      <IconButton
                        label={`${dateLabel}の記録を削除`}
                        onClick={() => setPendingDeleteDate(record.date)}
                        className="hover:text-danger"
                      >
                        <Trash2 size={18} />
                      </IconButton>
                    </div>

                    <div className="px-4 pb-4 pt-2.5">
                      {totalCal > 0 && <StackedBar p={pPct} f={fPct} c={cPct} height={6} />}
                      <dl className="mt-3 grid grid-cols-3 gap-2">
                        {([
                          ['タンパク質', record.protein, pPct, 'var(--p)'],
                          ['脂質', record.fat, fPct, 'var(--f)'],
                          ['炭水化物', record.carbs, cPct, 'var(--c)'],
                        ] as const).map(([label, grams, pct, col]) => (
                          <div key={label} className="min-w-0">
                            <dt className="flex items-center gap-1.5 text-caption text-label-2">
                              <Dot color={col} size={6} />
                              {label}
                            </dt>
                            <dd className="mt-0.5 tabular">
                              <span className="num text-headline font-semibold text-label">{grams.toFixed(1)}</span>
                              <span className="text-caption text-label-2"> g · {pct.toFixed(0)}%</span>
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </div>

                    {record.items && record.items.length > 0 && (
                      <>
                        <button
                          type="button"
                          aria-expanded={expanded}
                          onClick={() => {
                            haptic(5);
                            toggleDate(record.date);
                          }}
                          className="hairline-t row-press flex min-h-11 w-full cursor-pointer items-center justify-between px-4 text-subhead text-tint"
                        >
                          <span>{expanded ? '食品を隠す' : `${record.items.length}品目の食品を表示`}</span>
                          <ChevronDown
                            size={18}
                            aria-hidden
                            className={cx('transition-transform duration-200', expanded && 'rotate-180')}
                          />
                        </button>
                        <AnimatePresence initial={false}>
                          {expanded && (
                            <motion.ul
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={spring}
                              className="ios-list hairline-t overflow-hidden"
                            >
                              {record.items.map((item, idx) => (
                                <li key={item.id || idx} className="ios-row flex min-h-11 items-center gap-2 px-4 py-2">
                                  <span className="min-w-0 flex-1 truncate text-subhead text-label">{item.name}</span>
                                  {item.mealType && <Pill>{item.mealType}</Pill>}
                                  <span className="shrink-0 text-subhead text-label-2 tabular">{fmt(item.calories)} kcal</span>
                                </li>
                              ))}
                            </motion.ul>
                          )}
                        </AnimatePresence>
                      </>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      <List inset={58}>
        <Row
          icon={<IconTile><HardDriveDownload size={17} /></IconTile>}
          title="データのバックアップと復元"
          subtitle="ファイルやコードで保存・復元できます"
          chevron
          onClick={() => openSettings('backup')}
        />
      </List>
    </>
  );

  /* ── 設定シート ───────────────────────────────────────────── */

  const goalEnergy = {
    p: (Number(goalInputs.protein) || 0) * 4,
    f: (Number(goalInputs.fat) || 0) * 9,
    c: (Number(goalInputs.carbs) || 0) * 4,
  };
  const goalEnergySum = goalEnergy.p + goalEnergy.f + goalEnergy.c;
  const goalPct = (v: number) => (goalEnergySum > 0 ? Math.round((v / goalEnergySum) * 100) : 0);

  const renderSettingsRoot = () => (
    <>
      <div>
        <GroupLabel>アカウント</GroupLabel>
        {user ? (
          <List inset={76}>
            <div className="ios-row flex items-center gap-3 px-4 py-3">
              {user.photoURL ? (
                <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="size-12 rounded-full object-cover" />
              ) : (
                <span className="flex size-12 items-center justify-center rounded-full bg-fill text-label-2">
                  <UserRound size={24} />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-headline font-semibold text-label">{user.displayName || 'ユーザー'}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-footnote text-label-2">
                  {isSyncing ? (
                    <>
                      <Spinner size={13} />
                      同期しています…
                    </>
                  ) : (
                    <>
                      <CloudCheck size={15} className="text-success" aria-hidden />
                      Googleアカウントと同期中
                    </>
                  )}
                </p>
              </div>
            </div>
            <Row
              center
              destructive
              icon={<LogOut size={18} className="text-danger" aria-hidden />}
              title="ログアウト"
              onClick={handleSignOut}
              disabled={isSyncing}
            />
          </List>
        ) : (
          <Card className="p-5 text-center">
            <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-tint/12 text-tint">
              <Cloud size={28} />
            </span>
            <p className="mt-3 text-headline font-semibold text-label">クラウド同期（無料）</p>
            <p className="mx-auto mt-1 max-w-sm text-subhead text-label-2">
              Googleでサインインすると記録がクラウドに保存され、どのデバイスからでも同じデータを使えます。
            </p>
            <Button className="mt-4" size="lg" block loading={isSyncing} disabled={isSyncing} onClick={handleSignIn}>
              {isSyncing ? '接続しています…' : 'Googleでサインイン'}
            </Button>
          </Card>
        )}
      </div>

      <div>
        <GroupLabel>目標</GroupLabel>
        <List inset={58}>
          <Row
            icon={<IconTile><Target size={17} /></IconTile>}
            title="栄養目標"
            value={`${fmt(goals.calories)} kcal`}
            chevron
            onClick={() => pushSettings('goals')}
          />
        </List>
      </div>

      <div>
        <GroupLabel>カメラ</GroupLabel>
        <List inset={58}>
          <div className="ios-row flex min-h-11 items-center gap-3 px-4 py-2.5">
            <IconTile><Camera size={17} /></IconTile>
            <label htmlFor="scan-on-launch" className="min-w-0 flex-1 cursor-pointer text-body text-label">
              起動時にカメラを開く
            </label>
            <button
              id="scan-on-launch"
              type="button"
              role="switch"
              aria-checked={scanOnLaunch}
              onClick={() => {
                haptic(6);
                setScanOnLaunch(v => !v);
              }}
              className={cx(
                'relative h-[31px] w-[51px] shrink-0 cursor-pointer rounded-full transition-colors',
                scanOnLaunch ? 'bg-success' : 'bg-fill',
              )}
            >
              <span
                aria-hidden
                className={cx(
                  'absolute left-0 top-[2px] size-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15)] transition-transform',
                  scanOnLaunch ? 'translate-x-[22px]' : 'translate-x-[2px]',
                )}
              />
            </button>
          </div>
        </List>
        <p className="px-4 pt-1.5 text-footnote text-label-2">
          オンにすると、アプリを開いてすぐに撮影して記録できます。下のバーのカメラボタンからはいつでも開けます。
        </p>
      </div>

      <div>
        <GroupLabel>データ</GroupLabel>
        <List inset={58}>
          <Row
            icon={<IconTile><HardDriveDownload size={17} /></IconTile>}
            title="バックアップと復元"
            chevron
            onClick={() => pushSettings('backup')}
          />
        </List>
      </div>

      <p className="pb-2 text-center text-footnote text-label-2">
        PFCバランス
        <br />
        記録はこの端末{user ? 'とクラウド' : ''}に保存されています。
      </p>
    </>
  );

  const renderSettingsGoals = () => (
    <form id="goals-form" onSubmit={handleSaveGoals} className="space-y-7">
      <div>
        <GroupLabel>エネルギー</GroupLabel>
        <List>
          <NumberRow
            label="1日の目標"
            unit="kcal"
            value={goalInputs.calories}
            onChange={v => setGoalInputs({ ...goalInputs, calories: Number(v) })}
          />
        </List>
      </div>

      <div>
        <GroupLabel>PFC</GroupLabel>
        <List inset={36}>
          <NumberRow label="タンパク質" dot="var(--p)" unit="g" value={goalInputs.protein} onChange={v => setGoalInputs({ ...goalInputs, protein: Number(v) })} />
          <NumberRow label="脂質" dot="var(--f)" unit="g" value={goalInputs.fat} onChange={v => setGoalInputs({ ...goalInputs, fat: Number(v) })} />
          <NumberRow label="炭水化物" dot="var(--c)" unit="g" value={goalInputs.carbs} onChange={v => setGoalInputs({ ...goalInputs, carbs: Number(v) })} />
        </List>
        <div className="px-4 pt-2.5">
          <StackedBar p={goalPct(goalEnergy.p)} f={goalPct(goalEnergy.f)} c={goalPct(goalEnergy.c)} height={6} />
          <p className="mt-1.5 text-footnote text-label-2 tabular">
            エネルギー比 P {goalPct(goalEnergy.p)}% · F {goalPct(goalEnergy.f)}% · C {goalPct(goalEnergy.c)}%（PFC合計 {fmt(goalEnergySum)} kcal）
          </p>
        </div>
      </div>

      <div>
        <GroupLabel>詳細栄養素</GroupLabel>
        <List>
          {MICRO_NUTRIENTS.map(n => (
            <React.Fragment key={n.key}>
              <NumberRow
                label={n.limit ? `${n.label}（上限）` : n.label}
                unit={n.unit}
                value={goalInputs[n.key]}
                onChange={v => setGoalInputs({ ...goalInputs, [n.key]: Number(v) })}
              />
            </React.Fragment>
          ))}
        </List>
      </div>

      <Button type="submit" size="lg" block>
        目標を保存
      </Button>
    </form>
  );

  const renderSettingsBackup = () => (
    <>
      <p className="px-1 text-subhead text-label-2">
        ブラウザのデータ削除や機種変更に備えて、定期的なバックアップをおすすめします。バックアップがあれば、記録をすべて復元できます。
      </p>

      <div>
        <GroupLabel>ファイル</GroupLabel>
        <List inset={58}>
          <Row
            icon={<IconTile><Download size={17} /></IconTile>}
            title="バックアップを書き出す"
            subtitle="JSONファイルとして端末に保存します"
            onClick={handleExportJSON}
          />
          <label className="ios-row row-press flex min-h-11 cursor-pointer items-center gap-3 px-4 py-2.5 has-[input:focus-visible]:bg-fill">
            <IconTile><Upload size={17} /></IconTile>
            <span className="min-w-0 flex-1">
              <span className="block text-body text-label">ファイルから復元</span>
              <span className="mt-0.5 block text-footnote text-label-2">保存したJSONファイルを読み込みます</span>
            </span>
            <input type="file" accept=".json,application/json" onChange={handleImportJSON} className="sr-only" />
          </label>
        </List>
      </div>

      <div>
        <GroupLabel>バックアップコード</GroupLabel>
        <List inset={58}>
          <Row
            icon={<IconTile><Copy size={17} /></IconTile>}
            title="コードをコピー"
            subtitle="メモやメッセージに貼り付けて保管できます"
            onClick={handleGenerateBackupCode}
          />
          <Row
            icon={<IconTile><ClipboardList size={17} /></IconTile>}
            title="コードから復元"
            expanded={showBackupCodeArea}
            trailing={
              <ChevronDown
                size={20}
                aria-hidden
                className={cx('shrink-0 text-label-3 transition-transform duration-200', showBackupCodeArea && 'rotate-180')}
              />
            }
            onClick={() => setShowBackupCodeArea(!showBackupCodeArea)}
          />
        </List>
        <AnimatePresence initial={false}>
          {showBackupCodeArea && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={spring}
              className="overflow-hidden"
            >
              <div className="space-y-3 pt-3">
                <Card className="transition-shadow focus-within:ring-2 focus-within:ring-tint/50">
                  <textarea
                    aria-label="バックアップコード"
                    value={backupCodeInput}
                    onChange={e => setBackupCodeInput(e.target.value)}
                    placeholder="コピーしたバックアップコードをここに貼り付けてください"
                    rows={4}
                    className="block w-full resize-none break-all bg-transparent p-4 font-mono text-callout text-label outline-none placeholder:font-sans placeholder:text-label-3"
                  />
                </Card>
                <div className="flex gap-2.5">
                  <Button
                    variant="gray"
                    size="md"
                    className="flex-1"
                    onClick={() => {
                      setBackupCodeInput('');
                      setShowBackupCodeArea(false);
                    }}
                  >
                    キャンセル
                  </Button>
                  <Button size="md" className="flex-1" onClick={handleImportFromBackupCode} disabled={!backupCodeInput.trim()}>
                    復元する
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Card className="flex gap-3 p-4">
        {user ? (
          <CloudCheck size={22} className="mt-0.5 shrink-0 text-success" aria-hidden />
        ) : (
          <Cloud size={22} className="mt-0.5 shrink-0 text-tint" aria-hidden />
        )}
        <div>
          <p className="text-subhead font-semibold text-label">
            {user ? 'クラウド同期が有効です' : 'クラウド同期も使えます'}
          </p>
          <p className="mt-0.5 text-footnote text-label-2">
            {user
              ? 'すべてのデータが自動でクラウドに保存され、端末間で同期されています。'
              : '設定のアカウントからGoogleでサインインすると、すべてのデータが自動でクラウドに保存され、手動のバックアップなしで端末間を同期できます。'}
          </p>
        </div>
      </Card>
    </>
  );

  const settingsTitle =
    settingsPage === 'root' ? '設定' : settingsPage === 'goals' ? '栄養目標' : 'バックアップと復元';

  /* ── Layout ───────────────────────────────────────────────── */

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-bg text-label">
        <Toast message={backupMessage} onClose={() => setBackupMessage(null)} />
        <TopBar title={TAB_TITLE[activeTab]} visible={scrolled} />

        <main
          id={`panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeTab}`}
          className="mx-auto max-w-[680px] pb-[calc(env(safe-area-inset-bottom)+116px)] pl-[max(16px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))]"
        >
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
            className="space-y-7"
          >
            {activeTab === 'today' && renderToday()}
            {activeTab === 'add' && renderAdd()}
            {activeTab === 'micro' && renderMicro()}
            {activeTab === 'history' && renderHistory()}
          </motion.div>
        </main>

        <TabBar
          tabs={TABS}
          active={activeTab}
          onChange={switchTab}
          center={{ label: 'カメラで記録', icon: Camera, onClick: () => setScanOpen(true) }}
        />

        <ScanScreen
          open={scanOpen}
          onClose={() => setScanOpen(false)}
          defaultMealType={draftMealType}
          remainingKcal={goals.calories - totalKcal}
          favorites={favorites}
          onRecord={commitScanItems}
          onEdit={editScanItem}
        />

        {/* Settings: account, goals, backup */}
        <Sheet
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          title={settingsTitle}
          leading={
            settingsPage === 'root' ? null : settingsEntry === 'root' ? (
              <BarButton onClick={popSettings} ariaLabel="設定に戻る">
                <ChevronLeft size={24} strokeWidth={2.4} className="-ml-1.5" aria-hidden />
                設定
              </BarButton>
            ) : (
              <BarButton onClick={() => setSettingsOpen(false)}>キャンセル</BarButton>
            )
          }
          trailing={
            settingsPage === 'goals' ? (
              <BarButton type="submit" form="goals-form" bold>
                保存
              </BarButton>
            ) : (
              <BarButton bold onClick={() => setSettingsOpen(false)}>
                完了
              </BarButton>
            )
          }
        >
          {/* One page at a time: the old page slides out and fades before the new one comes in,
              so the two (both transparent) never overlap. The new page starts at the top. */}
          <div ref={settingsBodyRef}>
            <AnimatePresence
              mode="wait"
              initial={false}
              custom={settingsDir}
              onExitComplete={() => settingsBodyRef.current?.parentElement?.scrollTo({ top: 0 })}
            >
              <motion.div
                key={settingsPage}
                custom={settingsDir}
                variants={{
                  enter: (d: number) => ({ x: d > 0 ? 36 : -36, opacity: 0 }),
                  center: { x: 0, opacity: 1, transition: { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] } },
                  exit: (d: number) => ({ x: d > 0 ? -36 : 36, opacity: 0, transition: { duration: 0.12, ease: 'easeIn' } }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                className="space-y-7"
              >
                {settingsPage === 'root' && renderSettingsRoot()}
                {settingsPage === 'goals' && renderSettingsGoals()}
                {settingsPage === 'backup' && renderSettingsBackup()}
              </motion.div>
            </AnimatePresence>
          </div>
        </Sheet>

        {/* Edit a past day */}
        <Sheet
          open={!!editingRecord}
          onClose={() => setEditingHistoryDate(null)}
          title="記録を編集"
          leading={<BarButton onClick={() => setEditingHistoryDate(null)}>キャンセル</BarButton>}
          trailing={
            <BarButton type="submit" form="history-edit-form" bold>
              保存
            </BarButton>
          }
        >
          {shownEdit && (
            <form
              id="history-edit-form"
              onSubmit={e => {
                e.preventDefault();
                handleSaveHistory(shownEdit.date);
              }}
              className="space-y-7"
            >
              <p className="text-center text-subhead font-semibold text-label-2">{longDate(shownEdit.date, 'long')}</p>
              <div>
                <GroupLabel>栄養素</GroupLabel>
                <List inset={36}>
                  <NumberRow label="タンパク質" dot="var(--p)" unit="g" value={editP} onChange={setEditP} />
                  <NumberRow label="脂質" dot="var(--f)" unit="g" value={editF} onChange={setEditF} />
                  <NumberRow label="炭水化物" dot="var(--c)" unit="g" value={editC} onChange={setEditC} />
                  <NumberRow label="エネルギー" unit="kcal" value={editKcal} onChange={setEditKcal} placeholder="自動" />
                </List>
                <p className="px-4 pt-1.5 text-footnote text-label-2">
                  エネルギーを空欄にすると、P・F・Cから自動で計算されます。
                </p>
              </div>
              <div className="space-y-3">
                <Button type="submit" size="lg" block>
                  保存
                </Button>
                <Button variant="destructive" size="lg" block onClick={() => setPendingDeleteDate(shownEdit.date)}>
                  この日の記録を削除
                </Button>
              </div>
            </form>
          )}
        </Sheet>

        <ActionSheet
          open={!!pendingDeleteDate}
          title={lastDeleteRef.current ? `${longDate(lastDeleteRef.current)}の記録を削除しますか？` : '記録を削除しますか？'}
          message="この操作は取り消せません。"
          confirmLabel="記録を削除"
          onConfirm={() => pendingDeleteDate && handleDeleteHistory(pendingDeleteDate)}
          onCancel={() => setPendingDeleteDate(null)}
        />
      </div>
    </MotionConfig>
  );
}

/* A compact metric tile used on the Today screen. */
function StatTile({ label, value, unit, note }: { label: string; value: React.ReactNode; unit: string; note: string }) {
  return (
    <Card className="flex min-w-0 flex-col p-3.5">
      <p className="truncate text-caption font-medium text-label-2">{label}</p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-1">
        <span className="num text-title-2 font-bold text-label">{value}</span>
        <span className="text-caption text-label-2">{unit}</span>
      </p>
      <p className="mt-auto pt-1 text-caption-2 text-label-2">{note}</p>
    </Card>
  );
}
