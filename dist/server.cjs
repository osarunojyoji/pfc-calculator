var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_vite = require("vite");
var import_genai = require("@google/genai");
var import_dotenv = __toESM(require("dotenv"), 1);
import_dotenv.default.config();
var getGenAIClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY_MISSING");
  }
  return new import_genai.GoogleGenAI({ apiKey });
};
async function startServer() {
  const app = (0, import_express.default)();
  const PORT = 3e3;
  app.use(import_express.default.json({ limit: "10mb" }));
  app.use(import_express.default.urlencoded({ limit: "10mb", extended: true }));
  app.post("/api/analyze-food", async (req, res) => {
    try {
      const { text } = req.body;
      if (!text) {
        return res.status(400).json({ error: "Text is required" });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(400).json({
          error: "Gemini API\u30AD\u30FC\u304C\u8A2D\u5B9A\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002.env \u30D5\u30A1\u30A4\u30EB\u306B GEMINI_API_KEY \u3092\u6307\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044\u3002"
        });
      }
      const ai = getGenAIClient();
      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `\u6B21\u306E\u98DF\u54C1\u306E\u6B63\u78BA\u306A\u30BF\u30F3\u30D1\u30AF\u8CEA\u3001\u8102\u8CEA\u3001\u70AD\u6C34\u5316\u7269\uFF08\u30B0\u30E9\u30E0\u5358\u4F4D\uFF09\u3068\u7DCF\u30AB\u30ED\u30EA\u30FC\uFF08kcal\uFF09\u3001\u3055\u3089\u306B\u98DF\u7269\u7E4A\u7DAD\uFF08g\uFF09\u3001\u98DF\u5869\u76F8\u5F53\u91CF\uFF08g\uFF09\u3001\u30D3\u30BF\u30DF\u30F3C\uFF08mg\uFF09\u3001\u30AB\u30EB\u30B7\u30A6\u30E0\uFF08mg\uFF09\u3001\u9244\u5206\uFF08mg\uFF09\u3092\u8ABF\u3079\u3066\u304F\u3060\u3055\u3044\u3002\u7D50\u679C\u3092JSON\u3067\u8FD4\u3057\u3066\u304F\u3060\u3055\u3044\u3002\u91CF\u304C\u6307\u5B9A\u3055\u308C\u3066\u3044\u306A\u3044\u5834\u5408\u306F\u3001\u4E00\u822C\u7684\u306A1\u4EBA\u524D\u306E\u91CF\u3092\u4F7F\u7528\u3057\u3001\u30E6\u30FC\u30B6\u30FC\u304C\u6307\u5B9A\u3057\u305F\u91CD\u91CF/\u91CF\u304C\u3042\u308B\u5834\u5408\u306F\u305D\u308C\u306B\u5408\u308F\u305B\u3066\u8A08\u7B97\u3057\u3066\u304F\u3060\u3055\u3044\u3002\u65E5\u672C\u98DF\u54C1\u6A19\u6E96\u6210\u5206\u8868\u306A\u3069\u306E\u4FE1\u983C\u3067\u304D\u308B\u30C7\u30FC\u30BF\u3092\u5143\u306B\u3001\u6B63\u78BA\u306A\u6570\u5024\u3092\u8A08\u7B97\u3057\u3066\u304F\u3060\u3055\u3044\u3002
\u98DF\u54C1\u540D: ${text}`
              }
            ]
          }
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: import_genai.Type.OBJECT,
            properties: {
              name: {
                type: import_genai.Type.STRING,
                description: "The name of the food item, including amount if provided (e.g., '\u9D8F\u3082\u3082 \u76AE\u3042\u308A 250g')"
              },
              protein: {
                type: import_genai.Type.NUMBER,
                description: "Estimated protein in grams"
              },
              fat: {
                type: import_genai.Type.NUMBER,
                description: "Estimated fat in grams"
              },
              carbs: {
                type: import_genai.Type.NUMBER,
                description: "Estimated carbohydrates in grams"
              },
              calories: {
                type: import_genai.Type.NUMBER,
                description: "Estimated total calories in kcal"
              },
              fiber: {
                type: import_genai.Type.NUMBER,
                description: "Estimated dietary fiber in grams"
              },
              salt: {
                type: import_genai.Type.NUMBER,
                description: "Estimated salt equivalent in grams"
              },
              vitaminC: {
                type: import_genai.Type.NUMBER,
                description: "Estimated vitamin C in mg"
              },
              calcium: {
                type: import_genai.Type.NUMBER,
                description: "Estimated calcium in mg"
              },
              iron: {
                type: import_genai.Type.NUMBER,
                description: "Estimated iron in mg"
              }
            },
            required: ["name", "protein", "fat", "carbs", "calories", "fiber", "salt", "vitaminC", "calcium", "iron"]
          }
        }
      });
      const textResponse = response.text;
      if (!textResponse) {
        throw new Error("No response from Gemini");
      }
      const data = JSON.parse(textResponse);
      res.json(data);
    } catch (error) {
      console.error("Error analyzing food:", error);
      const errorMessage = error?.message || "";
      if (errorMessage.includes("429") || errorMessage.includes("quota")) {
        return res.status(429).json({
          error: "API\u306E\u5236\u9650\u306B\u9054\u3057\u307E\u3057\u305F\u3002\u3057\u3070\u3089\u304F\u5F85\u3063\u3066\u304B\u3089\u518D\u5EA6\u304A\u8A66\u3057\u304F\u3060\u3055\u3044\u3002"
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
          error: "Gemini API\u30AD\u30FC\u304C\u8A2D\u5B9A\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002.env \u30D5\u30A1\u30A4\u30EB\u306B GEMINI_API_KEY \u3092\u6307\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044\u3002"
        });
      }
      const ai = getGenAIClient();
      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `\u3042\u306A\u305F\u306F\u98DF\u4E8B\u7BA1\u7406\u30A2\u30D7\u30EA\u306E\u30C7\u30FC\u30BF\u89E3\u6790\u30A2\u30B7\u30B9\u30BF\u30F3\u30C8\u3067\u3059\u3002
\u30E6\u30FC\u30B6\u30FC\u306E\u5165\u529B\u30C6\u30AD\u30B9\u30C8\u304B\u3089\u3001\u98DF\u4E8B\u306E\u30BB\u30C3\u30C8\u30E1\u30CB\u30E5\u30FC\u3092\u4F5C\u6210\u3057\u3001\u5168\u4F53\u306E\u5408\u8A08\u30AB\u30ED\u30EA\u30FC\u3068PFC\u30D0\u30E9\u30F3\u30B9\u3092\u7B97\u51FA\u3057\u3066\u304F\u3060\u3055\u3044\u3002

\u3010\u8A08\u7B97\u30EB\u30FC\u30EB\u3011
- \u4E00\u822C\u7684\u306A\u98DF\u54C1\u306E\u30C7\u30FC\u30BF\u30D9\u30FC\u30B9\u3092\u5143\u306B\u3001\u5404\u98DF\u6750\u306E\u6570\u5024\u3092\u6982\u7B97\u3057\u3066\u304F\u3060\u3055\u3044\u3002
- \u6804\u990A\u4FA1\u306E\u306A\u3044\u3082\u306E\uFF08\u6C34\u3001\u30D6\u30E9\u30C3\u30AF\u30B3\u30FC\u30D2\u30FC\u3001\u30AF\u30EC\u30A2\u30C1\u30F3\u306A\u3069\u306E\u30AB\u30ED\u30EA\u30FC\u3092\u6301\u305F\u306A\u3044\u30B5\u30D7\u30EA\u30E1\u30F3\u30C8\uFF09\u306FPFC\u8A08\u7B97\u304B\u3089\u9664\u5916\u3057\u3001\u30A2\u30A4\u30C6\u30E0\u540D\u306E\u307F\u8A18\u9332\u3057\u3066\u304F\u3060\u3055\u3044\u3002

\u3010\u51FA\u529B\u30EB\u30FC\u30EB\u3011
\u51FA\u529B\u306F\u30D7\u30ED\u30B0\u30E9\u30E0\u3067\u30D1\u30FC\u30B9\u3059\u308B\u305F\u3081\u3001\u5FC5\u305A\u4EE5\u4E0B\u306EJSON\u30B9\u30AD\u30FC\u30DE\u306B\u5F93\u3063\u3066\u51FA\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002
\u5165\u529B\u30C6\u30AD\u30B9\u30C8: ${text}`
              }
            ]
          }
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: import_genai.Type.OBJECT,
            properties: {
              routine_name: {
                type: import_genai.Type.STRING,
                description: "\u30E6\u30FC\u30B6\u30FC\u5165\u529B\u304B\u3089\u63A8\u6E2C\u3055\u308C\u308B\u30BB\u30C3\u30C8\u540D"
              },
              total_calories: {
                type: import_genai.Type.NUMBER,
                description: "\u5408\u8A08\u30AB\u30ED\u30EA\u30FC (kcal)"
              },
              total_protein: {
                type: import_genai.Type.NUMBER,
                description: "\u5408\u8A08\u30BF\u30F3\u30D1\u30AF\u8CEA (g)"
              },
              total_fat: {
                type: import_genai.Type.NUMBER,
                description: "\u5408\u8A08\u8102\u8CEA (g)"
              },
              total_carbs: {
                type: import_genai.Type.NUMBER,
                description: "\u5408\u8A08\u70AD\u6C34\u5316\u7269 (g)"
              },
              detected_items: {
                type: import_genai.Type.ARRAY,
                items: {
                  type: import_genai.Type.STRING
                },
                description: "\u8A8D\u8B58\u3055\u308C\u305F\u30A2\u30A4\u30C6\u30E0\u306E\u4E00\u89A7"
              }
            },
            required: [
              "routine_name",
              "total_calories",
              "total_protein",
              "total_fat",
              "total_carbs",
              "detected_items"
            ]
          }
        }
      });
      const textResponse = response.text;
      if (!textResponse) {
        throw new Error("No response from Gemini");
      }
      const data = JSON.parse(textResponse);
      res.json(data);
    } catch (error) {
      console.error("Error analyzing routine:", error);
      const errorMessage = error?.message || "";
      if (errorMessage.includes("429") || errorMessage.includes("quota")) {
        return res.status(429).json({
          error: "API\u306E\u5236\u9650\u306B\u9054\u3057\u307E\u3057\u305F\u3002\u3057\u3070\u3089\u304F\u5F85\u3063\u3066\u304B\u3089\u518D\u5EA6\u304A\u8A66\u3057\u304F\u3060\u3055\u3044\u3002"
        });
      }
      res.status(500).json({ error: `\u30BB\u30C3\u30C8\u30E1\u30CB\u30E5\u30FC\u306E\u89E3\u6790\u306B\u5931\u6557\u3057\u307E\u3057\u305F: ${errorMessage}` });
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
          error: "Gemini API\u30AD\u30FC\u304C\u8A2D\u5B9A\u3055\u308C\u3066\u3044\u307E\u305B\u3093\u3002.env \u30D5\u30A1\u30A4\u30EB\u306B GEMINI_API_KEY \u3092\u6307\u5B9A\u3057\u3066\u304F\u3060\u3055\u3044\u3002"
        });
      }
      const ai = getGenAIClient();
      let finalMimeType = mimeType || "image/jpeg";
      if (!finalMimeType.startsWith("image/")) {
        finalMimeType = "image/jpeg";
      }
      const imagePart = {
        inlineData: {
          mimeType: finalMimeType,
          data: image
        }
      };
      const textPart = {
        text: `\u3042\u306A\u305F\u306F\u512A\u79C0\u306A\u7BA1\u7406\u6804\u990A\u58EBAI\u3067\u3059\u3002\u30E6\u30FC\u30B6\u30FC\u304C\u30A2\u30C3\u30D7\u30ED\u30FC\u30C9\u3057\u305F\u753B\u50CF\u3092\u89E3\u6790\u3057\u3001PFC\uFF08\u30BF\u30F3\u30D1\u30AF\u8CEA\u3001\u8102\u8CEA\u3001\u70AD\u6C34\u5316\u7269\uFF09\u3068\u30AB\u30ED\u30EA\u30FC\u306E\u30C7\u30FC\u30BF\u3092\u62BD\u51FA\u3057\u3066\u304F\u3060\u3055\u3044\u3002

\u3010\u89E3\u6790\u30EB\u30FC\u30EB\u3011
1. \u753B\u50CF\u304C\u300C\u6599\u7406\u30FB\u98DF\u4E8B\u300D\u306E\u5199\u771F\u3067\u3042\u308B\u5834\u5408\uFF1A
   \u5199\u3063\u3066\u3044\u308B\u98DF\u3079\u7269\u306E\u7A2E\u985E\u3068\u5206\u91CF\u3092\u63A8\u6E2C\u3057\u3001\u4E00\u822C\u7684\u306A\u6804\u990A\u6210\u5206\u306E\u6982\u7B97\u5024\u3092\u7B97\u51FA\u3057\u3066\u304F\u3060\u3055\u3044\u3002
2. \u753B\u50CF\u304C\u300C\u6804\u990A\u6210\u5206\u8868\u793A\uFF08\u30D1\u30C3\u30B1\u30FC\u30B8\u306E\u88CF\u306A\u3069\uFF09\u300D\u3067\u3042\u308B\u5834\u5408\uFF1A
   \u753B\u50CF\u5185\u306B\u8A18\u8F09\u3055\u308C\u3066\u3044\u308B\u30C6\u30AD\u30B9\u30C8\u3092\u8AAD\u307F\u53D6\u308A\u3001\u30AB\u30ED\u30EA\u30FC\u3068PFC\u306E\u6570\u5024\u3092\u6B63\u78BA\u306B\u62BD\u51FA\u3057\u3066\u304F\u3060\u3055\u3044\u3002

\u51FA\u529B\u306F\u30D7\u30ED\u30B0\u30E9\u30E0\u3067\u30D1\u30FC\u30B9\u3059\u308B\u305F\u3081\u3001\u6307\u5B9A\u3055\u308C\u305FJSON\u30B9\u30AD\u30FC\u30DE\u306B\u5F93\u3063\u3066\u51FA\u529B\u3057\u3066\u304F\u3060\u3055\u3044\u3002`
      };
      const response = await ai.models.generateContent({
        model: "gemini-3.6-flash",
        contents: [
          {
            role: "user",
            parts: [imagePart, textPart]
          }
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: import_genai.Type.OBJECT,
            properties: {
              type: {
                type: import_genai.Type.STRING,
                description: "\u98DF\u4E8B\u5199\u771F\u306E\u5834\u5408\u306F 'meal'\u3001\u6804\u990A\u6210\u5206\u8868\u793A\u8868\u793A\u306E\u5834\u5408\u306F 'label'"
              },
              food_name: {
                type: import_genai.Type.STRING,
                description: "\u63A8\u6E2C\u3055\u308C\u308B\u6599\u7406\u540D\u3001\u307E\u305F\u306F\u5546\u54C1\u540D"
              },
              calories: {
                type: import_genai.Type.NUMBER,
                description: "\u30AB\u30ED\u30EA\u30FC (kcal)"
              },
              protein: {
                type: import_genai.Type.NUMBER,
                description: "\u30BF\u30F3\u30D1\u30AF\u8CEA (g)"
              },
              fat: {
                type: import_genai.Type.NUMBER,
                description: "\u8102\u8CEA (g)"
              },
              carbs: {
                type: import_genai.Type.NUMBER,
                description: "\u70AD\u6C34\u5316\u7269 (g)"
              },
              fiber: {
                type: import_genai.Type.NUMBER,
                description: "\u98DF\u7269\u7E4A\u7DAD (g)\u3002\u8AAD\u307F\u53D6\u308C\u306A\u3044/\u63A8\u6E2C\u3067\u304D\u306A\u3044\u5834\u5408\u306F 0"
              },
              salt: {
                type: import_genai.Type.NUMBER,
                description: "\u98DF\u5869\u76F8\u5F53\u91CF (g)\u3002\u8AAD\u307F\u53D6\u308C\u306A\u3044/\u63A8\u6E2C\u3067\u304D\u306A\u3044\u5834\u5408\u306F 0"
              },
              vitaminC: {
                type: import_genai.Type.NUMBER,
                description: "\u30D3\u30BF\u30DF\u30F3C (mg)\u3002\u8AAD\u307F\u53D6\u308C\u306A\u3044/\u63A8\u6E2C\u3067\u304D\u306A\u3044\u5834\u5408\u306F 0"
              },
              calcium: {
                type: import_genai.Type.NUMBER,
                description: "\u30AB\u30EB\u30B7\u30A6\u30E0 (mg)\u3002\u8AAD\u307F\u53D6\u308C\u306A\u3044/\u63A8\u6E2C\u3067\u304D\u306A\u3044\u5834\u5408\u306F 0"
              },
              iron: {
                type: import_genai.Type.NUMBER,
                description: "\u9244\u5206 (mg)\u3002\u8AAD\u307F\u53D6\u308C\u306A\u3044/\u63A8\u6E2C\u3067\u304D\u306A\u3044\u5834\u5408\u306F 0"
              }
            },
            required: ["type", "food_name", "calories", "protein", "fat", "carbs"]
          }
        }
      });
      const textResponse = response.text;
      if (!textResponse) {
        throw new Error("No response from Gemini");
      }
      const data = JSON.parse(textResponse);
      res.json(data);
    } catch (error) {
      console.error("Error analyzing image:", error);
      const errorMessage = error?.message || "";
      if (errorMessage.includes("429") || errorMessage.includes("quota")) {
        return res.status(429).json({
          error: "API\u306E\u5236\u9650\u306B\u9054\u3057\u307E\u3057\u305F\u3002\u3057\u3070\u3089\u304F\u5F85\u3063\u3066\u304B\u3089\u518D\u5EA6\u304A\u8A66\u3057\u304F\u3060\u3055\u3044\u3002"
        });
      }
      const detailedError = error instanceof Error ? error.message : String(error);
      res.status(500).json({
        error: `\u753B\u50CF\u89E3\u6790\u306B\u5931\u6557\u3057\u307E\u3057\u305F: ${detailedError}`,
        details: error?.stack || error?.toString() || ""
      });
    }
  });
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
