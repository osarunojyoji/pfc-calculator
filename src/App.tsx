import React, { useState, useMemo, FormEvent, useEffect, ChangeEvent, DragEvent } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Trash2, Activity, PieChart, Flame, Beef, Droplets, Wheat, Sparkles, Loader2, Check, X, Edit2, Target, Settings, ArrowRight, Star, Download, Upload, Copy, ClipboardList, FileText, AlertCircle, Search, Clock, Calendar, Utensils, Sun, Moon, Coffee, Package, CheckCircle2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Line, ComposedChart } from 'recharts';
import { FoodItem, DailyHistory } from './types';
import { CountUp } from './components/CountUp';
import { AppleFitnessRings } from './components/AppleFitnessRings';
import { signInWithPopup, signInWithRedirect, GoogleAuthProvider, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, collection, getDocs, writeBatch, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

export default function App() {
  const [activeTab, setActiveTab] = useState<'today' | 'add' | 'history' | 'micro'>('today');
  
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
  
  const [isEditingGoals, setIsEditingGoals] = useState(false);
  const [goalInputs, setGoalInputs] = useState(goals);
  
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
    setIsEditingGoals(false);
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
      }, 5000);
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
      alert(err.message || '自動計算に失敗しました。詳細な食品名を入力してください。');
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
      alert(err.message || 'セットメニューの自動計算に失敗しました。詳細なメニューを入力してください。');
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

  const handleDeleteHistory = async (date: string) => {
    if (confirm('この記録を削除してもよろしいですか？')) {
      setHistory(history.filter(h => h.date !== date));
      setEditingHistoryDate(null);

      if (auth.currentUser) {
        try {
          await deleteDoc(doc(db, 'users', auth.currentUser.uid, 'history', date));
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `users/${auth.currentUser.uid}/history/${date}`);
        }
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

  return (
    <div className="min-h-screen bg-[#F4F4F9] text-[#1C1C1E] p-4 sm:p-8 font-sans relative overflow-hidden selection:bg-indigo-100 selection:text-indigo-900">
      {/* Floating Background Pastel Orbs for Liquid Glass Effect */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-24 -left-24 w-[480px] h-[480px] rounded-full bg-[#FFD6E0] blur-[90px] opacity-70 animate-orb-1" />
        <div className="absolute top-1/3 -right-24 w-[520px] h-[520px] rounded-full bg-[#C6E2FF] blur-[100px] opacity-70 animate-orb-2" />
        <div className="absolute -bottom-24 left-1/4 w-[500px] h-[500px] rounded-full bg-[#E8D7FF] blur-[90px] opacity-70 animate-orb-3" />
      </div>

      {/* Toast Message for Backup/Restore */}
      <AnimatePresence>
        {backupMessage && (
          <motion.div
            initial={{ opacity: 0, y: -50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 400, damping: 30 }}
            className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl shadow-lg border text-sm font-medium max-w-md w-[90%] ${
              backupMessage.type === 'success'
                ? 'bg-emerald-50/90 backdrop-blur-md border-emerald-100 text-emerald-800'
                : 'bg-red-50/90 backdrop-blur-md border-red-100 text-red-800'
            }`}
          >
            {backupMessage.type === 'success' ? (
              <Check className="text-emerald-500 shrink-0" size={18} />
            ) : (
              <AlertCircle className="text-red-500 shrink-0" size={18} />
            )}
            <span className="flex-1">{backupMessage.text}</span>
            <button onClick={() => setBackupMessage(null)} className="text-slate-400 hover:text-slate-600 transition-colors">
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="relative z-10 max-w-4xl mx-auto space-y-6">
        
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-white/60 gap-4">
          <div className="flex items-center space-x-3">
            <div className="bg-[#1C1C1E] p-2.5 rounded-2xl text-white shadow-md">
              <Activity size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#1C1C1E]">PFCバランストラッカー</h1>
              <p className="text-xs text-[#8E8E93] font-semibold mt-0.5">Appleスタイルのグラフィック＆栄養管理</p>
            </div>
          </div>
          <div className="glass-card px-5 py-3 sm:px-6 sm:py-3.5 rounded-2xl flex items-center gap-3.5 shadow-sm border border-white/80 shrink-0">
            <div className="p-2.5 rounded-xl bg-white/80 text-[#1C1C1E] shadow-xs">
              <Calendar size={22} className="text-[#1C1C1E]" />
            </div>
            <div className="text-left sm:text-right">
              <div className="text-2xl sm:text-3xl font-black text-[#1C1C1E] tracking-tight font-mono leading-tight">
                {new Date().toLocaleDateString('ja-JP', { month: 'short', day: 'numeric', weekday: 'short' })}
              </div>
              <div className="text-xs sm:text-sm font-bold text-[#8E8E93]">
                {new Date().toLocaleDateString('ja-JP', { year: 'numeric' })}
              </div>
            </div>
          </div>
        </header>

        {/* Cloud Sync Status Card */}
        <div className="glass-card p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-2xl ${user ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-indigo-50 text-indigo-600 border border-indigo-100'}`}>
              <Sparkles size={22} className={isSyncing ? "animate-pulse" : ""} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[#1C1C1E] flex items-center gap-2">
                {user ? (
                  <>
                    <span>{user.displayName || 'ユーザー'} さんのアカウント</span>
                    <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      同期中
                    </span>
                  </>
                ) : (
                  <span>クラウド自動同期 (無料)</span>
                )}
              </h3>
              <p className="text-xs text-[#8E8E93] mt-0.5 leading-relaxed">
                {user 
                  ? 'Googleアカウントと自動同期中。どのデバイスからでもリアルタイムでデータが開けます。' 
                  : 'Googleログインするとデータがクラウドに保存され、全デバイスでシームレスに連携できます。'
                }
              </p>
            </div>
          </div>
          <div className="w-full sm:w-auto shrink-0 flex items-center justify-end">
            {isSyncing ? (
              <button disabled className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-slate-50 text-slate-400 border border-slate-200">
                <Loader2 size={16} className="animate-spin" />
                同期中...
              </button>
            ) : user ? (
              <div className="flex items-center gap-3 w-full sm:w-auto">
                {user.photoURL && (
                  <img src={user.photoURL} alt="Avatar" className="w-9 h-9 rounded-full border border-slate-200 hidden sm:block" referrerPolicy="no-referrer" />
                )}
                <button
                  onClick={handleSignOut}
                  className="w-full sm:w-auto px-4 py-2.5 bg-white/60 hover:bg-white text-slate-700 font-semibold text-xs rounded-xl transition-all border border-white/80 active:scale-95"
                >
                  ログアウト
                </button>
              </div>
            ) : (
              <button
                onClick={handleSignIn}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-[#1C1C1E] hover:bg-black text-white font-semibold text-sm rounded-xl shadow-md transition-all active:scale-95 cursor-pointer"
              >
                Googleでクラウド同期する
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="w-full overflow-x-auto no-scrollbar scroll-smooth flex justify-start -mx-4 px-4 sm:mx-0 sm:px-0">
          <div className="flex space-x-1 glass-card p-1.5 w-fit shrink-0 whitespace-nowrap">
            {(['today', 'add', 'micro', 'history'] as const).map((tab) => {
              const label = tab === 'today' ? '今日' : tab === 'add' ? '記録する' : tab === 'micro' ? '詳細栄養素' : '履歴';
              const isActive = activeTab === tab;
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className="relative px-5 py-2.5 rounded-2xl text-sm font-bold transition-colors focus:outline-none cursor-pointer shrink-0"
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeTabIndicator"
                      className="absolute inset-0 bg-white/95 rounded-2xl shadow-sm border border-white/60"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  )}
                  <span className={`relative z-10 transition-colors duration-200 ${isActive ? 'text-[#1C1C1E]' : 'text-[#8E8E93] hover:text-[#1C1C1E]'}`}>
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {activeTab === 'today' ? (
          <div className="space-y-6 max-w-4xl mx-auto">
            {/* Upper Section: Fitness Ring Card & Macros Summary */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              
              {/* Apple Fitness Ring Card (Left/Top) */}
              <div className="md:col-span-5 glass-card p-6 flex flex-col items-center justify-center text-center relative overflow-hidden">
                <div className="flex items-center justify-between w-full mb-2">
                  <h2 className="text-sm font-extrabold text-[#1C1C1E] tracking-tight">本日の達成度</h2>
                  <button
                    onClick={() => setIsEditingGoals(!isEditingGoals)}
                    className="p-1.5 bg-white/80 hover:bg-white text-[#1C1C1E] rounded-full transition-all cursor-pointer shadow-sm border border-white/80"
                    title="目標を設定"
                  >
                    {isEditingGoals ? <X size={16} /> : <Target size={16} />}
                  </button>
                </div>

                {/* Apple Fitness Triple Rings SVG */}
                <div className="my-2">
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
                </div>

                {/* Ring Color Legend */}
                <div className="grid grid-cols-3 gap-2 w-full mt-2 pt-3 border-t border-slate-200/40 text-center">
                  <div>
                    <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-[#FF2D55]">
                      <span className="w-2 h-2 rounded-full bg-[#FF2D55]" />
                      P (タンパク)
                    </div>
                    <div className="text-xs font-mono font-bold text-[#1C1C1E] mt-0.5">{totalP.toFixed(1)}g</div>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-[#34C759]">
                      <span className="w-2 h-2 rounded-full bg-[#34C759]" />
                      F (脂質)
                    </div>
                    <div className="text-xs font-mono font-bold text-[#1C1C1E] mt-0.5">{totalF.toFixed(1)}g</div>
                  </div>
                  <div>
                    <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-[#00C7BE]">
                      <span className="w-2 h-2 rounded-full bg-[#00C7BE]" />
                      C (炭水化物)
                    </div>
                    <div className="text-xs font-mono font-bold text-[#1C1C1E] mt-0.5">{totalC.toFixed(1)}g</div>
                  </div>
                </div>
              </div>

              {/* PFC Macros Detail Card (Right) */}
              <div className="md:col-span-7 glass-card p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-sm font-extrabold text-[#1C1C1E] tracking-tight">PFC バランス詳細</h2>
                    <span className="text-xs text-[#8E8E93] font-semibold">目標比率</span>
                  </div>

                  {/* Goal Edit Form Modal or Inline View */}
                  {isEditingGoals ? (
                    <form onSubmit={handleSaveGoals} className="space-y-3">
                      <h3 className="text-xs font-bold text-[#1C1C1E] mb-2">1日の目標栄養素を設定</h3>
                      <div>
                        <label className="text-[11px] font-bold text-[#8E8E93] block mb-1">目標カロリー (kcal)</label>
                        <input
                          type="number"
                          step="any"
                          value={goalInputs.calories}
                          onChange={e => setGoalInputs({...goalInputs, calories: Number(e.target.value)})}
                          className="w-full glass-input px-3 py-1.5 text-sm font-mono font-bold text-[#1C1C1E]"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-[11px] font-bold text-[#FF2D55] block mb-1">目標P (g)</label>
                          <input
                            type="number"
                            step="any"
                            value={goalInputs.protein}
                            onChange={e => setGoalInputs({...goalInputs, protein: Number(e.target.value)})}
                            className="w-full glass-input px-2 py-1 text-xs font-mono font-bold text-[#1C1C1E]"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#34C759] block mb-1">目標F (g)</label>
                          <input
                            type="number"
                            step="any"
                            value={goalInputs.fat}
                            onChange={e => setGoalInputs({...goalInputs, fat: Number(e.target.value)})}
                            className="w-full glass-input px-2 py-1 text-xs font-mono font-bold text-[#1C1C1E]"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-bold text-[#00C7BE] block mb-1">目標C (g)</label>
                          <input
                            type="number"
                            step="any"
                            value={goalInputs.carbs}
                            onChange={e => setGoalInputs({...goalInputs, carbs: Number(e.target.value)})}
                            className="w-full glass-input px-2 py-1 text-xs font-mono font-bold text-[#1C1C1E]"
                          />
                        </div>
                      </div>
                      <div className="flex gap-2 pt-2">
                        <button
                          type="submit"
                          className="flex-1 bg-[#1C1C1E] text-white font-bold py-2 px-3 rounded-xl text-xs active:scale-95 transition-all cursor-pointer shadow-sm"
                        >
                          目標を保存
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsEditingGoals(false)}
                          className="px-3 bg-slate-200/60 hover:bg-slate-200 text-slate-700 font-bold py-2 rounded-xl text-xs transition-all cursor-pointer"
                        >
                          キャンセル
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="space-y-4">
                      {/* Protein Bar */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#FF2D55]" />
                            <span className="text-xs font-bold text-[#1C1C1E]">タンパク質 (P)</span>
                          </div>
                          <span className="text-xs font-mono font-bold text-[#1C1C1E]">
                            <CountUp value={totalP} decimals={1} /> / {goals.protein}g ({pRatio.toFixed(0)}%)
                          </span>
                        </div>
                        <div className="w-full h-3 bg-slate-200/50 rounded-full overflow-hidden border border-slate-200/30 shadow-inner">
                          <motion.div
                            className="h-full rounded-full bg-gradient-to-r from-[#FF3B30] to-[#FF2D55]"
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min((totalP / (goals.protein || 1)) * 100, 100)}%` }}
                            transition={{ duration: 0.8, ease: "easeOut" }}
                          />
                        </div>
                      </div>

                      {/* Fat Bar */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#34C759]" />
                            <span className="text-xs font-bold text-[#1C1C1E]">脂質 (F)</span>
                          </div>
                          <span className="text-xs font-mono font-bold text-[#1C1C1E]">
                            <CountUp value={totalF} decimals={1} /> / {goals.fat}g ({fRatio.toFixed(0)}%)
                          </span>
                        </div>
                        <div className="w-full h-3 bg-slate-200/50 rounded-full overflow-hidden border border-slate-200/30 shadow-inner">
                          <motion.div
                            className="h-full rounded-full bg-gradient-to-r from-[#30D158] to-[#34C759]"
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min((totalF / (goals.fat || 1)) * 100, 100)}%` }}
                            transition={{ duration: 0.8, ease: "easeOut", delay: 0.1 }}
                          />
                        </div>
                      </div>

                      {/* Carbs Bar */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#00C7BE]" />
                            <span className="text-xs font-bold text-[#1C1C1E]">炭水化物 (C)</span>
                          </div>
                          <span className="text-xs font-mono font-bold text-[#1C1C1E]">
                            <CountUp value={totalC} decimals={1} /> / {goals.carbs}g ({cRatio.toFixed(0)}%)
                          </span>
                        </div>
                        <div className="w-full h-3 bg-slate-200/50 rounded-full overflow-hidden border border-slate-200/30 shadow-inner">
                          <motion.div
                            className="h-full rounded-full bg-gradient-to-r from-[#64D2FF] to-[#00C7BE]"
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min((totalC / (goals.carbs || 1)) * 100, 100)}%` }}
                            transition={{ duration: 0.8, ease: "easeOut", delay: 0.2 }}
                          />
                        </div>
                      </div>

                      {/* Calorie Progress */}
                      <div className="pt-2 border-t border-slate-200/40">
                        <div className="flex justify-between items-baseline mb-1">
                          <span className="text-xs font-bold text-[#8E8E93]">総エネルギー</span>
                          <span className="text-sm font-black font-mono text-[#1C1C1E]">
                            {Math.round(totalKcal)} <span className="text-xs font-normal text-[#8E8E93]">/ {goals.calories} kcal</span>
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-200/50 rounded-full overflow-hidden border border-slate-200/30 shadow-inner">
                          <motion.div
                            className="h-full rounded-full bg-[#1C1C1E]"
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min((totalKcal / (goals.calories || 1)) * 100, 100)}%` }}
                            transition={{ duration: 0.8, ease: "easeOut" }}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Today's Meal & Food Activity Widget Card */}
            <div className="glass-card p-6 border border-white/80 shadow-sm rounded-3xl relative overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 border-b border-slate-200/40 pb-4">
                <div className="flex items-center space-x-3">
                  <div className="bg-[#1C1C1E] p-2.5 rounded-2xl text-white shadow-md">
                    <Utensils size={20} />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-extrabold text-[#1C1C1E] tracking-tight">本日の食事アクティビティ</h2>
                    <p className="text-xs text-[#8E8E93] font-semibold mt-0.5">記録された食事回数と合計食品数</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <span className="text-xs font-bold text-indigo-600 bg-indigo-50/80 border border-indigo-100/80 px-3 py-1 rounded-full">
                    {recordedMealsCount === 4 ? '🎉 1日分の食事を完了' : `全4区分中 ${recordedMealsCount}区分記録`}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
                {/* Card 1: 食事回数 */}
                <div className="bg-white/60 backdrop-blur-md p-4 rounded-2xl border border-white/60 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold text-[#8E8E93] mb-1">
                      <span>本日の食事回数</span>
                      <Utensils size={14} className="text-indigo-500" />
                    </div>
                    <div className="flex items-baseline space-x-1.5 mt-1">
                      <span className="text-2xl sm:text-3xl font-black font-mono text-[#1C1C1E] tracking-tight">
                        <CountUp value={recordedMealsCount} />
                      </span>
                      <span className="text-xs font-bold text-[#8E8E93]">/ 4 回</span>
                    </div>
                  </div>
                  <div className="mt-3 text-[11px] font-semibold text-slate-500 flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${recordedMealsCount > 0 ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
                    {recordedMealsCount > 0 ? `${recordedMealsCount}区分の食事を記録済み` : '未記録'}
                  </div>
                </div>

                {/* Card 2: 合計食品数 */}
                <div className="bg-white/60 backdrop-blur-md p-4 rounded-2xl border border-white/60 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold text-[#8E8E93] mb-1">
                      <span>合計食品数</span>
                      <Package size={14} className="text-purple-500" />
                    </div>
                    <div className="flex items-baseline space-x-1.5 mt-1">
                      <span className="text-2xl sm:text-3xl font-black font-mono text-[#1C1C1E] tracking-tight">
                        <CountUp value={totalFoodItemsCount} />
                      </span>
                      <span className="text-xs font-bold text-[#8E8E93]">品目</span>
                    </div>
                  </div>
                  <div className="mt-3 text-[11px] font-semibold text-slate-500">
                    平均 {avgItemsPerMeal} 品目 / 1食事
                  </div>
                </div>

                {/* Card 3: 1食事平均エネルギー */}
                <div className="bg-white/60 backdrop-blur-md p-4 rounded-2xl border border-white/60 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold text-[#8E8E93] mb-1">
                      <span>1食事平均エネルギー</span>
                      <Flame size={14} className="text-amber-500" />
                    </div>
                    <div className="flex items-baseline space-x-1.5 mt-1">
                      <span className="text-2xl sm:text-3xl font-black font-mono text-[#1C1C1E] tracking-tight">
                        <CountUp value={avgCaloriesPerMeal} />
                      </span>
                      <span className="text-xs font-bold text-[#8E8E93]">kcal</span>
                    </div>
                  </div>
                  <div className="mt-3 text-[11px] font-semibold text-slate-500">
                    目標目安: 約 {Math.round(goals.calories / 3)} kcal / 食
                  </div>
                </div>
              </div>

              {/* Meal Category Status Pills */}
              <div>
                <h3 className="text-xs font-bold text-[#8E8E93] mb-2.5">食事区分ごとの記録状況</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {mealTypeStats.map((stat) => {
                    const icon =
                      stat.type === '朝食' ? <Sun size={14} className="text-orange-500" /> :
                      stat.type === '昼食' ? <Sun size={14} className="text-amber-500" /> :
                      stat.type === '夕食' ? <Moon size={14} className="text-indigo-500" /> :
                      <Coffee size={14} className="text-emerald-500" />;

                    return (
                      <div
                        key={stat.type}
                        className={`p-2.5 rounded-xl border transition-all flex items-center justify-between ${
                          stat.hasItems
                            ? 'bg-white/80 border-slate-200/80 shadow-2xs'
                            : 'bg-slate-100/40 border-dashed border-slate-200 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <div className={`p-1.5 rounded-lg ${stat.hasItems ? 'bg-slate-100' : 'bg-slate-200/40'}`}>
                            {icon}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-[#1C1C1E]">{stat.type}</div>
                            <div className="text-[10px] text-[#8E8E93] font-mono">
                              {stat.hasItems ? `${stat.count}品目` : '未記録'}
                            </div>
                          </div>
                        </div>
                        {stat.hasItems ? (
                          <div className="text-right">
                            <CheckCircle2 size={16} className="text-emerald-500" />
                            <span className="text-[10px] font-mono font-bold text-slate-600 block mt-0.5">
                              {Math.round(stat.calories)}kcal
                            </span>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-300 font-bold">ー</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Quick Meal Input Card */}
            <div className="glass-card p-6">
              <h2 className="text-sm font-extrabold text-[#1C1C1E] mb-4 flex items-center justify-between">
                <span>食事の記録を追加</span>
                <span className="text-xs font-normal text-[#8E8E93]">カロリー自動計算</span>
              </h2>
              <form onSubmit={handleAddItem} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#8E8E93] mb-1">食事名</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="例: サラダチキン & 玄米ごはん"
                    className="w-full glass-input px-4 py-2.5 text-sm text-[#1C1C1E] placeholder-slate-400 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#FF2D55] mb-1">P タンパク質 (g)</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={protein}
                      onChange={(e) => {
                        const val = e.target.value;
                        setProtein(val);
                        const p = parseFloat(val) || 0;
                        const f = parseFloat(fat) || 0;
                        const c = parseFloat(carbs) || 0;
                        if (p > 0 || f > 0 || c > 0) {
                          setCalories(Math.round((p * 4) + (f * 9) + (c * 4)).toString());
                        }
                      }}
                      placeholder="0.0"
                      className="w-full glass-input px-3 py-2 text-sm font-mono text-[#1C1C1E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#34C759] mb-1">F 脂質 (g)</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={fat}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFat(val);
                        const p = parseFloat(protein) || 0;
                        const f = parseFloat(val) || 0;
                        const c = parseFloat(carbs) || 0;
                        if (p > 0 || f > 0 || c > 0) {
                          setCalories(Math.round((p * 4) + (f * 9) + (c * 4)).toString());
                        }
                      }}
                      placeholder="0.0"
                      className="w-full glass-input px-3 py-2 text-sm font-mono text-[#1C1C1E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#00C7BE] mb-1">C 炭水化物 (g)</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={carbs}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCarbs(val);
                        const p = parseFloat(protein) || 0;
                        const f = parseFloat(fat) || 0;
                        const c = parseFloat(val) || 0;
                        if (p > 0 || f > 0 || c > 0) {
                          setCalories(Math.round((p * 4) + (f * 9) + (c * 4)).toString());
                        }
                      }}
                      placeholder="0.0"
                      className="w-full glass-input px-3 py-2 text-sm font-mono text-[#1C1C1E] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#1C1C1E] mb-1">カロリー (kcal)</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={calories}
                      onChange={(e) => setCalories(e.target.value)}
                      placeholder="自動計算"
                      className="w-full glass-input px-3 py-2 text-sm font-mono text-[#1C1C1E] focus:outline-none bg-white/70"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="shimmer-btn w-full bg-[#1C1C1E] hover:bg-black text-white font-bold py-3.5 px-6 rounded-2xl shadow-md transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 text-sm tracking-tight"
                >
                  <Plus size={18} />
                  記録する
                </button>
              </form>
            </div>

            {/* Meal Type Breakdown Card */}
            <div className="glass-card p-6">
              <h2 className="text-sm sm:text-base font-extrabold flex items-center mb-4 text-[#1C1C1E]">
                <Clock size={18} className="mr-2 text-indigo-500" />
                食事ごとの合計カロリーとPFC
              </h2>
              
              <div className="space-y-3">
                {mealTypeStats.map((stat) => {
                  const badgeClass = 
                    stat.type === '朝食' ? 'bg-orange-50 text-orange-600 border-orange-100/60' :
                    stat.type === '昼食' ? 'bg-amber-50 text-amber-600 border-amber-100/60' :
                    stat.type === '夕食' ? 'bg-indigo-50 text-indigo-600 border-indigo-100/60' :
                    'bg-emerald-50 text-emerald-600 border-emerald-100/60';
                  
                  return (
                    <div key={stat.type} className="p-3.5 rounded-2xl bg-white/40 backdrop-blur-md border border-white/40 transition-all hover:bg-white/70">
                      {/* Header of meal block */}
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded-full border ${badgeClass}`}>
                            {stat.type}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">({stat.count}件)</span>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-bold text-[#1C1C1E] font-mono">
                            {stat.calories.toFixed(0)}
                          </span>
                          <span className="text-[10px] text-slate-400 ml-0.5">kcal</span>
                        </div>
                      </div>

                      {/* Stacked Progress Bar */}
                      {stat.hasItems ? (
                        <div className="space-y-2">
                          {/* Stacked PFC bar */}
                          <div className="h-2 w-full bg-slate-200/60 rounded-full overflow-hidden flex border border-white/10">
                            <motion.div 
                              className="bg-[#FF2D55] h-full" 
                              initial={{ width: 0 }}
                              animate={{ width: `${stat.pRatio}%` }}
                              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                            />
                            <motion.div 
                              className="bg-[#34C759] h-full" 
                              initial={{ width: 0 }}
                              animate={{ width: `${stat.fRatio}%` }}
                              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                            />
                            <motion.div 
                              className="bg-[#00C7BE] h-full" 
                              initial={{ width: 0 }}
                              animate={{ width: `${stat.cRatio}%` }}
                              transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                            />
                          </div>

                          {/* Grams & Percentages Details */}
                          <div className="grid grid-cols-3 gap-1.5 text-center">
                            <div className="bg-white/60 rounded-xl py-1 px-1.5 border border-white/40">
                              <div className="text-[9px] font-bold text-slate-400">P</div>
                              <div className="text-[11px] font-bold text-[#1C1C1E] font-mono leading-none my-0.5">{stat.protein.toFixed(1)}g</div>
                              <div className="text-[9px] font-mono text-[#FF2D55] font-semibold leading-none">{stat.pRatio.toFixed(0)}%</div>
                            </div>
                            <div className="bg-white/60 rounded-xl py-1 px-1.5 border border-white/40">
                              <div className="text-[9px] font-bold text-slate-400">F</div>
                              <div className="text-[11px] font-bold text-[#1C1C1E] font-mono leading-none my-0.5">{stat.fat.toFixed(1)}g</div>
                              <div className="text-[9px] font-mono text-[#34C759] font-semibold leading-none">{stat.fRatio.toFixed(0)}%</div>
                            </div>
                            <div className="bg-white/60 rounded-xl py-1 px-1.5 border border-white/40">
                              <div className="text-[9px] font-bold text-slate-400">C</div>
                              <div className="text-[11px] font-bold text-[#1C1C1E] font-mono leading-none my-0.5">{stat.carbs.toFixed(1)}g</div>
                              <div className="text-[9px] font-mono text-[#00C7BE] font-semibold leading-none">{stat.cRatio.toFixed(0)}%</div>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center py-1 text-[11px] text-slate-400 italic">
                          記録なし
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : activeTab === 'add' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-5xl mx-auto">
            <div className="lg:col-span-2 space-y-6">
              {/* Image Upload Analyzer Area */}
              <div 
                className={`rounded-3xl p-6 backdrop-blur-xl border-2 border-dashed transition-all shadow-[0_8px_30px_rgb(0,0,0,0.04)] ${
                  isDragging 
                    ? 'border-indigo-500 bg-indigo-50/20 shadow-md' 
                    : 'bg-white/50 border-white/80 hover:border-indigo-400 hover:bg-white/60'
                }`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <div className="flex flex-col items-center justify-center text-center">
                  <div className={`p-4 rounded-full mb-3 transition-colors ${isDragging ? 'bg-indigo-100/50 text-indigo-600' : 'bg-indigo-50 text-indigo-500'}`}>
                    {isAnalyzingImage ? (
                      <Loader2 size={28} className="animate-spin text-indigo-500" />
                    ) : (
                      <Upload size={28} />
                    )}
                  </div>
                  
                  {isAnalyzingImage ? (
                    <div className="space-y-1.5">
                      <p className="text-sm font-bold text-slate-700 animate-pulse">管理栄養士AIが画像を解析中...</p>
                      <p className="text-xs text-slate-400">料理・食事の推測、または成分表示の文字読み取りを行っています</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex flex-col sm:flex-row items-center justify-center gap-1.5">
                        <label className="text-sm font-extrabold text-indigo-600 hover:text-indigo-700 cursor-pointer transition-colors underline decoration-2 underline-offset-4">
                          食事やパッケージの画像をアップロード
                          <input 
                            type="file" 
                            accept="image/*" 
                            onChange={handleFileChange} 
                            className="hidden" 
                          />
                        </label>
                        <span className="text-sm font-medium text-slate-500 hidden sm:inline">またはここにドラッグ＆ドロップ</span>
                      </div>
                      <p className="text-xs text-slate-400 leading-normal max-w-md mx-auto">
                        <strong>食事の写真</strong>（量・料理名を推測）または<strong>栄養成分表示のラベル写真</strong>（PFCとカロリー・微量栄養素を正確に抽出）から、栄養士AIが自動でデータを入力します。
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Input Form */}
              <div className="bg-white/60 backdrop-blur-xl rounded-3xl p-4 sm:p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/50">
                <h2 className="text-base font-bold flex items-center mb-3 text-slate-800">
                  <Plus size={18} className="mr-2 text-indigo-500" />
                  食品を追加
                </h2>

                {/* 入力モード選択 */}
                <div className="flex bg-white/30 backdrop-blur-md p-1 rounded-2xl mb-4 border border-white/40 shadow-sm">
                  <button
                    type="button"
                    onClick={() => {
                      setInputType('single');
                      setDetectedItemsList([]);
                    }}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                      inputType === 'single'
                        ? 'bg-white text-indigo-600 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700 hover:bg-white/20'
                    }`}
                  >
                    単一の食品
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setInputType('set');
                      setDetectedItemsList([]);
                    }}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                      inputType === 'set'
                        ? 'bg-white text-indigo-600 shadow-sm'
                        : 'text-slate-500 hover:text-slate-700 hover:bg-white/20'
                    }`}
                  >
                    セットメニュー自動解析 (一括)
                  </button>
                </div>

                <form onSubmit={handleAddItem} className="space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-semibold text-slate-500">
                        {inputType === 'single' ? '食品名' : 'セットメニューの内容'}
                      </label>
                      <button
                        type="button"
                        onClick={inputType === 'single' ? handleAutoFill : handleAutoFillRoutine}
                        disabled={!name.trim() || isAnalyzing}
                        className="text-xs flex items-center text-indigo-600 hover:text-indigo-700 disabled:text-slate-400 disabled:cursor-not-allowed font-medium transition-colors cursor-pointer"
                      >
                        {isAnalyzing ? (
                          <Loader2 size={12} className="mr-1 animate-spin" />
                        ) : (
                          <Sparkles size={12} className="mr-1" />
                        )}
                        {inputType === 'single' ? 'AIでPFCを自動入力' : 'AIでセットを解析して入力'}
                      </button>
                    </div>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={inputType === 'single' ? '例: 鶏もも 皮あり 250g' : '例: 朝食：ごはん、生卵、味噌汁、水、ブラックコーヒー'}
                      className="w-full bg-white/40 border border-white/60 rounded-xl px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:bg-white/80 transition-all"
                    />

                    {/* セットメニューの検出アイテム表示 */}
                    {inputType === 'set' && detectedItemsList.length > 0 && (
                      <div className="mt-2.5 p-3 rounded-2xl bg-indigo-50/50 backdrop-blur-md border border-indigo-100/60 shadow-sm animate-fade-in">
                        <div className="text-[11px] font-bold text-indigo-800 mb-1 flex items-center gap-1.5">
                          <Sparkles size={12} />
                          検出されたアイテム ({detectedItemsList.length}件):
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {detectedItemsList.map((item, idx) => (
                            <span key={idx} className="bg-white/80 px-2 py-0.5 rounded-lg text-[10px] text-slate-600 border border-indigo-100/40 font-semibold shadow-sm">
                              {item}
                            </span>
                          ))}
                        </div>
                        <p className="text-[10px] text-indigo-500 mt-2 leading-relaxed">
                          ※ 栄養価のないサプリメント・水などは、ルールに従ってPFC計算から自動で除外されています。
                        </p>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">食事のタイミング</label>
                    <div className="grid grid-cols-4 gap-1.5 bg-white/30 backdrop-blur-md p-1 rounded-2xl border border-white/40 shadow-sm">
                      {(['朝食', '昼食', '夕食', '間食'] as const).map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => setDraftMealType(type)}
                          className={`py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                            draftMealType === type
                              ? 'bg-white text-indigo-600 shadow-sm'
                              : 'text-slate-500 hover:text-slate-700 hover:bg-white/20'
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div>
                      <label className="block text-xs font-bold text-[#FF2D55] mb-1">タンパク質 (g)</label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={protein}
                        onChange={(e) => {
                          const val = e.target.value;
                          setProtein(val);
                          const p = parseFloat(val) || 0;
                          const f = parseFloat(fat) || 0;
                          const c = parseFloat(carbs) || 0;
                          if (p > 0 || f > 0 || c > 0) {
                            setCalories(Math.round((p * 4) + (f * 9) + (c * 4)).toString());
                          }
                        }}
                        placeholder="0.0"
                        className="w-full glass-input px-3 py-2 text-sm text-[#1C1C1E] focus:outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#34C759] mb-1">脂質 (g)</label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={fat}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFat(val);
                          const p = parseFloat(protein) || 0;
                          const f = parseFloat(val) || 0;
                          const c = parseFloat(carbs) || 0;
                          if (p > 0 || f > 0 || c > 0) {
                            setCalories(Math.round((p * 4) + (f * 9) + (c * 4)).toString());
                          }
                        }}
                        placeholder="0.0"
                        className="w-full glass-input px-3 py-2 text-sm text-[#1C1C1E] focus:outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#00C7BE] mb-1">炭水化物 (g)</label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={carbs}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCarbs(val);
                          const p = parseFloat(protein) || 0;
                          const f = parseFloat(fat) || 0;
                          const c = parseFloat(val) || 0;
                          if (p > 0 || f > 0 || c > 0) {
                            setCalories(Math.round((p * 4) + (f * 9) + (c * 4)).toString());
                          }
                        }}
                        placeholder="0.0"
                        className="w-full glass-input px-3 py-2 text-sm text-[#1C1C1E] focus:outline-none font-mono"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold text-[#1C1C1E]">カロリー (kcal)</label>
                        <button
                          type="button"
                          onClick={() => {
                            const p = parseFloat(protein) || 0;
                            const f = parseFloat(fat) || 0;
                            const c = parseFloat(carbs) || 0;
                            setCalories(Math.round((p * 4) + (f * 9) + (c * 4)).toString());
                          }}
                          className="text-[10px] text-indigo-600 hover:underline font-bold cursor-pointer"
                        >
                          自動計算
                        </button>
                      </div>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        value={calories}
                        onChange={(e) => setCalories(e.target.value)}
                        placeholder="自動計算"
                        className="w-full glass-input px-3 py-2 text-sm text-[#1C1C1E] focus:outline-none font-mono bg-white/70"
                      />
                    </div>
                  </div>

                  <div className="border-t border-white/50 pt-3 mt-1.5">
                    <details className="group">
                      <summary className="flex items-center justify-between cursor-pointer text-xs font-bold text-indigo-600 hover:text-indigo-700 select-none list-none">
                        <span className="flex items-center gap-1.5">
                          <Sparkles size={14} />
                          微量栄養素を詳細に入力 (ビタミン・ミネラル等)
                        </span>
                        <span className="transition-transform group-open:rotate-180 duration-200">
                          ▼
                        </span>
                      </summary>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-3 pt-1.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1">食物繊維 (g)</label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={fiber}
                          onChange={(e) => setFiber(e.target.value)}
                          placeholder="0.0"
                          className="w-full bg-white/40 border border-white/60 rounded-xl px-3 py-2 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:bg-white/80 transition-all font-mono text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1">食塩相当量 (g)</label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={salt}
                          onChange={(e) => setSalt(e.target.value)}
                          placeholder="0.0"
                          className="w-full bg-white/40 border border-white/60 rounded-xl px-3 py-2 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:bg-white/80 transition-all font-mono text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1">ビタミンC (mg)</label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={vitaminC}
                          onChange={(e) => setVitaminC(e.target.value)}
                          placeholder="0.0"
                          className="w-full bg-white/40 border border-white/60 rounded-xl px-3 py-2 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:bg-white/80 transition-all font-mono text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1">カルシウム (mg)</label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={calcium}
                          onChange={(e) => setCalcium(e.target.value)}
                          placeholder="0.0"
                          className="w-full bg-white/40 border border-white/60 rounded-xl px-3 py-2 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:bg-white/80 transition-all font-mono text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 mb-1">鉄分 (mg)</label>
                        <input
                          type="number"
                          step="any"
                          min="0"
                          value={iron}
                          onChange={(e) => setIron(e.target.value)}
                          placeholder="0.0"
                          className="w-full bg-white/40 border border-white/60 rounded-xl px-3 py-2 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:bg-white/80 transition-all font-mono text-sm"
                        />
                      </div>
                    </div>
                  </details>
                </div>

                <button
                  type="submit"
                  disabled={!protein && !fat && !carbs && !name && !calories}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold rounded-2xl px-4 py-2.5 text-sm transition-all flex items-center justify-center mt-1.5 cursor-pointer active:scale-95"
                >
                  <Plus size={16} className="mr-1.5" />
                  リストに追加
                </button>
              </form>
            </div>

            {/* Item List */}
            <div className="bg-white/60 backdrop-blur-xl rounded-3xl p-4 sm:p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/50 min-h-[240px]">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-base font-bold flex items-center text-slate-800">
                  <Activity size={18} className="mr-2 text-indigo-500" />
                  今日の記録
                </h2>
                <div className="flex items-baseline space-x-1">
                  <span className="text-base font-extrabold text-indigo-600 font-mono">
                    <CountUp value={totalKcal} decimals={0} />
                  </span>
                  <span className="text-xs text-slate-400 font-semibold">/ {goals.calories} kcal</span>
                </div>
              </div>

              {/* 一体化した進捗バー */}
              <div className="w-full bg-slate-200/40 rounded-full h-1.5 mb-3 overflow-hidden border border-slate-100/50">
                <motion.div 
                  className={`h-full rounded-full ${totalKcal > goals.calories ? 'bg-red-500' : 'bg-indigo-500'}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min((totalKcal / goals.calories) * 100, 100)}%` }}
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              </div>

              {/* 一体化したPFC簡易進捗バー */}
              <div className="grid grid-cols-3 gap-2.5 mb-4 text-[10px] bg-white/30 backdrop-blur-md rounded-2xl p-2.5 border border-white/40 shadow-sm">
                <div>
                  <div className="flex justify-between items-baseline mb-1">
                    <span className="font-bold text-slate-500">P</span>
                    <span className="font-mono text-slate-700 font-semibold">{totalP.toFixed(1)} / {goals.protein}g</span>
                  </div>
                  <div className="w-full bg-slate-200/50 rounded-full h-1 overflow-hidden">
                    <motion.div 
                      className={`h-full ${totalP > goals.protein ? 'bg-red-400' : 'bg-blue-500'}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min((totalP / (goals.protein || 1)) * 100, 100)}%` }}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between items-baseline mb-1">
                    <span className="font-bold text-slate-500">F</span>
                    <span className="font-mono text-slate-700 font-semibold">{totalF.toFixed(1)} / {goals.fat}g</span>
                  </div>
                  <div className="w-full bg-slate-200/50 rounded-full h-1 overflow-hidden">
                    <motion.div 
                      className={`h-full ${totalF > goals.fat ? 'bg-red-400' : 'bg-amber-500'}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min((totalF / (goals.fat || 1)) * 100, 100)}%` }}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between items-baseline mb-1">
                    <span className="font-bold text-slate-500">C</span>
                    <span className="font-mono text-slate-700 font-semibold">{totalC.toFixed(1)} / {goals.carbs}g</span>
                  </div>
                  <div className="w-full bg-slate-200/50 rounded-full h-1 overflow-hidden">
                    <motion.div 
                      className={`h-full ${totalC > goals.carbs ? 'bg-red-400' : 'bg-emerald-500'}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min((totalC / (goals.carbs || 1)) * 100, 100)}%` }}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  </div>
                </div>
              </div>
              
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-slate-400">
                  <PieChart size={40} className="mb-3 opacity-20" />
                  <p className="text-xs">まだ記録がありません</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <AnimatePresence initial={false}>
                    {items.map((item) => {
                      const isFav = favorites.some(f => f.name === item.name && f.protein === item.protein && f.fat === item.fat && f.carbs === item.carbs);
                      return (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, y: 15, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                        className="group flex items-center justify-between p-3 rounded-2xl bg-white/40 backdrop-blur-md border border-white/40 hover:bg-white/80 transition-all hover:shadow-[0_4px_20px_rgba(0,0,0,0.01)]"
                      >
                        <div className="flex-1 min-w-0 pr-3">
                          <div className="flex items-center gap-1.5 mb-0.5 min-w-0">
                            <h3 className="text-xs sm:text-sm font-semibold text-slate-800 truncate">{item.name}</h3>
                            {item.mealType && (
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border shrink-0 ${
                                item.mealType === '朝食' ? 'bg-orange-50/70 text-orange-600 border-orange-100/60' :
                                item.mealType === '昼食' ? 'bg-amber-50/70 text-amber-600 border-amber-100/60' :
                                item.mealType === '夕食' ? 'bg-indigo-50/70 text-indigo-600 border-indigo-100/60' :
                                'bg-emerald-50/70 text-emerald-600 border-emerald-100/60'
                              }`}>
                                {item.mealType}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center space-x-3 text-[11px] font-mono text-slate-500">
                            <span className="flex items-center">
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mr-1"></span>
                              P: {item.protein.toFixed(1)}g
                            </span>
                            <span className="flex items-center">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1"></span>
                              F: {item.fat.toFixed(1)}g
                            </span>
                            <span className="flex items-center">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1"></span>
                              C: {item.carbs.toFixed(1)}g
                            </span>
                          </div>
                        </div>
                        
                        <div className="flex items-center space-x-1.5 sm:space-x-3">
                          <div className="text-right hidden sm:block">
                            <div className="text-xs sm:text-sm font-bold text-slate-700 font-mono">
                              {item.calories.toFixed(0)} <span className="text-[10px] text-slate-400 font-sans font-normal">kcal</span>
                            </div>
                          </div>
                          <div className="flex opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => toggleFavorite(item)}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                isFav
                                  ? 'text-amber-400 hover:text-amber-500 hover:bg-amber-50'
                                  : 'text-slate-400 hover:text-amber-400 hover:bg-amber-50'
                              }`}
                              aria-label="お気に入り"
                            >
                              <Star size={16} fill={isFav ? "currentColor" : "none"} />
                            </button>
                            <button
                              onClick={() => removeItem(item.id)}
                              className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                              aria-label="削除"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Favorites */}
          <div className="space-y-6">
            {/* Favorites List (Vertical) */}
            {favorites.length > 0 && (
              <div className="bg-white/60 backdrop-blur-xl rounded-3xl p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/50">
                <h2 className="text-lg font-bold flex items-center mb-4 text-slate-800">
                  <Star size={20} className="mr-2 text-amber-400" fill="currentColor" />
                  お気に入り
                </h2>
                <div className="flex flex-col gap-2">
                  {favorites.map(fav => (
                    <div key={fav.id} className="flex items-stretch justify-between bg-amber-50/20 backdrop-blur-md border border-amber-100/40 rounded-2xl overflow-hidden group/fav transition-all hover:bg-amber-50/40">
                      <button
                        onClick={() => addFavoriteToToday(fav)}
                        className="flex-1 flex items-center px-4 py-3 hover:bg-amber-100/20 transition-colors text-sm font-semibold text-amber-900 text-left overflow-hidden cursor-pointer"
                      >
                        <Plus size={16} className="mr-2.5 text-amber-500 shrink-0" />
                        
                        <div className="flex-1 overflow-hidden relative h-5 flex items-center mr-3">
                          {fav.name.length >= 8 ? (
                            <motion.div
                              initial={{ x: "-100%", left: "0%" }}
                              animate={{ x: "0%", left: "100%" }}
                              transition={{ repeat: Infinity, duration: 8, ease: "linear" }}
                              className="absolute whitespace-nowrap"
                            >
                              {fav.name}
                            </motion.div>
                          ) : (
                            <span className="truncate">{fav.name}</span>
                          )}
                        </div>

                        <span className="shrink-0 text-xs font-mono font-bold text-amber-600/80 ml-auto">
                          {fav.calories.toFixed(0)}<span className="font-sans font-normal text-[10px] ml-0.5">kcal</span>
                        </span>
                      </button>
                      <button
                        onClick={() => removeFavorite(fav.id)}
                        className="shrink-0 flex items-center justify-center px-4 py-3 text-amber-400 hover:text-red-500 hover:bg-red-50/60 transition-colors border-l border-amber-100/30 cursor-pointer"
                        title="お気に入りから削除"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        ) : activeTab === 'micro' ? (
          <div className="space-y-5 max-w-5xl mx-auto animate-fade-in">
            {/* Micro nutrients main panel */}
            <div className="bg-white/60 backdrop-blur-xl rounded-3xl p-4 sm:p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/50">
              <h2 className="text-base font-bold text-slate-800 flex items-center mb-4">
                <Sparkles size={18} className="mr-2 text-indigo-500" />
                今日の詳細栄養素 (ビタミン・ミネラル等)
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {/* 食物繊維 */}
                <div className="bg-white/40 backdrop-blur-md rounded-2xl p-3.5 border border-white/50 shadow-sm flex flex-col justify-center">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-600">食物繊維</span>
                    <div className="flex items-baseline space-x-1">
                      <span className="text-sm font-extrabold text-slate-800 font-mono">
                        <CountUp value={totalFiber} decimals={1} />
                      </span>
                      <span className="text-[10px] text-slate-400 font-semibold">/ {goals.fiber || 20}g</span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-200/50 rounded-full h-1 overflow-hidden">
                    <motion.div
                      className="bg-indigo-500 h-full rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min((totalFiber / (goals.fiber || 20)) * 100, 100)}%` }}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  </div>
                </div>

                {/* 食塩相当量 */}
                <div className="bg-white/40 backdrop-blur-md rounded-2xl p-3.5 border border-white/50 shadow-sm flex flex-col justify-center">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-600">食塩相当量</span>
                    <div className="flex items-baseline space-x-1">
                      <span className={`text-sm font-extrabold font-mono ${totalSalt > (goals.salt || 7.0) ? 'text-red-500' : 'text-slate-800'}`}>
                        <CountUp value={totalSalt} decimals={1} />
                      </span>
                      <span className="text-[10px] text-slate-400 font-semibold">/ {(goals.salt || 7.0).toFixed(1)}g以下</span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-200/50 rounded-full h-1 overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${totalSalt > (goals.salt || 7.0) ? 'bg-red-500' : 'bg-indigo-500'}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min((totalSalt / (goals.salt || 7.0)) * 100, 100)}%` }}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  </div>
                </div>

                {/* ビタミンC */}
                <div className="bg-white/40 backdrop-blur-md rounded-2xl p-3.5 border border-white/50 shadow-sm flex flex-col justify-center">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-600">ビタミンC</span>
                    <div className="flex items-baseline space-x-1">
                      <span className="text-sm font-extrabold text-slate-800 font-mono">
                        <CountUp value={totalVitaminC} decimals={1} />
                      </span>
                      <span className="text-[10px] text-slate-400 font-semibold">/ {goals.vitaminC || 100}mg</span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-200/50 rounded-full h-1 overflow-hidden">
                    <motion.div
                      className="bg-indigo-500 h-full rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min((totalVitaminC / (goals.vitaminC || 100)) * 100, 100)}%` }}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  </div>
                </div>

                {/* カルシウム */}
                <div className="bg-white/40 backdrop-blur-md rounded-2xl p-3.5 border border-white/50 shadow-sm flex flex-col justify-center">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-600">カルシウム</span>
                    <div className="flex items-baseline space-x-1">
                      <span className="text-sm font-extrabold text-slate-800 font-mono">
                        <CountUp value={totalCalcium} decimals={1} />
                      </span>
                      <span className="text-[10px] text-slate-400 font-semibold">/ {goals.calcium || 650}mg</span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-200/50 rounded-full h-1 overflow-hidden">
                    <motion.div
                      className="bg-indigo-500 h-full rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min((totalCalcium / (goals.calcium || 650)) * 100, 100)}%` }}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  </div>
                </div>

                {/* 鉄分 */}
                <div className="bg-white/40 backdrop-blur-md rounded-2xl p-3.5 border border-white/50 shadow-sm flex flex-col justify-center">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold text-slate-600">鉄分</span>
                    <div className="flex items-baseline space-x-1">
                      <span className="text-sm font-extrabold text-slate-800 font-mono">
                        <CountUp value={totalIron} decimals={1} />
                      </span>
                      <span className="text-[10px] text-slate-400 font-semibold">/ {goals.iron || 10}mg</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Micro nutrients food breakdowns */}
            <div className="bg-white/60 backdrop-blur-xl rounded-3xl p-4 sm:p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/50">
              <h3 className="text-sm font-bold text-slate-800 mb-3">本日の食品別詳細内訳</h3>
              {items.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-sm">
                  食品が追加されていません。「今日」または「記録する」タブから追加してください。
                </div>
              ) : (
                <div className="overflow-x-auto font-sans">
                  <table className="w-full text-left border-collapse min-w-[600px]">
                    <thead>
                      <tr className="border-b border-white/50 text-[11px] font-bold text-slate-400 tracking-wider">
                        <th className="py-2.5 px-3">食品名</th>
                        <th className="py-2.5 px-3 text-right">食物繊維 (g)</th>
                        <th className="py-2.5 px-3 text-right">食塩 (g)</th>
                        <th className="py-2.5 px-3 text-right">ビタミンC (mg)</th>
                        <th className="py-2.5 px-3 text-right">カルシウム (mg)</th>
                        <th className="py-2.5 px-3 text-right">鉄分 (mg)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/30 text-xs text-slate-700">
                      {items.map((item) => (
                        <tr key={item.id} className="hover:bg-white/40 transition-colors">
                          <td className="py-3 px-3 font-semibold text-slate-800 truncate max-w-[180px]">{item.name}</td>
                          <td className="py-3 px-3 text-right font-mono text-slate-500">{(item.fiber || 0).toFixed(1)}</td>
                          <td className="py-3 px-3 text-right font-mono text-slate-500">{(item.salt || 0).toFixed(1)}</td>
                          <td className="py-3 px-3 text-right font-mono text-slate-500">{(item.vitaminC || 0).toFixed(1)}</td>
                          <td className="py-3 px-3 text-right font-mono text-slate-500">{(item.calcium || 0).toFixed(1)}</td>
                          <td className="py-3 px-3 text-right font-mono text-slate-500">{(item.iron || 0).toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-white/60 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-white/50 animate-fade-in">
            <h2 className="text-xl font-bold text-slate-800 mb-6">過去の記録</h2>
            {history.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-slate-400">
                <Activity size={48} className="mb-4 opacity-20" />
                <p>まだ履歴がありません</p>
                <p className="text-sm mt-2">1日経過すると自動的に履歴として保存されます</p>
              </div>
            ) : (
              <div className="space-y-10">
                {/* Chart & Period Filter Section */}
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <h3 className="font-bold text-slate-800 flex items-center">
                      <PieChart size={20} className="mr-2 text-indigo-500" />
                      栄養素・カロリー推移
                    </h3>
                    <div className="flex bg-white/40 border border-white/50 backdrop-blur-md p-1 rounded-xl w-fit shadow-sm">
                      {(['1w', '1m', '3m'] as const).map((period) => {
                        const label = period === '1w' ? '過去1週間' : period === '1m' ? '過去1ヶ月' : '過去3ヶ月';
                        const isActive = historyPeriod === period;
                        return (
                          <button
                            key={period}
                            onClick={() => setHistoryPeriod(period)}
                            className="relative px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer focus:outline-none"
                            style={{ WebkitTapHighlightColor: 'transparent' }}
                          >
                            {isActive && (
                              <motion.span
                                layoutId="activeHistoryPeriod"
                                className="absolute inset-0 bg-white/80 backdrop-blur-sm rounded-lg shadow-sm border border-white/50"
                                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                              />
                            )}
                            <span className={`relative z-10 transition-colors duration-200 ${isActive ? 'text-indigo-600' : 'text-slate-500 hover:text-slate-800'}`}>
                                {label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="h-64 sm:h-80 w-full mb-4">
                    {chartData.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-full bg-white/30 backdrop-blur-md rounded-2xl border border-dashed border-white/60 text-slate-400 p-6">
                        <Activity size={36} className="mb-2 opacity-20 animate-pulse" />
                        <p className="text-sm font-medium">選択された期間のデータがありません</p>
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={chartData} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(226, 232, 240, 0.4)" />
                          <XAxis dataKey="dateShort" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                          <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                          <Tooltip
                            contentStyle={{ borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.5)', backgroundColor: 'rgba(255, 255, 255, 0.8)', backdropFilter: 'blur(16px)', boxShadow: '0 8px 30px rgb(0 0 0 / 0.04)' }}
                            formatter={(value: number, name: string) => {
                              if (name === 'calories') return [`${value.toFixed(0)} kcal`, '合計カロリー'];
                              if (name === 'proteinKcal') return [`${(value/4).toFixed(1)} g`, 'タンパク質 (P)'];
                              if (name === 'fatKcal') return [`${(value/9).toFixed(1)} g`, '脂質 (F)'];
                              if (name === 'carbsKcal') return [`${(value/4).toFixed(1)} g`, '炭水化物 (C)'];
                              return [value, name];
                            }}
                          />
                          <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '20px' }} formatter={(value) => {
                            if (value === 'calories') return '合計カロリー';
                            if (value === 'proteinKcal') return 'タンパク質';
                            if (value === 'fatKcal') return '脂質';
                            if (value === 'carbsKcal') return '炭水化物';
                            return value;
                          }} />
                          <Bar yAxisId="left" dataKey="proteinKcal" stackId="a" fill="#3b82f6" radius={[0, 0, 4, 4]} />
                          <Bar yAxisId="left" dataKey="fatKcal" stackId="a" fill="#f59e0b" />
                          <Bar yAxisId="left" dataKey="carbsKcal" stackId="a" fill="#10b981" radius={[4, 4, 0, 0]} />
                          <Line yAxisId="left" type="monotone" dataKey="calories" stroke="#6366f1" strokeWidth={3} dot={{ r: 4, fill: '#6366f1', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6 }} />
                        </ComposedChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                {/* History List Section */}
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/40 pt-6">
                    <h3 className="font-bold text-slate-800 flex items-center">
                      <ClipboardList size={20} className="mr-2 text-indigo-500" />
                      履歴一覧
                    </h3>
                    
                    {/* 検索バー */}
                    <div className="relative w-full sm:w-72">
                      <input
                        type="text"
                        placeholder="食品名、または日付で履歴を検索..."
                        value={historySearchQuery}
                        onChange={(e) => setHistorySearchQuery(e.target.value)}
                        className="w-full bg-white/40 backdrop-blur-md border border-white/60 rounded-xl pl-9 pr-8 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:bg-white/60 focus:border-indigo-400/60 transition-all shadow-[0_4px_15px_rgba(0,0,0,0.01)]"
                      />
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                        <Search size={14} />
                      </span>
                      {historySearchQuery && (
                        <button
                          onClick={() => setHistorySearchQuery('')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none p-0.5 rounded-full hover:bg-slate-200"
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                  
                  {filteredHistory.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-32 bg-white/30 backdrop-blur-md rounded-2xl border border-dashed border-white/60 text-slate-400">
                      <p className="text-sm font-medium">検索条件に一致する記録はありません</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredHistory.map((record, i) => {
                        const pCal = record.protein * 4;
                        const fCal = record.fat * 9;
                        const cCal = record.carbs * 4;
                        const totalCal = pCal + fCal + cCal;
                        const pPct = totalCal > 0 ? (pCal / totalCal) * 100 : 0;
                        const fPct = totalCal > 0 ? (fCal / totalCal) * 100 : 0;
                        const cPct = totalCal > 0 ? (cCal / totalCal) * 100 : 0;

                        return (
                          <div key={record.date} className="group p-5 rounded-2xl bg-white/40 border border-white/50 backdrop-blur-md flex flex-col transition-all hover:bg-white/60 hover:shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
                            {editingHistoryDate === record.date ? (
                              <div className="flex flex-col sm:flex-row items-center justify-between w-full gap-4">
                                <div className="font-bold text-slate-700 text-lg sm:w-1/4">
                                  {new Date(record.date).toLocaleDateString('ja-JP', { month: 'short', day: 'numeric' })}
                                </div>
                                <div className="flex-1 flex gap-2 w-full justify-center">
                                  <div className="flex-1 max-w-24">
                                    <label className="text-xs text-blue-600 font-bold block mb-1">P (g)</label>
                                    <input type="number" step="any" value={editP} onChange={e => setEditP(e.target.value)} className="w-full bg-white/80 border border-white/80 rounded-lg px-2 py-1.5 text-slate-800 text-sm focus:ring-1 focus:ring-blue-500 font-mono shadow-sm" />
                                  </div>
                                  <div className="flex-1 max-w-24">
                                    <label className="text-xs text-amber-600 font-bold block mb-1">F (g)</label>
                                    <input type="number" step="any" value={editF} onChange={e => setEditF(e.target.value)} className="w-full bg-white/80 border border-white/80 rounded-lg px-2 py-1.5 text-slate-800 text-sm focus:ring-1 focus:ring-amber-500 font-mono shadow-sm" />
                                  </div>
                                  <div className="flex-1 max-w-24">
                                    <label className="text-xs text-emerald-600 font-bold block mb-1">C (g)</label>
                                    <input type="number" step="any" value={editC} onChange={e => setEditC(e.target.value)} className="w-full bg-white/80 border border-white/80 rounded-lg px-2 py-1.5 text-slate-800 text-sm focus:ring-1 focus:ring-emerald-500 font-mono shadow-sm" />
                                  </div>
                                  <div className="flex-1 max-w-24">
                                    <label className="text-xs text-indigo-600 font-bold block mb-1">Kcal</label>
                                    <input type="number" step="any" value={editKcal} onChange={e => setEditKcal(e.target.value)} className="w-full bg-white/80 border border-white/80 rounded-lg px-2 py-1.5 text-slate-800 text-sm focus:ring-1 focus:ring-indigo-500 font-mono shadow-sm" placeholder="Auto" />
                                  </div>
                                </div>
                                <div className="flex gap-2 sm:w-1/4 justify-end">
                                  <button onClick={() => setEditingHistoryDate(null)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-200/50 rounded-lg transition-colors">
                                    <X size={18} />
                                  </button>
                                  <button onClick={() => handleSaveHistory(record.date)} className="p-2 text-indigo-500 hover:text-white hover:bg-indigo-500 rounded-lg transition-colors">
                                    <Check size={18} />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col gap-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                  {/* ヘッダー: 日付 と 操作ボタン */}
                                  <div className="flex items-center justify-between w-full sm:w-auto">
                                    <div className="flex items-center gap-2 font-extrabold text-[#1C1C1E] text-lg sm:text-xl px-3.5 py-1.5 rounded-xl bg-white/70 border border-white/80 shadow-2xs">
                                      <Calendar size={18} className="text-[#8E8E93]" />
                                      {new Date(record.date).toLocaleDateString('ja-JP', { month: 'long', day: 'numeric', weekday: 'short' })}
                                    </div>
                                    {/* スマホ用のアクションボタン (sm未満で表示) */}
                                    <div className="flex gap-1 sm:hidden">
                                      <button onClick={() => handleEditHistoryClick(record)} className="p-2 text-slate-400 hover:text-indigo-500 hover:bg-indigo-50/50 rounded-lg transition-colors">
                                        <Edit2 size={18} />
                                      </button>
                                      <button onClick={() => handleDeleteHistory(record.date)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50/50 rounded-lg transition-colors">
                                        <Trash2 size={18} />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-3 sm:gap-6 w-full sm:w-auto">
                                    <div className="flex items-baseline space-x-1">
                                      <span className="text-2xl font-black font-mono text-indigo-600">{record.calories.toFixed(0)}</span>
                                      <span className="text-xs text-slate-400 font-bold">kcal</span>
                                    </div>
                                    <div className="h-8 w-px bg-white/40 hidden sm:block"></div>
                                    
                                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                                      <div className="flex flex-wrap gap-1.5 text-xs font-mono">
                                        <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-blue-50/40 border border-blue-100/40 text-blue-700 shadow-[0_2px_10px_rgba(0,0,0,0.01)]">
                                          <span className="font-sans font-black text-[8px] sm:text-[9px] text-blue-500 bg-blue-100/50 px-1 rounded">P</span>
                                          <span className="font-bold text-[11px] sm:text-xs">{record.protein.toFixed(1)}g</span>
                                          <span className="text-[8px] sm:text-[9px] text-blue-400">({pPct.toFixed(0)}%)</span>
                                        </div>
                                        <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-amber-50/40 border border-amber-100/40 text-amber-700 shadow-[0_2px_10px_rgba(0,0,0,0.01)]">
                                          <span className="font-sans font-black text-[8px] sm:text-[9px] text-amber-500 bg-amber-100/50 px-1 rounded">F</span>
                                          <span className="font-bold text-[11px] sm:text-xs">{record.fat.toFixed(1)}g</span>
                                          <span className="text-[8px] sm:text-[9px] text-amber-400">({fPct.toFixed(0)}%)</span>
                                        </div>
                                        <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-emerald-50/40 border border-emerald-100/40 text-emerald-700 shadow-[0_2px_10px_rgba(0,0,0,0.01)]">
                                          <span className="font-sans font-black text-[8px] sm:text-[9px] text-emerald-500 bg-emerald-100/50 px-1 rounded">C</span>
                                          <span className="font-bold text-[11px] sm:text-xs">{record.carbs.toFixed(1)}g</span>
                                          <span className="text-[8px] sm:text-[9px] text-emerald-400">({cPct.toFixed(0)}%)</span>
                                        </div>
                                      </div>
                                      
                                      {totalCal > 0 && (
                                        <div className="w-16 h-2 rounded-full overflow-hidden flex bg-slate-100 border border-slate-200/50 shadow-inner hidden md:flex">
                                          <div className="bg-blue-500 transition-all duration-500" style={{ width: `${pPct}%` }} title={`P: ${pPct.toFixed(0)}%`} />
                                          <div className="bg-amber-500 transition-all duration-500" style={{ width: `${fPct}%` }} title={`F: ${fPct.toFixed(0)}%`} />
                                          <div className="bg-emerald-500 transition-all duration-500" style={{ width: `${cPct}%` }} title={`C: ${cPct.toFixed(0)}%`} />
                                        </div>
                                      )}
                                    </div>

                                    {/* デスクトップ用のアクションボタン (sm以上で表示、ホバーで浮かび上がる) */}
                                    <div className="h-8 w-px bg-white/40 hidden sm:block"></div>
                                    <div className="hidden sm:flex gap-1 opacity-0 group-hover:opacity-100 transition-all duration-200">
                                      <button onClick={() => handleEditHistoryClick(record)} className="p-2 text-slate-400 hover:text-indigo-500 hover:bg-white/80 rounded-lg transition-colors shadow-sm">
                                        <Edit2 size={18} />
                                      </button>
                                      <button onClick={() => handleDeleteHistory(record.date)} className="p-2 text-slate-400 hover:text-red-500 hover:bg-white/80 rounded-lg transition-colors shadow-sm">
                                        <Trash2 size={18} />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                                
                                {/* その日の食品内訳 */}
                                {record.items && record.items.length > 0 && (
                                  <div className="mt-1 pt-2.5 border-t border-white/40 flex flex-wrap gap-1.5">
                                    {record.items.map((item, idx) => (
                                      <div key={item.id || idx} className="inline-flex items-center gap-1 bg-white/50 border border-white/80 rounded-lg px-2 py-0.5 text-xs text-slate-600 font-medium shadow-sm">
                                        <span className="text-slate-700">{item.name}</span>
                                        <span className="text-slate-400 text-[10px] font-mono">({item.calories.toFixed(0)}kcal)</span>
                                        {item.mealType && (
                                          <span className={`text-[8px] font-bold px-1 rounded ml-0.5 scale-90 ${
                                            item.mealType === '朝食' ? 'bg-orange-50/60 text-orange-600 border border-orange-100/40' :
                                            item.mealType === '昼食' ? 'bg-amber-50/60 text-amber-600 border border-amber-100/40' :
                                            item.mealType === '夕食' ? 'bg-indigo-50/60 text-indigo-600 border border-indigo-100/40' :
                                            'bg-emerald-50/60 text-emerald-600 border border-emerald-100/40'
                                          }`}>
                                            {item.mealType}
                                          </span>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* バックアップ・復元セクション */}
            <div className="mt-8 bg-white/40 border border-white/50 backdrop-blur-md rounded-3xl p-6 shadow-[0_4px_20px_rgba(0,0,0,0.01)] animate-fade-in">
              <h3 className="text-lg font-bold text-slate-800 flex items-center mb-2">
                <Settings size={20} className="mr-2 text-indigo-500 animate-spin-slow" />
                データのバックアップと復元（データ消失対策）
              </h3>
              <p className="text-xs text-slate-500 mb-6 leading-relaxed">
                スマホブラウザのキャッシュ自動削除ポリシー（iOS Safariなど）や端末の変更、シークレットモード使用時でも、バックアップがあればデータを100%復元できます。定期的なバックアップを推奨します。
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* ファイルで保存・復元 */}
                <div className="bg-white/40 backdrop-blur-md p-5 rounded-2xl border border-white/60 flex flex-col justify-between shadow-sm">
                  <div>
                    <h4 className="font-bold text-sm text-slate-800 flex items-center mb-1">
                      <Download size={16} className="mr-1.5 text-indigo-500" />
                      ファイルで管理する
                    </h4>
                    <p className="text-xs text-slate-400 mb-4">
                      JSONファイルとして端末にダウンロード保存したり、ファイルから以前の状態に丸ごと復元します。
                    </p>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    <button
                      onClick={handleExportJSON}
                      className="w-full flex items-center justify-center gap-2 bg-indigo-50/60 hover:bg-indigo-100/60 text-indigo-700 font-bold text-sm rounded-xl py-2.5 transition-all border border-indigo-100/40 cursor-pointer shadow-sm active:scale-95"
                    >
                      <Download size={16} />
                      バックアップファイルを保存
                    </button>
                    <label className="w-full flex items-center justify-center gap-2 bg-slate-100/60 hover:bg-slate-200/60 text-slate-700 font-bold text-sm rounded-xl py-2.5 transition-all cursor-pointer border border-slate-200/40 shadow-sm active:scale-95">
                      <Upload size={16} />
                      ファイルを読み込んで復元
                      <input
                        type="file"
                        accept=".json"
                        onChange={handleImportJSON}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {/* コードで保存・復元 */}
                <div className="bg-white/40 backdrop-blur-md p-5 rounded-2xl border border-white/60 flex flex-col justify-between shadow-sm">
                  <div>
                    <h4 className="font-bold text-sm text-slate-800 flex items-center mb-1">
                      <FileText size={16} className="mr-1.5 text-amber-500" />
                      コードで管理する
                    </h4>
                    <p className="text-xs text-slate-400 mb-4">
                      生成された暗号コードをコピーして、メモ帳やLINE、自分宛てメール等に貼り付けて保管できます。
                    </p>
                  </div>
                  <div className="flex flex-col gap-2.5">
                    <button
                      onClick={handleGenerateBackupCode}
                      className="w-full flex items-center justify-center gap-2 bg-amber-50/60 hover:bg-amber-100/60 text-amber-700 font-bold text-sm rounded-xl py-2.5 transition-all border border-amber-100/40 cursor-pointer shadow-sm active:scale-95"
                    >
                      <Copy size={16} />
                      バックアップコードをコピー
                    </button>
                    <button
                      onClick={() => setShowBackupCodeArea(!showBackupCodeArea)}
                      className="w-full flex items-center justify-center gap-2 bg-slate-100/60 hover:bg-slate-200/60 text-slate-700 font-bold text-sm rounded-xl py-2.5 transition-all border border-slate-200/40 cursor-pointer shadow-sm active:scale-95"
                    >
                      <ClipboardList size={16} />
                      コードから復元画面を開く
                    </button>
                  </div>
                </div>
              </div>

              {/* コード入力エリアの表示 */}
              <AnimatePresence>
                {showBackupCodeArea && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    className="overflow-hidden mt-4"
                  >
                    <div className="bg-white/60 backdrop-blur-md p-4 rounded-2xl border border-white/60 mt-2 shadow-inner">
                      <label className="block text-xs font-bold text-slate-700 mb-2">
                        バックアップコードを入力
                      </label>
                      <textarea
                        value={backupCodeInput}
                        onChange={(e) => setBackupCodeInput(e.target.value)}
                        placeholder="コピーした長いバックアップコードをここに貼り付けてください..."
                        className="w-full h-24 bg-white/50 border border-white/80 rounded-xl p-3 text-xs font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:bg-white/80 transition-all resize-none mb-3 shadow-[0_2px_10px_rgba(0,0,0,0.01)]"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={handleImportFromBackupCode}
                          className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm rounded-xl py-2.5 transition-colors cursor-pointer shadow-sm active:scale-95"
                        >
                          コードからデータを復元
                        </button>
                        <button
                          onClick={() => {
                            setBackupCodeInput('');
                            setShowBackupCodeArea(false);
                          }}
                          className="px-4 bg-white/80 hover:bg-white text-slate-700 font-bold text-sm rounded-xl py-2.5 transition-colors border border-white/80 cursor-pointer shadow-sm active:scale-95"
                        >
                          キャンセル
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

               {/* Firebase (クラウド同期) に関するメッセージ */}
               <div className="mt-6 border-t border-white/40 pt-4 flex flex-col sm:flex-row items-center gap-4 text-slate-400">
                 <div className="bg-indigo-50/60 border border-indigo-100/40 p-2 rounded-xl shrink-0 text-indigo-600 shadow-sm">
                   <Sparkles size={18} />
                 </div>
                 <div className="text-left">
                   <h5 className="text-xs font-bold text-slate-700 mb-0.5">クラウド自動同期が有効になりました！</h5>
                   <p className="text-[10px] text-slate-400 leading-relaxed">
                     ページ上部にある「Googleでクラウド同期する」ボタンからサインインしていただくと、入力したすべてのデータがリアルタイムで安全にクラウドに保存されます。手動でのエクスポートやバックアップコードの管理なしで、スマホやPCのどの端末からでも自動的に同期されます。
                   </p>
                 </div>
               </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
