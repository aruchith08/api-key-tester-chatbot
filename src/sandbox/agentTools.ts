/**
 * In-browser Agent Tool Definitions
 * 
 * Provides standardized tool schemas for client-side autonomous sandbox execution.
 */

export const CREATE_TEXT_ARTIFACT_TOOL_NAME = 'create_text_artifact';
const ARTIFACT_DESCRIPTION = 'Create a downloadable plain-text source or data artifact without executing code. Supported extensions: txt, md, json, csv, tsv, mmd, py, js, jsx, ts, tsx, sql, css, arhapp, geojson, obj. Use at most 512 KiB and 8000 vertices for GeoJSON (Point, LineString, Polygon) or plain OBJ (v, f, l with positive indices). The user previews geometry manually in Data Workbench. Maximum 1 MB. For a reviewed workspace edit, offer a .json proposal with version 1, kind react or node, and changes array of {path,before,after}. Use exact original and replacement text, null for absence. Never infer unknown originals. User must paste, review and approve edits. For a React or Node project use .arhapp JSON: {"version":1,"kind":"react" or "node","files":{"App.jsx":"source"}} (Node requires index.js). React entries can be App.jsx, App.tsx or App.js with local modules. Use synchronous hooks, text and button onClick handlers. No DOM, network, HTML injection or npm. Optional Day.js requires arh.dependencies.json containing {"dayjs":"1.11.23"}. The node project supports synchronous local CommonJS in QuickJS without Node APIs. User must import and approve execution in the separate workbench. Mermaid is source only.';
const ARTIFACT_PROPERTIES = {
  name: { type: 'string', description: 'A file name including the extension, without a path.' },
  content: { type: 'string', description: 'Complete text content.' }
};
export const EXECUTE_PYTHON_TOOL_NAME = 'execute_python';

export const EXECUTE_PYTHON_DESCRIPTION =
  'Executes Python in a separately configured browser runtime after user approval. No API credentials are provided by the host. ' +
  'Only reviewed bundled libraries are available; external package downloads are disabled. ' +
  'Supported files written to the working directory (e.g. plt.savefig("chart.png") or open("data.csv", "w")) ' +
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
