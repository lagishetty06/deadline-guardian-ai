import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai';

const hasValidGeminiKey = !!(
  process.env.GEMINI_API_KEY &&
  process.env.GEMINI_API_KEY !== 'mock-gemini-key' &&
  !process.env.GEMINI_API_KEY.includes('mock')
);

if (!hasValidGeminiKey) {
  console.warn('Warning: GEMINI_API_KEY is not defined in environment variables. Running in sandbox mode with mock AI responses.');
}

const genAI = hasValidGeminiKey ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY!) : null;

class MockGenerativeModel {
  async generateContent(prompt: string) {
    let jsonResponse = {};

    // Determine the calling agent based on prompt keywords and return matching structure
    if (prompt.includes('actionable subtasks') || prompt.includes('Planner')) {
      jsonResponse = [
        {
          title: "Understand requirements & plan structure",
          effort_hours: 1.5,
          priority: "high",
          category: "learning",
          can_parallelize: true
        },
        {
          title: "Set up base infrastructure & folder layouts",
          effort_hours: 2.0,
          priority: "critical",
          category: "building",
          can_parallelize: false
        },
        {
          title: "Develop core functional logic & modules",
          effort_hours: 3.5,
          priority: "critical",
          category: "building",
          can_parallelize: false
        },
        {
          title: "Run local unit tests & compile verification",
          effort_hours: 1.0,
          priority: "medium",
          category: "review",
          can_parallelize: true
        },
        {
          title: "Create final walkthrough artifact & documentation",
          effort_hours: 1.5,
          priority: "low",
          category: "admin",
          can_parallelize: true
        }
      ];
    } else if (prompt.includes('deadline risk analyst') || prompt.includes('risk_score')) {
      jsonResponse = {
        risk_score: 35,
        risk_level: "caution",
        predicted_completion_date: new Date(Date.now() + 3 * 864e5).toISOString().split('T')[0],
        top_risk_factor: "High density of effort hours mapped to the last 2 days.",
        recommended_action: "Rearrange early building blocks to frontload coding tasks."
      };
    } else if (prompt.includes('executive coach') || prompt.includes('time_blocks')) {
      jsonResponse = {
        coach_summary: "Tackle critical building tasks early while your energy levels are peaking.",
        time_blocks: [
          {
            time: "09:00 AM - 10:30 AM",
            task_title: "Understand requirements & plan structure",
            focus_tip: "Remove all distractions and review the guidelines thoroughly."
          },
          {
            time: "10:30 AM - 11:00 AM",
            task_title: "Refuel Break",
            focus_tip: "Stretch, grab water, get away from screen."
          },
          {
            time: "11:00 AM - 01:00 PM",
            task_title: "Set up base infrastructure & folder layouts",
            focus_tip: "Focus on clean folder structure and file templates."
          }
        ],
        mindset_quote: "The secret of getting ahead is getting started. — Mark Twain"
      };
    } else if (prompt.includes('learning assistant') || prompt.includes('quiz_questions')) {
      jsonResponse = {
        notes: "### Concept Guide\nHere is a comprehensive study guide for this subtask. First, identify the core objectives. Second, map out the critical paths. Third, execute step-by-step while testing incremental modules. This strategy ensures rapid code delivery and robust architecture.",
        key_concepts: [
          {
            concept: "Incremental testing",
            definition: "Verifying each small component immediately after development before moving to the next."
          },
          {
            concept: "Critical Path",
            definition: "The sequence of tasks that determines the minimum completion time for the overall project."
          }
        ],
        quiz_questions: [
          {
            question: "What is the primary benefit of incremental testing?",
            options: [
              "It makes the build compile slower",
              "It localizes bugs early so they are easier to debug",
              "It removes the need for unit tests",
              "It increases the estimated project effort"
            ],
            correct_index: 1,
            explanation: "Incremental testing allows developers to discover errors immediately in the context of the newly written component."
          }
        ]
      };
    } else if (prompt.includes('deadline extension') || prompt.includes('defer_suggestions')) {
      jsonResponse = {
        email_subject: "Extension request & timeline adjustments",
        email_body: "Dear Manager,\n\nI am writing to request a short extension on our target goal. Due to some unexpected complexities in the building phase, we require a few additional buffer hours to guarantee high-quality results.\n\nI have adjusted my calendar to prioritize these key milestones and would appreciate your support. Thank you for your guidance.",
        tone: "semi-formal",
        defer_suggestions: [
          {
            title: "Internal sync meeting",
            reason: "Can be resolved via async chat update to free up 1.5 hours."
          }
        ]
      };
    } else if (prompt.includes('recovery plan') || prompt.includes('dropped_tasks')) {
      jsonResponse = {
        recovery_plan: [
          {
            subtask: "Understand requirements & plan structure",
            new_date: new Date().toISOString().split('T')[0],
            effort_hours: 1.5,
            action: "keep",
            reason: "Prerequisite for all coding tasks."
          },
          {
            subtask: "Create final walkthrough artifact & documentation",
            new_date: new Date(Date.now() + 2 * 864e5).toISOString().split('T')[0],
            effort_hours: 1.5,
            action: "defer",
            reason: "Non-critical administrative work."
          }
        ],
        dropped_tasks: ["Optional research modules"],
        success_probability: 75,
        key_message: "Your schedule has been successfully optimized. Frontload the building blocks today to ensure a safe buffer."
      };
    } else if (prompt.includes('productivity reflection') || prompt.includes('tomorrow_adjustments')) {
      jsonResponse = {
        productivity_score: 85,
        insights: [
          "Successfully completed all critical Eisenhower Q1 tasks today.",
          "Maintained a solid study interval structure during morning peak slots."
        ],
        tomorrow_adjustments: "Allocate 2 hours of buffer time in the afternoon to account for potential code testing delays.",
        evening_summary: "Excellent execution pattern today. You stayed on task and completed the key milestones."
      };
    }

    return {
      response: {
        text: () => JSON.stringify(jsonResponse)
      }
    };
  }
}

export const getGeminiModel = (
  modelName = 'gemini-2.5-flash',
  jsonMode = false
) => {
  if (!hasValidGeminiKey) {
    return new MockGenerativeModel() as unknown as GenerativeModel;
  }
  return genAI!.getGenerativeModel({
    model: modelName,
    generationConfig: jsonMode ? { responseMimeType: 'application/json' } : undefined,
  });
};

export { genAI };
