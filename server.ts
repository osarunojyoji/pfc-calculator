import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel, Type, type GenerateContentParameters } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

// Models: a fast, light model first; if it fails or is slow, try a stronger one once.
// Either can be changed in the host's environment settings without touching the code.
const PRIMARY_MODEL = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || "gemini-3.8-flash";

// How long to wait for each model before giving up, so the user isn't left waiting for minutes.
const TIMEOUTS = {
  text: { primary: 20_000, fallback: 25_000 },
  image: { primary: 30_000, fallback: 35_000 },
};

const getGenAIClient = (timeoutMs: number) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY_MISSING");
  }
  return new GoogleGenAI({ apiKey, httpOptions: { timeout: timeoutMs } });
};

const generateWithFallback = async (
  isImage: boolean,
  params: Omit<GenerateContentParameters, "model">,
) => {
  const limits = isImage ? TIMEOUTS.image : TIMEOUTS.text;
  try {
    return await getGenAIClient(limits.primary).models.generateContent({ ...params, model: PRIMARY_MODEL });
  } catch (error: any) {
    console.warn(`[gemini] ${PRIMARY_MODEL} failed (${error?.message || error}); retrying with ${FALLBACK_MODEL}`);
    return await getGenAIClient(limits.fallback).models.generateContent({ ...params, model: FALLBACK_MODEL });
  }
};

// Looking up nutrition values doesn't need deep reasoning; less thinking answers faster.
const FAST_THINKING = { thinkingLevel: ThinkingLevel.LOW };

const TIMEOUT_MESSAGE =
  "AIの応答に時間がかかっています。少し待ってから、もう一度お試しください。";
