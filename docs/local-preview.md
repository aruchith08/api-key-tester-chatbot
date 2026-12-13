# Local React preview and drafts

Open React preview in the separate web workbench. Start local preview and approve the current session. The example counter runs with React state. Edit App.jsx to see changes after 200 ms. A recompile resets state. Stop removes the frame. Imports and draft restores require a fresh start.

This is an interpreter for a small JSX grammar. It supports a single default function App, optional React import, numeric React.useState bindings, text, state placeholders, basic layout elements and buttons with a setter adding or subtracting a literal integer. Import local CSS with `import './theme.css';`. Use simple class or tag selectors and basic color, spacing and text declarations. The interpreter rejects other syntax. It never loads package code, compiles arbitrary JavaScript or sends files to a bundler.

The trusted React renderer owns a portal into a script-disabled sandbox. Same-origin DOM access is required for the portal. The frame receives no executable source, navigation attributes, forms or remote assets. Keep it separate from external runtime engines. Entry limit 32,768 characters, CSS 8,192 characters, 400 elements, nesting depth 24 and 16 state bindings.

Local drafts use plain browser storage on the web workbench only. Save manually or opt into session autosave after reviewing the files. One current and one previous version per runtime. Restore replaces the workspace after confirmation. Export important versions before clearing storage. Storage quota or browser policy may prevent saving. Never include secrets.
