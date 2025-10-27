import { createSignal, onMount } from "solid-js";

export default function Home() {
  const [templates, setTemplates] = createSignal<string[]>([]);
  const [selectedTemplate, setSelectedTemplate] = createSignal<string | null>(null);
  const [reloadKey, setReloadKey] = createSignal(0);

  onMount(async () => {
    const res = await fetch("/api/templates");
    const tmpls = await res.json();
    setTemplates(tmpls);
    if (tmpls.length > 0) {
      setSelectedTemplate(tmpls[0]);
    }
  });

  onMount(() => {
    const ws = new WebSocket("ws://localhost:3333");
    ws.onmessage = async (msg) => {
      if (msg.data === "reload") {
        setReloadKey(reloadKey() + 1);
        // Reload templates list
        const res = await fetch("/api/templates");
        setTemplates(await res.json());
      }
    };
  });

  return (
    <div class="flex h-screen bg-gray-100">
      <div class="w-64 bg-white shadow-md p-4">
        <h2 class="text-xl font-bold text-gray-800 mb-4">Email Templates itlog</h2>
        <ul class="space-y-2">
          {templates().map(t => (
            <li
              class={selectedTemplate() === t ? "p-2 bg-blue-500 text-white rounded cursor-pointer" : "p-2 text-gray-700 hover:bg-gray-200 rounded cursor-pointer"}
              onClick={() => setSelectedTemplate(t)}
            >
              {t}
            </li>
          ))}
        </ul>
      </div>
      <div class="flex-1 p-4">
        {selectedTemplate() && (
          <iframe src={`/emails/${selectedTemplate()}?r=${reloadKey()}`} class="preview" />
        )}
      </div>
    </div>
  );
}