const isTimeoutError = (error: any) => {
  const text = `${error?.name || ""} ${error?.message || ""} ${error?.cause?.name || ""}`;
  return /abort|timed? ?out|deadline/i.test(text);
};

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ limit: "10mb", extended: true }));

  app.post("/api/analyze-food", async (req, res) => {
    try {
      const { text } = req.body;
      if (!text) {
        return res.status(400).json({ error: "Text is required" });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(400).json({
          error: "Gemini APIキーが設定されていません。.env ファイルに GEMINI_API_KEY を指定してください。"
        });
      }


      const response = await generateWithFallback(!!req.body?.image, {
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `次の食品の正確なタンパク質、脂質、炭水化物（グラム単位）と総カロリー（kcal）、さらに食物繊維（g）、食塩相当量（g）、ビタミンC（mg）、カルシウム（mg）、鉄分（mg）を調べてください。結果をJSONで返してください。量が指定されていない場合は、一般的な1人前の量を使用し、ユーザーが指定した重量/量がある場合はそれに合わせて計算してください。日本食品標準成分表などの信頼できるデータを元に、正確な数値を計算してください。
食品名: ${text}`,
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          thinkingConfig: FAST_THINKING,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: {
                type: Type.STRING,
                description:
                  "The name of the food item, including amount if provided (e.g., '鶏もも 皮あり 250g')",
              },
              protein: {
                type: Type.NUMBER,
                description: "Estimated protein in grams",
              },
              fat: {
                type: Type.NUMBER,
                description: "Estimated fat in grams",
              },
              carbs: {
                type: Type.NUMBER,
                description: "Estimated carbohydrates in grams",
              },
              calories: {
                type: Type.NUMBER,
                description: "Estimated total calories in kcal",
              },
              fiber: {
                type: Type.NUMBER,
                description: "Estimated dietary fiber in grams",
              },
              salt: {
                type: Type.NUMBER,
                description: "Estimated salt equivalent in grams",
              },
              vitaminC: {
                type: Type.NUMBER,
                description: "Estimated vitamin C in mg",
              },
              calcium: {
                type: Type.NUMBER,
                description: "Estimated calcium in mg",
              },
              iron: {
                type: Type.NUMBER,
                description: "Estimated iron in mg",
              },
            },
            required: ["name", "protein", "fat", "carbs", "calories", "fiber", "salt", "vitaminC", "calcium", "iron"],
          },
        },
      });

      const textResponse = response.text;
      if (!textResponse) {
        throw new Error("No response from Gemini");
      }

      const data = JSON.parse(textResponse);
      res.json(data);
    } catch (error: any) {
      console.error("Error analyzing food:", error);
      const errorMessage = error?.message || "";
      if (isTimeoutError(error)) {
        return res.status(504).json({ error: TIMEOUT_MESSAGE });
      }
      if (errorMessage.includes("429") || errorMessage.includes("quota")) {
        return res
          .status(429)
          .json({
            error:
              "APIの制限に達しました。しばらく待ってから再度お試しください。",
          });
      }
      res.status(500).json({ error: "Failed to analyze food" });
    }
  });

  app.post("/api/analyze-routine", async (req, res) => {
    try {
      const { text } = req.body;
      if (!text) {
        return res.status(400).json({ error: "Text is required" });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(400).json({
          error: "Gemini APIキーが設定されていません。.env ファイルに GEMINI_API_KEY を指定してください。"
        });
      }


      const response = await generateWithFallback(!!req.body?.image, {
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `あなたは食事管理アプリのデータ解析アシスタントです。
ユーザーの入力テキストから、食事のセットメニューを作成し、全体の合計カロリーとPFCバランスを算出してください。

【計算ルール】
- 一般的な食品のデータベースを元に、各食材の数値を概算してください。
- 栄養価のないもの（水、ブラックコーヒー、クレアチンなどのカロリーを持たないサプリメント）はPFC計算から除外し、アイテム名のみ記録してください。

【出力ルール】
出力はプログラムでパースするため、必ず以下のJSONスキーマに従って出力してください。
入力テキスト: ${text}`,
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          thinkingConfig: FAST_THINKING,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              routine_name: {
                type: Type.STRING,
                description: "ユーザー入力から推測されるセット名",
              },
              total_calories: {
                type: Type.NUMBER,
                description: "合計カロリー (kcal)",
              },
              total_protein: {
                type: Type.NUMBER,
                description: "合計タンパク質 (g)",
              },
              total_fat: {
                type: Type.NUMBER,
                description: "合計脂質 (g)",
              },
              total_carbs: {
                type: Type.NUMBER,
                description: "合計炭水化物 (g)",
              },
              detected_items: {
                type: Type.ARRAY,
                items: {
                  type: Type.STRING,
                },
                description: "認識されたアイテムの一覧",
              },
            },
            required: [
              "routine_name",
              "total_calories",
              "total_protein",
              "total_fat",
              "total_carbs",
              "detected_items",
            ],
          },
        },
      });

      const textResponse = response.text;
      if (!textResponse) {
        throw new Error("No response from Gemini");
      }

      const data = JSON.parse(textResponse);
      res.json(data);
    } catch (error: any) {
      console.error("Error analyzing routine:", error);
      const errorMessage = error?.message || "";
      if (isTimeoutError(error)) {
        return res.status(504).json({ error: TIMEOUT_MESSAGE });
      }
      if (errorMessage.includes("429") || errorMessage.includes("quota")) {
        return res
          .status(429)
          .json({
            error:
              "APIの制限に達しました。しばらく待ってから再度お試しください。",
          });
      }
      res.status(500).json({ error: `セットメニューの解析に失敗しました: ${errorMessage}` });
    }
  });

  app.post("/api/analyze-food-image", async (req, res) => {
    try {
      const { image, mimeType } = req.body;
      if (!image) {
        return res.status(400).json({ error: "Image data is required" });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(400).json({
          error: "Gemini APIキーが設定されていません。.env ファイルに GEMINI_API_KEY を指定してください。"
        });
      }


      // MIMEタイプのサニタイズ（フロントエンドからの不正値や空値へのフォールバック）
      let finalMimeType = mimeType || "image/jpeg";
      if (!finalMimeType.startsWith("image/")) {
        finalMimeType = "image/jpeg";
      }

      const imagePart = {
        inlineData: {
          mimeType: finalMimeType,
          data: image,
        },
      };

      const textPart = {
        text: `あなたは優秀な管理栄養士AIです。ユーザーがアップロードした画像を解析し、PFC（タンパク質、脂質、炭水化物）とカロリーのデータを抽出してください。

【解析ルール】
1. 画像が「料理・食事」の写真である場合：
   写っている食べ物の種類と分量を推測し、一般的な栄養成分の概算値を算出してください。
2. 画像が「栄養成分表示（パッケージの裏など）」である場合：
   画像内に記載されているテキストを読み取り、カロリーとPFCの数値を正確に抽出してください。

出力はプログラムでパースするため、指定されたJSONスキーマに従って出力してください。`,
      };

      const response = await generateWithFallback(!!req.body?.image, {
        contents: [
          {
            role: "user",
            parts: [imagePart, textPart],
          }
        ],
        config: {
          responseMimeType: "application/json",
          thinkingConfig: FAST_THINKING,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: {
                type: Type.STRING,
                description: "食事写真の場合は 'meal'、栄養成分表示表示の場合は 'label'",
              },
              food_name: {
                type: Type.STRING,
                description: "推測される料理名、または商品名",
              },
              calories: {
                type: Type.NUMBER,
                description: "カロリー (kcal)",
              },
              protein: {
                type: Type.NUMBER,
                description: "タンパク質 (g)",
              },
              fat: {
                type: Type.NUMBER,
                description: "脂質 (g)",
              },
              carbs: {
                type: Type.NUMBER,
                description: "炭水化物 (g)",
              },
              fiber: {
                type: Type.NUMBER,
                description: "食物繊維 (g)。読み取れない/推測できない場合は 0",
              },
              salt: {
                type: Type.NUMBER,
                description: "食塩相当量 (g)。読み取れない/推測できない場合は 0",
              },
              vitaminC: {
                type: Type.NUMBER,
                description: "ビタミンC (mg)。読み取れない/推測できない場合は 0",
              },
              calcium: {
                type: Type.NUMBER,
                description: "カルシウム (mg)。読み取れない/推測できない場合は 0",
              },
              iron: {
                type: Type.NUMBER,
                description: "鉄分 (mg)。読み取れない/推測できない場合は 0",
              },
            },
            required: ["type", "food_name", "calories", "protein", "fat", "carbs"],
          },
        },
      });

      const textResponse = response.text;
      if (!textResponse) {
        throw new Error("No response from Gemini");
      }

      const data = JSON.parse(textResponse);
      res.json(data);
    } catch (error: any) {
      console.error("Error analyzing image:", error);
      const errorMessage = error?.message || "";
      if (isTimeoutError(error)) {
        return res.status(504).json({ error: TIMEOUT_MESSAGE });
      }
      
      if (errorMessage.includes("429") || errorMessage.includes("quota")) {
        return res
          .status(429)
          .json({
            error: "APIの制限に達しました。しばらく待ってから再度お試しください。",
          });
      }

      // エラーの詳細な情報を返却するようにして、クライアントサイドでのデバッグ性を向上
      const detailedError = error instanceof Error ? error.message : String(error);
      res.status(500).json({ 
        error: `画像解析に失敗しました: ${detailedError}`,
        details: error?.stack || error?.toString() || ""
      });
    }
  });

  // Camera-first scan: find each dish in the photo, with its position, so the
  // client can draw a box around it. Added alongside the endpoints above.
  app.post("/api/analyze-meal-scan", async (req, res) => {
    try {
      const { image, mimeType } = req.body;
      if (!image) {
        return res.status(400).json({ error: "Image data is required" });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(400).json({
          error: "Gemini APIキーが設定されていません。.env ファイルに GEMINI_API_KEY を指定してください。"
        });
      }


      let finalMimeType = mimeType || "image/jpeg";
      if (!finalMimeType.startsWith("image/")) {
        finalMimeType = "image/jpeg";
      }

      const textPart = {
        text: `あなたは優秀な管理栄養士AIです。写真に写っている食べ物を、料理・食品ごとに1つずつ見つけてください。

【解析ルール】
1. 料理・食事の写真の場合：皿やお椀ごとではなく、見分けられる料理・食品ごとに1項目にしてください（例：ご飯、鮭の塩焼き、ほうれん草のおひたし）。
   それぞれの分量を推測し、一般的な栄養成分の概算値を算出してください。
2. 栄養成分表示（パッケージの裏など）の写真の場合：商品を1項目とし、記載された数値を正確に読み取ってください。
3. 各項目の box_2d には、その食べ物が写っている範囲を [ymin, xmin, ymax, xmax] の形で、画像の幅と高さをそれぞれ 0〜1000 とした整数で入れてください。
4. 食べ物が見つからない場合は items を空の配列にしてください。

出力はプログラムでパースするため、指定されたJSONスキーマに従って出力してください。`,
      };

      const response = await generateWithFallback(!!req.body?.image, {
        contents: [
          {
            role: "user",
            parts: [{ inlineData: { mimeType: finalMimeType, data: image } }, textPart],
          },
        ],
        config: {
          responseMimeType: "application/json",
          thinkingConfig: FAST_THINKING,
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING, description: "食事写真の場合は 'meal'、栄養成分表示の場合は 'label'" },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING, description: "料理名または商品名" },
                    amount: { type: Type.STRING, description: "推測した分量（例：150g、1杯）" },
                    calories: { type: Type.NUMBER, description: "カロリー (kcal)" },
                    protein: { type: Type.NUMBER, description: "タンパク質 (g)" },
                    fat: { type: Type.NUMBER, description: "脂質 (g)" },
                    carbs: { type: Type.NUMBER, description: "炭水化物 (g)" },
                    fiber: { type: Type.NUMBER, description: "食物繊維 (g)。推測できない場合は 0" },
                    salt: { type: Type.NUMBER, description: "食塩相当量 (g)。推測できない場合は 0" },
                    vitaminC: { type: Type.NUMBER, description: "ビタミンC (mg)。推測できない場合は 0" },
                    calcium: { type: Type.NUMBER, description: "カルシウム (mg)。推測できない場合は 0" },
                    iron: { type: Type.NUMBER, description: "鉄分 (mg)。推測できない場合は 0" },
                    box_2d: {
                      type: Type.ARRAY,
                      items: { type: Type.INTEGER },
                      description: "[ymin, xmin, ymax, xmax]（0〜1000）",
                    },
                  },
                  required: ["name", "calories", "protein", "fat", "carbs"],
                },
              },
            },
            required: ["items"],
          },
        },
      });

      const textResponse = response.text;
      if (!textResponse) {
        throw new Error("No response from Gemini");
      }

      const data = JSON.parse(textResponse);
      res.json({ type: data.type, items: Array.isArray(data.items) ? data.items : [] });
    } catch (error: any) {
      console.error("Error scanning meal:", error);
      const errorMessage = error?.message || "";
      if (isTimeoutError(error)) {
        return res.status(504).json({ error: TIMEOUT_MESSAGE });
      }

      if (errorMessage.includes("429") || errorMessage.includes("quota")) {
        return res.status(429).json({
          error: "APIの制限に達しました。しばらく待ってから再度お試しください。",
        });
      }

      const detailedError = error instanceof Error ? error.message : String(error);
      res.status(500).json({ error: `画像解析に失敗しました: ${detailedError}` });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
