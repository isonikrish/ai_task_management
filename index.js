import { SYSTEM_PROMPT } from "./lib/system_prompt.js";
import {
  completeTaskById,
  createTask,
  deleteTaskById,
  getAllTasks,
  searchTask,
} from "./lib/tools.js";
import readlineSync from "readline-sync";
import chalk from "chalk";
import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

const tools = {
  getAllTasks,
  createTask,
  searchTask,
  deleteTaskById,
  completeTaskById,
};

const messages = [{ role: "system", content: SYSTEM_PROMPT() }];

// ✅ Gemini model
const MODEL_NAME = 'gemini-2.5-flash'; // can switch to other models you have
const API_KEY = process.env.GEMINI_API_KEY;
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_NAME}:generateContent`;


async function callGemini(messages) {
  try {
    const prompt = messages.map(m => `${m.role.toUpperCase()}: ${m.content}`).join("\n");

    const response = await axios.post(
      API_URL,
      {
        contents: [
          { parts: [{ text: prompt }] }
        ],
      },
      {
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': API_KEY,
        },
      }
    );
    // Directly extract the text
    const aiText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text
                  || response.data?.candidates?.[0]?.content?.[0]?.parts?.[0]?.text;

    if (!aiText) throw new Error("Empty response from Gemini");

    // Return as is; no sanitize needed for JSON
    return aiText;

  } catch (err) {
    console.error("Gemini API error:", err.response?.data || err.message);
    return null;
  }
}



async function main() {
  while (true) {
    const query = readlineSync.question(chalk.cyan("🟢 You: "));
    messages.push({ role: "user", content: query });

    const aiText = await callGemini(messages);

    if (!aiText) {
      console.log(chalk.red("🤖: API call failed. Try again.\n"));
      continue;
    }

    let parsed;
    try {
      parsed = JSON.parse(aiText);
    } catch {
      console.log(chalk.red("🤖: Invalid AI response. Please try again.\n"));
      continue;
    }

    if (parsed.type === "OUTPUT") {
      console.log(chalk.greenBright(`🤖: ${parsed.plan.msg}\n`));
    } else if (parsed.type === "ACTION") {
      const toolFn = tools[parsed.plan.tool];
      if (!toolFn) {
        console.log(chalk.yellow(`⚠️ Unknown tool: ${parsed.plan.tool}\n`));
        continue;
      }

      const input = parsed.plan.input || {};
      if (parsed.plan.tool === "deleteTaskById" && input.id === undefined) {
        console.log(chalk.red("⚠️ Task ID is required to delete a task.\n"));
        continue;
      }

      const result = await toolFn(input);
      let outputMsg = "Action completed";

      switch (parsed.plan.tool) {
        case "createTask":
          outputMsg = `✅ Task "${input.task}" added`;
          break;
        case "completeTaskById":
          outputMsg = `✅ Task ${input.id} is completed`;
          break;
        case "deleteTaskById":
          outputMsg = `✅ Task ${input.id} deleted`;
          break;
        case "getAllTasks":
        case "searchTask":
          outputMsg = `📋 ${JSON.stringify(result, null, 2)}`;
          break;
      }

      console.log(chalk.greenBright(`🤖: ${outputMsg}\n`));

      messages.push({
        role: "assistant",
        content: JSON.stringify({ type: "OUTPUT", plan: { msg: outputMsg } }),
      });
    }
  }
}
main();
