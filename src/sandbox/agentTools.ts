/**
 * In-browser Agent Tool Definitions
 * 
 * Provides standardized tool schemas for client-side autonomous sandbox execution.
 */

export const CREATE_TEXT_ARTIFACT_TOOL_NAME = 'create_text_artifact';
const ARTIFACT_DESCRIPTION = 'Create a downloadable plain-text source or data artifact without executing code. Supported extensions: txt, md, json, csv, tsv, mmd, py, js, ts, sql, css. Maximum 1 MB. Mermaid is source only, not a rendered diagram.';
const ARTIFACT_PROPERTIES = {
  name: { type: 'string', description: 'A file name including the extension, without a path.' },
  content: { type: 'string', description: 'Complete text content.' }
};
export const EXECUTE_PYTHON_TOOL_NAME = 'execute_python';

export const EXECUTE_PYTHON_DESCRIPTION =
  'Executes Python code in a client-side WebAssembly worker with an in-memory virtual filesystem. The worker is not a security boundary. ' +
  'Supports libraries: docx (python-docx), openpyxl, pandas, matplotlib, reportlab, pydantic, sympy. ' +
  'Any files written to disk (e.g. doc.save("output.docx"), plt.savefig("chart.png"), or open("data.csv", "w")) ' +
  'are automatically extracted as downloadable files for the user. Prints (stdout) and errors (stderr) are captured.';

/**
 * OpenAI / OpenAI-Compatible Tool Schema
 */
export const OPENAI_AGENT_TOOLS = [
  {
    type: 'function',
    function: {
      name: EXECUTE_PYTHON_TOOL_NAME,
      description: EXECUTE_PYTHON_DESCRIPTION,
      parameters: {
        type: 'object',
        properties: {
          code: {
            type: 'string',
            description: 'The complete executable Python script to run in the sandbox.'
          }
        },
        required: ['code']
      }
    }
  },
  { type: 'function', function: { name: CREATE_TEXT_ARTIFACT_TOOL_NAME, description: ARTIFACT_DESCRIPTION, parameters: { type: 'object', properties: ARTIFACT_PROPERTIES, required: ['name', 'content'] } } }
];

/**
 * Anthropic Claude Tool Schema
 */
export const ANTHROPIC_AGENT_TOOLS = [
  {
    name: EXECUTE_PYTHON_TOOL_NAME,
    description: EXECUTE_PYTHON_DESCRIPTION,
    input_schema: {
      type: 'object',
      properties: {
        code: {
          type: 'string',
          description: 'The complete executable Python script to run in the sandbox.'
        }
      },
      required: ['code']
    }
  },
  { name: CREATE_TEXT_ARTIFACT_TOOL_NAME, description: ARTIFACT_DESCRIPTION, input_schema: { type: 'object', properties: ARTIFACT_PROPERTIES, required: ['name', 'content'] } }
];

/**
 * Google Gemini Tool Schema
 */
export const GEMINI_AGENT_TOOLS = [
  {
    functionDeclarations: [
      {
        name: EXECUTE_PYTHON_TOOL_NAME,
        description: EXECUTE_PYTHON_DESCRIPTION,
        parameters: {
          type: 'OBJECT',
          properties: {
            code: {
              type: 'STRING',
              description: 'The complete executable Python script to run in the sandbox.'
            }
          },
          required: ['code']
        }
      },
      { name: CREATE_TEXT_ARTIFACT_TOOL_NAME, description: ARTIFACT_DESCRIPTION, parameters: { type: 'OBJECT', properties: { name: { type: 'STRING', description: ARTIFACT_PROPERTIES.name.description }, content: { type: 'STRING', description: ARTIFACT_PROPERTIES.content.description } }, required: ['name', 'content'] } }
    ]
  }
];

/**
 * Safely parses tool arguments from the model output.
 */
export function parseToolArguments(rawArgs: string | Record<string, any>): { code?: string; [key: string]: any } {
  if (typeof rawArgs === 'object' && rawArgs !== null) {
    return rawArgs;
  }

  if (typeof rawArgs !== 'string') {
    return {};
  }

  const trimmed = rawArgs.trim();
  if (!trimmed) return {};

  try {
    return JSON.parse(trimmed);
  } catch {
    // If partial JSON or escaped string
    try {
      const match = trimmed.match(/"code"\s*:\s*"([\s\S]*)"/);
      if (match && match[1]) {
        return { code: JSON.parse(`"${match[1]}"`) };
      }
    } catch {
      // Fallback
    }
    return { code: trimmed };
  }
}
