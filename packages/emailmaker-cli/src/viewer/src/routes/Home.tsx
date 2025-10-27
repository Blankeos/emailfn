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
    <div class="container">
      <div class="sidebar">
        <h2>Email Templates</h2>
        <ul>
          {templates().map(t => (
            <li
              class={selectedTemplate() === t ? "active" : ""}
              onClick={() => setSelectedTemplate(t)}
            >
              {t}
            </li>
          ))}
        </ul>
      </div>
      <div class="main">
        {selectedTemplate() && (
          <iframe src={`/emails/${selectedTemplate()}?r=${reloadKey()}`} class="preview" />
        )}
      </div>
    </div>
  );
}
