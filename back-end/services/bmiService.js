// bmiServiceDebug.js
const Groq = require("groq-sdk");

const calculateBmiFallback = (heightCm, weightLbs) => {
  const heightMeters = heightCm / 100;
  const weightKg = weightLbs * 0.45359237;
  const bmiValue = weightKg / (heightMeters * heightMeters);

  return { bmi: Number(bmiValue.toFixed(2)), source: 'formula' };
};

const requestBMIFromGroq = async (heightCm, weightLbs) => {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL;

  if (!apiKey || !model) {
    throw new Error("Groq API is not configured");
  }

  const client = new Groq({ apiKey });

  const prompt = `
    Return ONLY a number. No words. No JSON.
    height_cm: ${heightCm}
    weight_lbs: ${weightLbs}
  `;

  let completion;
  try {
    completion = await client.chat.completions.create({
      model,
      temperature: 0,
      messages: [
        { role: "system", content: "Return only a numeric BMI value." },
        { role: "user", content: prompt }
      ]
    });
  } catch (err) {
    console.error("[SERVER] Groq SDK error:", err);
    throw new Error("Groq API call failed");
  }

  const content = completion?.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error("Groq returned empty content");
  }

  const match = String(content).match(/-?\d+(?:\.\d+)?/);

  if (!match) {
    throw new Error("Groq did not return a numeric BMI");
  }

  const bmiValue = Number(Number(match[0]).toFixed(2));

  return { bmi: bmiValue, source: 'groq' };
};

const calculateBMI = async ({ heightCm, weightLbs }) => {
  try {
    const result = await requestBMIFromGroq(heightCm, weightLbs);
    return result;
  } catch (err) {
    console.warn("[SERVER] Groq BMI calculation failed. Falling back to formula.", err.message);
    return calculateBmiFallback(heightCm, weightLbs);
  }
};

module.exports = { calculateBMI };
