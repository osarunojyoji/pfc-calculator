export interface FoodItem {
  id: string;
  name: string;
  protein: number;
  fat: number;
  carbs: number;
  calories: number;
  fiber?: number;
  salt?: number;
  vitaminC?: number;
  calcium?: number;
  iron?: number;
  mealType?: '朝食' | '昼食' | '夕食' | '間食';
}

export interface DailyHistory {
  date: string;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  fiber?: number;
  salt?: number;
  vitaminC?: number;
  calcium?: number;
  iron?: number;
  items?: FoodItem[];
}
